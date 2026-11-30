package com.missionwinning.app.preview

import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.missionwinning.core.data.AuthRepository
import com.missionwinning.core.data.MwDatabase
import com.missionwinning.core.data.WorkoutLogEntity
import com.missionwinning.core.data.MwRepository
import com.missionwinning.core.data.SyncEngine
import com.missionwinning.core.data.TokenStore
import com.missionwinning.core.network.AuthSession
import com.missionwinning.core.network.MobileApiClient
import com.missionwinning.core.network.SupabaseAuthClient
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import java.net.InetAddress
import java.net.ServerSocket
import java.net.URI
import java.net.URLDecoder
import java.util.concurrent.CopyOnWriteArrayList
import kotlin.concurrent.thread

@RunWith(AndroidJUnit4::class)
class SyncAccountTest {
    private class SyncFixture : AutoCloseable {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val db = Room.inMemoryDatabaseBuilder(context, MwDatabase::class.java).build()
        val store = TokenStore(db)
        private val server = ServerSocket(0, 8, InetAddress.getByName("127.0.0.1"))
        private val url = "http://127.0.0.1:${server.localPort}"
        private val requests = CopyOnWriteArrayList<Triple<String, String, String>>()
        private lateinit var authRepo: AuthRepository
        private val api = MobileApiClient(url, { authRepo.accessTokenOrNull() })
        val auth: AuthRepository
            get() = authRepo
        private val worker = thread(isDaemon = true) {
            while (!server.isClosed) {
                val socket = runCatching { server.accept() }.getOrNull() ?: break
                socket.use {
                    it.soTimeout = 5000
                    val reader = it.getInputStream().bufferedReader()
                    val request = reader.readLine().split(' ')
                    val headers = generateSequence { reader.readLine()?.takeIf(String::isNotBlank) }.toList()
                    val token = headers.firstOrNull { header -> header.startsWith("Authorization:", true) }
                        ?.substringAfter("Bearer ").orEmpty()
                    val length = headers.firstOrNull { header -> header.startsWith("Content-Length:", true) }
                        ?.substringAfter(':')?.trim()?.toInt() ?: 0
                    val payload = CharArray(length)
                    var offset = 0
                    while (offset < length) {
                        val read = reader.read(payload, offset, length - offset)
                        if (read <= 0) break
                        offset += read
                    }
                    requests += Triple(token, request[0], request[1])
                    val body = response(token, request[0], request[1], payload.concatToString())
                    val bytes = body.toByteArray()
                    it.getOutputStream().apply {
                        write("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${bytes.size}\r\nConnection: close\r\n\r\n".toByteArray())
                        write(bytes)
                        flush()
                    }
                }
            }
        }

        lateinit var response: (String, String, String, String) -> String
        val engine: SyncEngine

        init {
            authRepo = AuthRepository(SupabaseAuthClient(url, "test"), store, api)
            engine = SyncEngine(db, api, authRepo)
        }

        suspend fun signIn(account: String) {
            store.save(AuthSession(account, "refresh", System.currentTimeMillis() + 3_600_000, account, "$account@example.test"))
            auth.bootstrap()
        }

        fun paths(account: String, method: String) = requests.filter { it.first == account && it.second == method }.map { it.third }

        override fun close() {
            server.close()
            worker.join(6000)
            db.close()
        }
    }

