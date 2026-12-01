package com.missionwinning.core.data

/**
 * Façade over [SyncEngine] + outbox status. Room remains SoT; network never owns UI.
 */
class SyncCoordinator(
    private val db: MwDatabase,
    private val syncEngine: SyncEngine?,
) {
    private val dao = db.dao()

    suspend fun enqueueRoutine(routineId: String) {
        syncEngine?.enqueueRoutine(routineId)
    }

    suspend fun enqueueWorkout(workoutId: String) {
        syncEngine?.enqueueWorkout(workoutId)
    }

    /** Unsynced finished workouts (pending/failed), not raw outbox row count. */
    suspend fun pendingSyncCount(): Int = dao.unsyncedWorkoutCount()

    suspend fun outboxStatus(): OutboxStatus {
        val pending = dao.pendingWorkoutCount()
        val failed = dao.failedWorkoutCount()
        val rows = dao.pendingOutboxCount()
        val last = dao.getPref(KEY_LAST_SYNC_SUCCESS)
        val summary = dao.getPref(SyncEngine.KEY_LAST_SYNC_SUMMARY)
        val ownerId = dao.getPref(TokenStore.KEY_USER_ID)?.takeIf(String::isNotBlank)
        val conflict = ownerId?.let { dao.getPref(SyncEngine.conflictKey(SyncEngine.KEY_LAST_CONFLICT_NOTE, it)) }
        val inbox = syncEngine?.conflictInbox().orEmpty()
        return OutboxStatus(
            pendingWorkouts = pending,
            failedWorkouts = failed,
            outboxRows = rows,
            lastSuccessAt = last,
            lastSyncSummary = summary,
            lastConflictNote = conflict,
            conflictInbox = inbox,
            workoutCount = dao.workoutCount(),
            recoverableWorkouts = dao.recoverableWorkoutCount(),
        )
    }

    suspend fun recoverWorkouts(ownerId: String): Int =
        if (ownerId.isBlank()) 0 else dao.recoverWorkouts(ownerId)

    suspend fun flushOutboxAndCount(): Int {
        flushOutbox(resetDeadLetters = false)
        return pendingSyncCount()
    }

    suspend fun flushOutbox(resetDeadLetters: Boolean = false): SyncRunResult {
        val engine = syncEngine
        if (engine != null) {
            if (resetDeadLetters) {
                engine.prepareRetry()
            }
            val result = engine.syncDetailed()
            if (result.remainingUnsynced == 0 && result.error == null) {
                markSyncSuccess()
            }
            return result
        }
        return SyncRunResult(remainingUnsynced = dao.unsyncedWorkoutCount())
    }

    /** Full pull+push for signed-in restore / Account Retry (resets dead-letters). */
    suspend fun syncNow(): SyncRunResult = flushOutbox(resetDeadLetters = true)

    private suspend fun markSyncSuccess() {
        dao.setPref(
            PrefEntity(KEY_LAST_SYNC_SUCCESS, java.time.Instant.now().toString()),
        )
    }

    companion object {
        const val KEY_LAST_SYNC_SUCCESS = "sync_last_success_at"
    }
}
