package com.missionwinning.app.preview

import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.missionwinning.core.data.CoachPlanRepository
import com.missionwinning.core.data.MwDatabase
import com.missionwinning.core.data.PrefsRepository
import com.missionwinning.core.data.SetLogEntity
import com.missionwinning.core.data.TokenStore
import com.missionwinning.core.data.WorkoutLogEntity
import com.missionwinning.core.network.AuthSession
import com.missionwinning.core.network.CoachAccountWeek
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.time.Instant
import java.time.ZoneId

@RunWith(AndroidJUnit4::class)
class CoachRolloverTest {
    @Test
    fun signedInRolloverKeepsCachedWeekOfflineAndArchivesDonePlanWhenReconnected() = runBlocking {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val db = Room.inMemoryDatabaseBuilder(context, MwDatabase::class.java).build()
        try {
            TokenStore(db).save(AuthSession("test", "refresh", Long.MAX_VALUE, "athlete", "athlete@example.test"))
            val prefs = PrefsRepository(db, null)
            prefs.setEquipmentProfile("dumbbells")
            val savedZone = "Pacific/Kiritimati"
            val travelZone = ZoneId.of("Pacific/Honolulu")
            var remote: CoachAccountWeek? = CoachAccountWeek(savedZone, "2026-07-05", "2026-06-29")
            val repo = CoachPlanRepository(db, null, prefs) { owner, zone ->
                assertEquals("athlete", owner)
                assertEquals(travelZone.id, zone)
                remote
            }
            val loggedAt = "2026-07-04T09:00:00Z"
            db.dao().insertWorkout(WorkoutLogEntity("workout", "Strength", loggedAt, 1800, 1, 275.0, null))
            db.dao().insertSetLog(
                SetLogEntity("set", "goblet-squat", "Goblet squat", 0, 10, 27.5, loggedAt, null, workoutId = "workout"),
            )
            val before = Instant.parse("2026-07-05T09:00:00Z")
            val old = repo.openCoach(before, travelZone).plan
            assertEquals("2026-06-29", old.weekStart)
            val session = old.sessions.first()
            repo.markSessionDone(session.id, "workout", old.weekStart)
            val finished = repo.ensureCoachPlan(false)
            val completed = repo.forceReseedPlan()
            assertEquals(finished.plan.sessions, completed.plan.sessions)
            assertEquals("done", completed.plan.sessions.first().status)
            assertTrue(completed.plan.sessions.flatMap { it.exercises }.any { it.weight == 27.5 })

            val after = Instant.parse("2026-07-05T12:05:00Z")
            remote = null
            assertEquals(completed, repo.openCoach(after, travelZone))
            remote = CoachAccountWeek(savedZone, "2026-07-06", "2026-07-06")
            val rolled = repo.openCoach(after, travelZone)
            assertEquals("2026-07-06", rolled.plan.weekStart)
            assertEquals("2026-07-05", after.atZone(travelZone).toLocalDate().toString())
            assertEquals("2026-07-06", repo.coachToday(after).toString())
            val sunday = rolled.plan.sessions.first().copy(id = "sunday", dayOffset = 6)
            val sundayFirst = rolled.plan.copy(sessions = listOf(sunday) + rolled.plan.sessions)
            assertEquals(sunday.id, sundayFirst.nextSession(6)?.id)
            assertEquals(rolled.plan.sessions.first().id, sundayFirst.nextSession(repo.coachToday(after).dayOfWeek.value - 1)?.id)
            assertEquals(completed, repo.archivedCoachPlan(old.weekStart))
            assertTrue(rolled.plan.sessions.flatMap { it.exercises }.any { it.weight == 27.5 })
            assertEquals(rolled, repo.openCoach(after.plusSeconds(60), travelZone))
            repo.markSessionDone(rolled.plan.sessions.first().id, "workout", old.weekStart)
            assertEquals(rolled, repo.ensureCoachPlan(false))
        } finally {
            db.close()
        }
    }
}