    @Test fun cloudHistoryIsNotVisibleAfterSignOut() = runBlocking {
        SyncFixture().use { f ->
            f.response = { account, method, url, _ ->
                if (account == "alice" && method == "GET" && url.startsWith("/api/mobile/sync/workouts?")) {
                    """{"items":[{"clientId":"alice-workout","workoutName":"Private workout","completedAt":"2026-05-09T00:00:00Z","durationSeconds":1,"setCount":0,"totalVolume":0}]}"""
                } else "{}"
            }
            f.db.dao().insertWorkout(WorkoutLogEntity("guest", "Guest workout", "2026-05-08T00:00:00Z", 1, 0, 0.0, null))
            f.db.dao().insertWorkout(WorkoutLogEntity("alice-workout", "Private workout", "2026-05-09T00:00:00Z", 1, 0, 0.0, null, syncStatus = "synced", ownerId = ""))
            val repo = MwRepository.create(f.db)
            assertEquals(listOf("guest"), repo.recentWorkouts().map { it.id })
            f.signIn("alice")
            f.engine.syncDetailed()
            assertEquals(listOf("alice-workout", "guest"), repo.recentWorkouts().map { it.id })
            f.auth.signOut()
            assertEquals(listOf("guest"), repo.recentWorkouts().map { it.id })
            f.signIn("bob")
            f.engine.syncDetailed()
            assertEquals(listOf("guest"), repo.recentWorkouts().map { it.id })
            assertEquals(emptyList<String>(), f.paths("bob", "POST").filter { it.endsWith("/sync/workouts") })
            assertEquals(0, repo.recoverWorkouts("alice"))
            assertEquals(1, repo.recoverWorkouts("bob"))
            f.engine.syncDetailed()
            assertEquals(listOf("/api/mobile/sync/workouts"), f.paths("bob", "POST").filter { it.endsWith("/sync/workouts") })
            f.auth.signOut()
            assertEquals(emptyList<String>(), repo.recentWorkouts().map { it.id })
            f.signIn("alice")
            assertEquals(listOf("alice-workout"), repo.recentWorkouts().map { it.id })
        }
    }

    @Test fun signOutDuringPullLeavesFirstPageAvailableOnNextSignIn() = runBlocking {
        SyncFixture().use { f ->
            var interrupt = true
            f.response = { account, method, url, _ ->
                if (account == "alice" && method == "GET" && url.startsWith("/api/mobile/sync/workouts?")) {
                    if (interrupt) {
                        interrupt = false
                        runBlocking { f.auth.signOut() }
                    }
                    """{"items":[{"clientId":"first","workoutName":"First","completedAt":"2026-05-09T00:00:00Z","updatedAt":"2026-05-09T00:00:00Z","durationSeconds":1,"setCount":0,"totalVolume":0}]}"""
                } else "{}"
            }
            f.signIn("alice")
            f.engine.syncDetailed()
            f.signIn("alice")
            f.engine.syncDetailed()
            val requests = f.paths("alice", "GET").filter { it.startsWith("/api/mobile/sync/workouts?") }
            assertEquals(2, requests.size)
            assertEquals(requests[0], requests[1])
            assertEquals("first", f.db.dao().allWorkouts().single().id)
        }
    }

    @Test fun freshInstallPullsCloudRevisionOneWithoutPostingDefaults() = runBlocking {
        SyncFixture().use { f ->
            var cloud = """{"weightUnit":"lb","defaultRestSeconds":90,"equipment":"dumbbells-only","barWeightKg":15,"barWeightLb":35,"revision":1}"""
            f.response = { _, method, url, payload ->
                if (url == "/api/mobile/sync/prefs") {
                    if (method == "POST") {
                        cloud = payload.substringAfter(":").dropLast(1)
                        "{}"
                    } else """{"prefs":$cloud}"""
                } else "{}"
            }
            f.signIn("alice")
            f.engine.syncDetailed()
            assertEquals("lb", f.db.dao().getPref(MwRepository.KEY_WEIGHT_UNIT))
            assertEquals("90", f.db.dao().getPref(MwRepository.KEY_DEFAULT_REST))
            assertEquals(emptyList<String>(), f.paths("alice", "POST").filter { it.endsWith("/sync/prefs") })

            MwRepository.create(f.db).setWeightUnit("kg")
            f.engine.syncDetailed()
            assertEquals(listOf("/api/mobile/sync/prefs"), f.paths("alice", "POST").filter { it.endsWith("/sync/prefs") })
            f.engine.syncDetailed()
            assertEquals(1, f.paths("alice", "POST").count { it.endsWith("/sync/prefs") })
        }
    }

