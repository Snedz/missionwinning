package com.missionwinning.app.preview

import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.missionwinning.core.data.AuthRepository
import com.missionwinning.core.data.MwDatabase
import com.missionwinning.core.data.SyncEngine
import com.missionwinning.core.data.TokenStore
import com.missionwinning.core.network.AuthSession
import com.missionwinning.core.network.MobileApiClient
import com.missionwinning.core.network.SupabaseAuthClient
import kotlinx.coroutines.runBlocking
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
