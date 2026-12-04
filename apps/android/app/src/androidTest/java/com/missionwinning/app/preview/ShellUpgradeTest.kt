package com.missionwinning.app.preview

import android.content.Intent
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import com.missionwinning.app.MainActivity
import com.missionwinning.app.nav.RepoEntryPoint
import com.missionwinning.core.data.CoachPlanEntity
import com.missionwinning.core.data.LocalCoachSeed
import com.missionwinning.core.data.MwDatabase
import com.missionwinning.core.data.MwRepository
import com.missionwinning.core.data.SessionDraftRepository
import com.missionwinning.core.data.SetLogEntity
import com.missionwinning.core.network.CoachPlanDto
import dagger.hilt.android.EntryPointAccessors
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlin.math.roundToInt

@RunWith(AndroidJUnit4::class)
class ShellUpgradeTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val device = UiDevice.getInstance(instrumentation)

    @After fun resetPreview() {
        context.getSharedPreferences(ShellPreview.PREFERENCES, 0).edit().clear().commit()
    }

    @Test fun legacyGuestWorkoutAndDraftLoadAfterOptInAndLegacyStillOpens() {
        val label = UUID.randomUUID().toString().take(7)
        val workout = "Saved guest $label"
        val draft = "Guest draft $label"
        val repository = EntryPointAccessors.fromApplication(context.applicationContext, RepoEntryPoint::class.java)
        context.getSharedPreferences(ShellPreview.PREFERENCES, 0).edit().clear().commit()
        runBlocking {
            val sessionId = MwRepository.freeformSessionId()
            repository.repository().markIdayDone()
            repository.repository().finishWorkout(
                workout, 60,
                listOf(SetLogEntity("saved-$label", "goblet-squat", "Goblet squat", 0, 10, 22.5, Instant.now().toString(), sessionId)),
                sessionId,
            )
            val pending = SessionDraftRepository.DraftSet("draft-$label", "goblet-squat", "Goblet squat", 0, 9, 27.5)
            repository.drafts().save(SessionDraftRepository.DraftPayload(
                MwRepository.freeformSessionId(), draft, System.currentTimeMillis(), "kg",
                exercises = listOf(SessionDraftRepository.DraftExercise("goblet-squat", "Goblet squat", listOf(pending))),
            ))
        }
        launch()
        await("Today")
        assertFalse(device.hasObject(By.text("MISSION WINNING / 01")))

        launch(preview = true)
        await("MISSION WINNING / 01")
        val minTargetPx = (48 * context.resources.displayMetrics.density).roundToInt()
        val todayTab = checkNotNull(device.findObjects(By.text("Today")).firstNotNullOfOrNull { label ->
            generateSequence(label) { it.parent }.firstOrNull { it.isSelected }
        })
        assertTrue(todayTab.visibleBounds.height() >= minTargetPx)
        val resume = await("Resume workout")
        val resumeTarget = checkNotNull(generateSequence(resume) { it.parent }.firstOrNull { it.isClickable })
        assertTrue(resumeTarget.visibleBounds.height() >= minTargetPx)
        resume.click()
        await("SET BY SET / 02")
        await(draft)
        await("Set 1 of 1 for this exercise")
        await("27.5")
        await("9")
        device.pressBack()
        await("Leave workout").click()
        await("MISSION WINNING / 01")
        await("Open history").click()
        await("WORKOUT LOG / 05")
        await("View $workout").click()
        await("Set 1 · 22.5 kg × 10")

        launch(preview = false)
        await("Today")
        assertFalse(device.hasObject(By.text("MISSION WINNING / 01")))
        assertTrue(device.hasObject(By.desc("Account tab")))
        runBlocking {
            assertTrue(repository.drafts().load()?.workoutName == draft)
            assertTrue(repository.repository().recentWorkouts().any { it.workoutName == workout })
        }

        launch(preview = true)
        await("Resume workout").click()
        await("Complete set").click()
        await("Finish workout").click()
        await("Workout saved")
        await("Open Coach").click()
        await("THE TRAINING PLAN / 04")
        await("Today").click()
        await("MISSION WINNING / 01")
        assertFalse(device.hasObject(By.text("Workout saved")))
        await("Quick log")
        runBlocking { assertNull(repository.drafts().load()) }
    }

    @Test fun coachResumesTheExistingDraftInsteadOfStartingOver() {
        val entry = seedCompletedDraft()
        launch(preview = true)
        await("Resume workout")
        await("Coach").click()
        await("THE TRAINING PLAN / 04")
        assertFalse(device.hasObject(By.text("Start workout")))
        await("Resume workout").click()
        await("Completed quick-log draft")
        await("Set 1 · 9 reps at 27.5 kg")
        assertTrue(runBlocking { entry.drafts().load()?.exercises?.single()?.sets?.single()?.done == true })
    }

    @Test fun workoutFinishedInLegacyShellIsNotResumableInPreview() {
        val entry = seedCompletedDraft()
        val draft = checkNotNull(runBlocking { entry.drafts().load() })
        launch(preview = false, resume = draft)
        await(draft.workoutName)
        await("Finish workout · lock session").click()
        await("Session locked")
        device.waitForIdle()
        assertTrue(runBlocking { entry.repository().recentWorkouts().any { it.sessionId == draft.sessionId } })

        launch(preview = true)
        await("MISSION WINNING / 01")
        assertNull("Legacy finish recreated the shared draft", runBlocking { entry.drafts().load()?.sessionId })
        await("Quick log")
        assertFalse(device.hasObject(By.text("Resume workout")))
    }

    @Test fun discardingFromPreviewFullControlsClearsTheDraft() {
        val entry = seedCompletedDraft()
        launch(preview = true)
        await("Resume workout").click()
        await("More workout controls").click()
        device.pressBack()
        await("Discard").click()
        await("MISSION WINNING / 01")
        await("Quick log")
        assertNull(runBlocking { entry.drafts().load() })
    }

    @Test fun backCannotLeavePreviewTrainWhileSaving() {
        val entry = seedCompletedDraft()
        launch(preview = true)
        await("Resume workout").click()
        await("SET BY SET / 02")
        val locked = CountDownLatch(1)
        val release = CountDownLatch(1)
        val writer = Thread {
            MwDatabase.get(context).runInTransaction {
                locked.countDown()
                release.await(30, TimeUnit.SECONDS)
                Unit
            }
        }
        writer.start()
        try {
            assertTrue(locked.await(5, TimeUnit.SECONDS))
            await("Finish workout").click()
            await("Saving…")
            device.pressBack()
            assertFalse("Back popped a saving workout", device.wait(Until.gone(By.text("SET BY SET / 02")), 1_000))
        } finally {
            release.countDown()
            writer.join()
        }
        await("Workout saved")
        assertNull(runBlocking { entry.drafts().load() })
    }

    @Test fun finishingResumedDraftDoesNotCompleteReusedSessionIdInNewWeek() {
        val week = LocalCoachSeed.weekStartMonday()
        val name = startCoachDraft(week)
        device.pressBack()
        await("Leave workout").click()
        await("Resume workout")
        assertEquals(week, runBlocking { coachEntry().drafts().load()?.planWeekStart })
        val newPlan = runBlocking { installCoachWeek(LocalDate.parse(week).plusWeeks(1).toString(), name) }
        await("Resume workout").click()
        val workout = finishCoachDraft(name)
        assertEquals(newPlan, runBlocking { cachedCoachPlan() })
        assertEquals("seed-mon", workout.sessionId)
    }

    @Test fun finishingLegacyCoachDraftSavesLogWithoutCompletingAssignment() {
        val name = "Legacy ${UUID.randomUUID().toString().take(8)}"
        val plan = runBlocking {
            val entry = coachEntry()
            val seed = installCoachWeek("2026-11-23", name)
            entry.drafts().save(SessionDraftRepository.DraftPayload(
                "seed-mon", name, System.currentTimeMillis(), "kg",
                exercises = listOf(SessionDraftRepository.DraftExercise(
                    "pushup", "Push-up",
                    listOf(SessionDraftRepository.DraftSet("legacy-set", "pushup", "Push-up", 0, 10, 0.0, done = true)),
                )),
            ))
            seed
        }
        launch(preview = true)
        await("Resume workout").click()
        finishCoachDraft(name)
        assertEquals(plan, runBlocking { cachedCoachPlan() })
    }

    @Test fun finishingSameWeekCoachDraftCompletesAssignment() {
        val week = LocalCoachSeed.weekStartMonday()
        val name = startCoachDraft(week)
        val workout = finishCoachDraft(name)
        val plan = runBlocking { cachedCoachPlan() }
        assertEquals("done", plan.sessions.single().status)
        assertEquals(2, plan.revision)
        runBlocking { coachEntry().repository().markSessionDone("seed-mon", workout.id, week) }
        assertEquals(plan, runBlocking { cachedCoachPlan() })
    }

    private fun startCoachDraft(week: String): String {
        val name = "Coach ${UUID.randomUUID().toString().take(8)}"
        runBlocking {
            coachEntry().drafts().clear()
            installCoachWeek(week, name)
        }
        launch(preview = true)
        await("Coach").click()
        await("Start workout").click()
        await(name)
        await("Complete set").click()
        await("Finish workout")
        return name
    }

    private fun finishCoachDraft(name: String) = run {
        await("Finish workout").click()
        await("Workout saved")
        runBlocking {
            val dao = MwDatabase.get(context).dao()
            val saved = dao.allWorkouts().single { it.workoutName == name }
            assertEquals(1, saved.setCount)
            assertTrue(dao.pendingOutbox(Int.MAX_VALUE).any { it.payloadJson == saved.id })
            assertNull(coachEntry().drafts().load())
            saved
        }
    }

    private suspend fun coachEntry(): RepoEntryPoint {
        val entry = EntryPointAccessors.fromApplication(context.applicationContext, RepoEntryPoint::class.java)
        entry.repository().markIdayDone()
        return entry
    }

    private suspend fun installCoachWeek(week: String, name: String): CoachPlanDto {
        MwDatabase.get(context).dao().upsertCoachPlan(CoachPlanEntity(
            json = """
                {"plan":{"revision":1,"weekStart":"$week","daysPerWeek":1,"sessions":[
                  {"id":"seed-mon","dayOffset":0,"kind":"strength","name":"$name",
                   "exercises":[{"exerciseId":"pushup","sets":1,"reps":10}],"estMinutes":5,"status":"planned"}],
                  "generatedAt":"${Instant.now()}","contextHash":"offline-seed-bodyweight-$week",
                  "equipmentProfile":"bodyweight","weightUnit":"kg"}}
            """.trimIndent(),
        ))
        return cachedCoachPlan()
    }

    private suspend fun cachedCoachPlan() = coachEntry().repository().ensureCoachPlan(preferNetwork = false).plan

    private fun seedCompletedDraft(): RepoEntryPoint {
        val entry = EntryPointAccessors.fromApplication(context.applicationContext, RepoEntryPoint::class.java)
        runBlocking {
            entry.repository().markIdayDone()
            entry.repository().forceReseedPlan()
            entry.drafts().save(SessionDraftRepository.DraftPayload(
                MwRepository.freeformSessionId(), "Completed quick-log draft", System.currentTimeMillis(), "kg",
                exercises = listOf(SessionDraftRepository.DraftExercise(
                    "goblet-squat", "Goblet squat",
                    listOf(SessionDraftRepository.DraftSet("completed-draft", "goblet-squat", "Goblet squat", 0, 9, 27.5, done = true)),
                )),
            ))
        }
        return entry
    }

    private fun launch(preview: Boolean? = null, resume: SessionDraftRepository.DraftPayload? = null) {
        val intent = Intent(context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        if (preview != null) intent.putExtra(ShellPreview.EXTRA, preview)
        if (resume != null) {
            intent.putExtra(MainActivity.EXTRA_OPEN_ACTIVE, true)
            intent.putExtra(MainActivity.EXTRA_SESSION_ID, resume.sessionId)
            intent.putExtra(MainActivity.EXTRA_WORKOUT_NAME, resume.workoutName)
        }
        context.startActivity(intent)
    }

    private fun await(text: String) =
        checkNotNull(device.wait(Until.findObject(By.text(text)), 10_000)) { "Not visible: $text" }
}