    @Test fun guestRevisionDoesNotOutrankAnExistingAccount() = runBlocking {
        SyncFixture().use { f ->
            val repo = MwRepository.create(f.db)
            repo.setDefaultRestSeconds(120)
            repo.setWeightUnit("lb")
            repo.setWeightUnit("kg")
            assertEquals("3", f.db.dao().getPref(SyncEngine.KEY_PREFS_REVISION))
            f.response = { _, method, path, _ ->
                if (method == "GET" && path.endsWith("/sync/prefs")) """{"prefs":{"weightUnit":"lb","defaultRestSeconds":90,"equipment":"dumbbells","revision":1}}""" else "{}"
            }
            f.signIn("alice")
            f.engine.syncDetailed()
            assertEquals(emptyList<String>(), f.paths("alice", "POST").filter { it.endsWith("/sync/prefs") })
            assertEquals("lb", repo.weightUnit())
            assertEquals(90, repo.defaultRestSeconds())
        }
    }

    @Test fun concurrentChangesOnDifferentFieldsBothSurvive() = runBlocking {
        SyncFixture().use { f ->
            var cloud = JSONObject("""{"weightUnit":"lb","defaultRestSeconds":90,"revision":1}""")
            f.response = { _, method, path, payload ->
                if (!path.endsWith("/sync/prefs")) "{}"
                else if (method == "POST") {
                    val incoming = JSONObject(payload).getJSONObject("prefs")
                    if (incoming.getInt("revision") > cloud.getInt("revision")) {
                        cloud = incoming
                        "{}"
                    } else """{"skipped":true}"""
                } else """{"prefs":$cloud}"""
            }
            f.signIn("alice")
            f.engine.syncDetailed()
            val repo = MwRepository.create(f.db)
            repo.setWeightUnit("kg")
            cloud.put("defaultRestSeconds", 120).put("revision", 2)

            f.engine.syncDetailed()
            assertEquals("kg", repo.weightUnit())
            assertEquals(120, repo.defaultRestSeconds())
            assertEquals("kg", cloud.optString("weightUnit", "kg"))
            assertEquals(120, cloud.getInt("defaultRestSeconds"))
            assertEquals(3, cloud.getInt("revision"))
        }
    }

    @Test fun signedInEditSurvivesSignOutBeforeFirstPrefsPullWithoutUploadingGuestEdits() = runBlocking {
        SyncFixture().use { f ->
            var cloud = JSONObject("""{"weightUnit":"lb","defaultRestSeconds":90,"revision":1}""")
            f.response = { _, method, path, payload ->
                if (!path.endsWith("/sync/prefs")) "{}"
                else if (method == "POST") {
                    cloud = JSONObject(payload).getJSONObject("prefs")
                    "{}"
                } else """{"prefs":$cloud}"""
            }
            f.signIn("alice")
            val repo = MwRepository.create(f.db)
            repo.setDefaultRestSeconds(120)
            f.auth.signOut()
            repo.setWeightUnit("kg")
            f.signIn("alice")
            f.engine.syncDetailed()
            assertEquals("lb", repo.weightUnit())
            assertEquals(120, repo.defaultRestSeconds())
            assertEquals(120, cloud.getInt("defaultRestSeconds"))
            assertEquals(2, cloud.getInt("revision"))
        }
    }

