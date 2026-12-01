package com.missionwinning.app.preview

import android.database.sqlite.SQLiteDatabase
import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.missionwinning.core.data.MwDatabase
import com.missionwinning.core.data.PrefEntity
import com.missionwinning.core.data.TokenStore
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class WorkoutOwnershipUpgradeTest {
    @Test fun v11UpgradePreservesStateAndQuarantinesLegacySyncedWorkouts() = runBlocking {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        val name = "ownership-upgrade-${UUID.randomUUID()}.db"
        val path = context.getDatabasePath(name)
        path.parentFile?.mkdirs()
        var upgraded: MwDatabase? = null
        try {
            SQLiteDatabase.openOrCreateDatabase(path, null).use { old ->
                val ddl = instrumentation.context.assets.open("workout-ownership-v11.sql").bufferedReader().use { it.readText() }
                ddl.split(';').map(String::trim).filter(String::isNotEmpty).forEach { old.execSQL(it) }
                old.version = 11
                for ((id, status) in listOf("guest" to "pending", "cloud" to "synced", "unverified-failed" to "failed", "cloud-deleted" to "pending")) {
                    old.execSQL(
                        """
                        INSERT INTO workout_logs (id, workoutName, completedAt, durationSeconds, setCount, totalVolume, syncStatus, revision, updatedAt, weightUnit)
                        VALUES (?, ?, '2026-01-01T00:00:00Z', 9, 1, 100, ?, 1, '', 'kg')
                        """.trimIndent(), arrayOf(id, id, status),
                    )
                }
                old.execSQL("UPDATE workout_logs SET revision = 2, deletedAt = '2026-01-02T00:00:00Z' WHERE id = 'cloud-deleted'")
                old.execSQL("INSERT INTO set_logs VALUES ('set', 'push-up', 'Push-up', 0, 10, 10, '2026-01-01T00:00:00Z', NULL, 'kg', 'cloud', NULL, 'normal', '', '')")
                old.execSQL("INSERT INTO sync_outbox VALUES ('queued', 'workout_ref', 'guest', '', 3)")
                old.execSQL("INSERT INTO coach_plan VALUES (1, '{}')")
                old.execSQL("INSERT INTO session_drafts VALUES (1, 'session', 'Draft', 0, 'kg', '{}', '')")
            }
            Room.databaseBuilder(context, MwDatabase::class.java, name)
                .addMigrations(MwDatabase.MIGRATION_11_12)
                .build().let { db ->
                    upgraded = db
                    val dao = db.dao()
                    assertEquals(12, db.openHelper.writableDatabase.version)
                    assertEquals(listOf("guest"), dao.allWorkouts().map { it.id })
                    assertNull(dao.workoutById("cloud"))
                    assertEquals("", dao.workoutForSync("cloud")?.ownerId)
                    assertEquals("", dao.workoutForSync("unverified-failed")?.ownerId)
                    assertEquals(listOf("set"), dao.setsForSync("cloud").map { it.id })
                    assertEquals(emptyList<String>(), dao.setsForWorkout("cloud").map { it.id })
                    assertEquals(3, dao.outboxById("queued")?.attempts)
                    assertEquals("{}", dao.getCoachPlan()?.json)
                    assertEquals("Draft", dao.getSessionDraft()?.workoutName)
                    dao.setPref(PrefEntity(TokenStore.KEY_USER_ID, "bob"))
                    assertEquals(listOf("guest"), dao.allWorkouts().map { it.id })
                    assertEquals(1, dao.recoverableWorkoutCount())
                    assertEquals(emptyList<String>(), dao.workoutsNeedingPush("bob").map { it.id })
                    assertEquals(1, dao.recoverWorkouts("bob"))
                    assertEquals(listOf("guest"), dao.workoutsNeedingPush("bob").map { it.id })
                    assertEquals("", dao.workoutForSync("cloud-deleted")?.ownerId)
                }
        } finally {
            upgraded?.close()
            context.deleteDatabase(name)
        }
    }
}