    @Test fun successfulUploadIsAcknowledgedEvenIfAccountSignsOutBeforeResponse() = runBlocking {
        SyncFixture().use { f ->
            var cloud = JSONObject("""{"weightUnit":"lb","defaultRestSeconds":60,"revision":1}""")
            f.response = { _, method, path, payload ->
                if (!path.endsWith("/sync/prefs")) "{}"
                else if (method == "POST") {
                    cloud = JSONObject(payload).getJSONObject("prefs")
                    runBlocking { f.auth.signOut() }
                    "{}"
                } else """{"prefs":$cloud}"""
            }
            f.signIn("alice")
            f.engine.syncDetailed()
            val repo = MwRepository.create(f.db)
            repo.setDefaultRestSeconds(90)
            f.engine.syncDetailed()
            assertEquals(90, cloud.getInt("defaultRestSeconds"))
            assertEquals(null, f.store.load())

            cloud.put("defaultRestSeconds", 120).put("revision", 3)
            f.signIn("alice")
            f.engine.syncDetailed()
            assertEquals(120, cloud.getInt("defaultRestSeconds"))
            assertEquals(120, repo.defaultRestSeconds())
            assertEquals(1, f.paths("alice", "POST").count { it.endsWith("/sync/prefs") })
        }
    }

    @Test fun revertingALocalEditDoesNotOverwriteAnotherDevicesChange() = runBlocking {
        SyncFixture().use { f ->
            var cloud = JSONObject("""{"weightUnit":"lb","defaultRestSeconds":60,"revision":1}""")
            f.response = { _, method, path, payload ->
                if (!path.endsWith("/sync/prefs")) "{}"
                else if (method == "POST") {
                    cloud = JSONObject(payload).getJSONObject("prefs")
                    "{}"
                } else """{"prefs":$cloud}"""
            }
            f.signIn("alice")
            f.engine.syncDetailed()
            val repo = MwRepository.create(f.db)
            repo.setDefaultRestSeconds(90)
            repo.setDefaultRestSeconds(60)
            repo.setWeightUnit("kg")
            cloud.put("defaultRestSeconds", 120).put("revision", 2)

            f.engine.syncDetailed()
            assertEquals(120, cloud.getInt("defaultRestSeconds"))
            assertEquals(120, repo.defaultRestSeconds())
            assertEquals("kg", repo.weightUnit())
            assertEquals(3, cloud.getInt("revision"))
        }
    }

    @Test fun switchingAccountsDoesNotReuseWorkoutRoutineOrCustomCursors() = runBlocking {
        val epoch = "1970-01-01T00:00:00.000Z"
        val cursors = mapOf(
            "workouts" to "2026-05-09T00:00:00.000Z",
            "routines" to "2026-05-10T00:00:00.000Z",
            "customs" to "2026-05-11T00:00:00.000Z",
        )
        SyncFixture().use { f ->
            f.response = { account, _, url, _ ->
                val uri = URI(url)
                val endpoint = uri.path.substringAfterLast('/')
                val cursor = cursors[endpoint]
                if (account == "alice" && cursor != null && uri.query.startsWith("since=$epoch")) {
                    val item = when (endpoint) {
                        "workouts" -> """"workoutName":"Alice","completedAt":"$cursor","durationSeconds":1,"setCount":0,"totalVolume":0"""
                        "routines" -> """"name":"Alice","createdAt":"$cursor""""
                        else -> """"name":"Alice","equipment":"bodyweight""""
                    }
                    """{"items":[{"clientId":"alice-$endpoint","updatedAt":"$cursor",$item}]}"""
                } else "{}"
            }
            f.signIn("alice")
            f.engine.syncDetailed()
            f.auth.signOut()
            f.signIn("bob")
            f.engine.syncDetailed()
            f.auth.signOut()
            f.signIn("alice")
            f.engine.syncDetailed()

            for ((endpoint, cursor) in cursors) {
                fun since(account: String) = f.paths(account, "GET")
                    .filter { it.startsWith("/api/mobile/sync/$endpoint?") }
                    .map { URLDecoder.decode(it.substringAfter("since=").substringBefore('&'), "UTF-8") }
                assertEquals(endpoint, listOf(epoch), since("bob"))
                assertEquals(endpoint, listOf(epoch, cursor), since("alice"))
            }
        }
    }
}
