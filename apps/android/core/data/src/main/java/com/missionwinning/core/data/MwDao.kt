package com.missionwinning.core.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

internal const val WORKOUT_OWNER = "(SELECT NULLIF(value, '') FROM prefs WHERE `key` = 'auth_user_id')"
internal const val VISIBLE_WORKOUTS = "(SELECT * FROM workout_logs WHERE ownerId IS NULL OR ownerId = $WORKOUT_OWNER)"

internal const val LATEST_SET_FOR_SQL = """
    SELECT s.* FROM set_logs s
    LEFT JOIN $VISIBLE_WORKOUTS w ON w.id = s.workoutId
    WHERE (w.id IS NOT NULL OR s.workoutId = '') AND w.deletedAt IS NULL AND s.exerciseId IN (:exerciseIds) AND s.setIndex = :setIndex
    ORDER BY s.completedAt DESC
    LIMIT 1
"""

internal const val LATEST_WORKING_LOAD_SQL = """
    SELECT s.* FROM set_logs s
    INNER JOIN $VISIBLE_WORKOUTS w ON w.id = s.workoutId
    WHERE w.deletedAt IS NULL AND s.exerciseId IN (:exerciseIds) AND s.setKind = 'normal'
      AND s.reps >= :targetReps AND s.weight > 0 AND s.weightUnit IN ('kg', 'lb')
      AND (:workoutId IS NULL OR w.id = :workoutId)
    ORDER BY julianday(w.completedAt) DESC, w.id DESC, s.setIndex DESC, s.id DESC
    LIMIT 1
"""

@Dao
interface MwDao {
    @Query("SELECT * FROM coach_plan WHERE id = 1 LIMIT 1")
    suspend fun getCoachPlan(): CoachPlanEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCoachPlan(row: CoachPlanEntity)

    @Query("SELECT * FROM $VISIBLE_WORKOUTS WHERE deletedAt IS NULL ORDER BY completedAt DESC")
    suspend fun allWorkouts(): List<WorkoutLogEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertWorkout(row: WorkoutLogEntity)

    @Query("SELECT COUNT(*) FROM $VISIBLE_WORKOUTS WHERE deletedAt IS NULL")
    suspend fun workoutCount(): Int

    @Query(
        """
        SELECT * FROM $VISIBLE_WORKOUTS
        WHERE deletedAt IS NULL
        ORDER BY completedAt DESC
        LIMIT :limit
        """,
    )
    suspend fun recentWorkouts(limit: Int): List<WorkoutLogEntity>

    @Query("SELECT * FROM $VISIBLE_WORKOUTS WHERE id = :id LIMIT 1")
    suspend fun workoutById(id: String): WorkoutLogEntity?

    @Query(
        """
        SELECT * FROM $VISIBLE_WORKOUTS
        WHERE deletedAt IS NULL AND completedAt >= :sinceIso
        ORDER BY completedAt DESC
        """,
    )
    suspend fun workoutsSince(sinceIso: String): List<WorkoutLogEntity>

    @Query("SELECT * FROM $VISIBLE_WORKOUTS WHERE deletedAt IS NULL ORDER BY completedAt DESC")
    fun observeWorkoutHistory(): Flow<List<WorkoutLogEntity>>

    @Query("SELECT * FROM workout_logs WHERE id = :id LIMIT 1")
    suspend fun workoutForSync(id: String): WorkoutLogEntity?

    @Query(
        """
        SELECT * FROM workout_logs
        WHERE ownerId = :ownerId AND syncStatus IN ('pending', 'failed')
        ORDER BY completedAt ASC
        LIMIT :limit
        """,
    )
    suspend fun workoutsNeedingPush(ownerId: String, limit: Int = 50): List<WorkoutLogEntity>

    @Query(
        """
        SELECT COUNT(*) FROM $VISIBLE_WORKOUTS
        WHERE syncStatus IN ('pending', 'failed') AND deletedAt IS NULL
        """,
    )
    suspend fun unsyncedWorkoutCount(): Int

    @Query(
        """
        SELECT COUNT(*) FROM $VISIBLE_WORKOUTS
        WHERE syncStatus = 'pending' AND deletedAt IS NULL
        """,
    )
    suspend fun pendingWorkoutCount(): Int

    @Query(
        """
        SELECT COUNT(*) FROM $VISIBLE_WORKOUTS
        WHERE syncStatus = 'failed' AND deletedAt IS NULL
        """,
    )
    suspend fun failedWorkoutCount(): Int

    @Query(
        """
        UPDATE workout_logs
        SET syncStatus = :status, revision = :revision, updatedAt = :updatedAt
        WHERE id = :id AND ownerId = :ownerId
        """,
    )
    suspend fun updateWorkoutSync(
        id: String,
        ownerId: String,
        status: String,
        revision: Int,
        updatedAt: String,
    )

    @Query("DELETE FROM set_logs WHERE workoutId = :workoutId")
    suspend fun deleteSetsForWorkout(workoutId: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertSetLog(row: SetLogEntity)

    @Query(
        """
        SELECT s.* FROM set_logs s JOIN $VISIBLE_WORKOUTS w ON w.id = s.workoutId
        WHERE s.workoutId = :workoutId
        ORDER BY exerciseName ASC, setIndex ASC
        """,
    )
    suspend fun setsForWorkout(workoutId: String): List<SetLogEntity>

    @Query("SELECT * FROM set_logs WHERE workoutId = :workoutId")
    suspend fun setsForSync(workoutId: String): List<SetLogEntity>

    @Query(LATEST_SET_FOR_SQL)
    suspend fun latestSetFor(exerciseIds: List<String>, setIndex: Int): SetLogEntity?

    @Query(
        """
        SELECT s.* FROM set_logs s LEFT JOIN $VISIBLE_WORKOUTS w ON w.id = s.workoutId
        WHERE s.weight > 0 AND ((w.id IS NOT NULL AND w.deletedAt IS NULL) OR s.workoutId = '')
        ORDER BY s.completedAt DESC
        LIMIT :limit
        """,
    )
    suspend fun recentWeightedSets(limit: Int = 500): List<SetLogEntity>

    @Query(
        """
        SELECT s.* FROM set_logs s
        INNER JOIN $VISIBLE_WORKOUTS w ON w.id = s.workoutId
        WHERE w.deletedAt IS NULL AND s.setKind = 'normal' AND s.reps > 0 AND s.weight >= 0
        ORDER BY w.completedAt DESC, w.id DESC, s.setIndex DESC, s.id DESC
        LIMIT 1000
        """,
    )
    suspend fun coachWorkingSets(): List<SetLogEntity>

    @Query(
        """
        SELECT s.*, w.completedAt AS workoutCompletedAt, w.durationSeconds AS workoutDurationSeconds
        FROM set_logs s
        INNER JOIN $VISIBLE_WORKOUTS w ON w.id = s.workoutId
        WHERE w.deletedAt IS NULL AND s.setKind != 'warmup'
        """,
    )
    suspend fun coachProgressionHistory(): List<CoachProgressionSet>

    @Query(LATEST_WORKING_LOAD_SQL)
    suspend fun latestWorkingLoad(exerciseIds: List<String>, targetReps: Int, workoutId: String? = null): SetLogEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun enqueueOutbox(row: SyncOutboxEntity)

    @Query("SELECT * FROM sync_outbox ORDER BY createdAt ASC LIMIT :limit")
    suspend fun pendingOutbox(limit: Int = 20): List<SyncOutboxEntity>

    @Query("""
        SELECT o.* FROM sync_outbox o JOIN workout_logs w ON TRIM(o.payloadJson) = w.id
        WHERE o.kind IN ('workout_ref', 'workout') AND w.ownerId = :ownerId
        ORDER BY o.createdAt ASC LIMIT :limit
    """)
    suspend fun workoutOutbox(ownerId: String, limit: Int = 100): List<SyncOutboxEntity>

    @Query("SELECT COUNT(*) FROM workout_logs WHERE (ownerId IS NULL OR ownerId = '') AND syncStatus IN ('pending', 'failed')")
    suspend fun recoverableWorkoutCount(): Int

    @Query("""
        UPDATE workout_logs SET ownerId = :ownerId, syncStatus = 'pending'
        WHERE (ownerId IS NULL OR ownerId = '') AND syncStatus IN ('pending', 'failed')
          AND :ownerId = $WORKOUT_OWNER
    """)
    suspend fun recoverWorkouts(ownerId: String): Int

    @Query("SELECT COUNT(*) FROM sync_outbox")
    suspend fun pendingOutboxCount(): Int

    @Query("DELETE FROM sync_outbox WHERE id = :id")
    suspend fun deleteOutbox(id: String)

    @Query("UPDATE sync_outbox SET attempts = attempts + 1 WHERE id = :id")
    suspend fun bumpOutboxAttempt(id: String)

    @Query("SELECT * FROM sync_outbox WHERE id = :id LIMIT 1")
    suspend fun outboxById(id: String): SyncOutboxEntity?

    @Query(
        """
        UPDATE sync_outbox SET attempts = :attempts WHERE id = :id
        """,
    )
    suspend fun setOutboxAttempts(id: String, attempts: Int)

    @Query("SELECT value FROM prefs WHERE `key` = :key LIMIT 1")
    suspend fun getPref(key: String): String?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun setPref(row: PrefEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertRoutine(row: RoutineEntity)

    @Query(
        """
        SELECT * FROM routines
        WHERE deletedAt IS NULL
        ORDER BY createdAt DESC
        """,
    )
    suspend fun allRoutines(): List<RoutineEntity>

    @Query("SELECT * FROM routines WHERE id = :id LIMIT 1")
    suspend fun routineById(id: String): RoutineEntity?

    @Query("DELETE FROM routines WHERE id = :id")
    suspend fun deleteRoutine(id: String)

    @Query(
        """
        SELECT * FROM routines
        WHERE syncStatus IN ('pending', 'failed')
        ORDER BY createdAt ASC
        LIMIT :limit
        """,
    )
    suspend fun routinesNeedingPush(limit: Int = 50): List<RoutineEntity>

    @Query(
        """
        UPDATE routines
        SET syncStatus = :status, revision = :revision, updatedAt = :updatedAt
        WHERE id = :id
        """,
    )
    suspend fun updateRoutineSync(
        id: String,
        status: String,
        revision: Int,
        updatedAt: String,
    )

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCustomExercise(row: CustomExerciseEntity)

    @Query("SELECT * FROM custom_exercises ORDER BY name ASC")
    suspend fun allCustomExercises(): List<CustomExerciseEntity>

    @Query("SELECT * FROM custom_exercises WHERE id = :id LIMIT 1")
    suspend fun customExerciseById(id: String): CustomExerciseEntity?

    @Query("DELETE FROM custom_exercises WHERE id = :id")
    suspend fun deleteCustomExercise(id: String)

    @Query(
        """
        SELECT * FROM custom_exercises
        WHERE syncStatus IN ('pending', 'failed')
        ORDER BY createdAt ASC
        LIMIT :limit
        """,
    )
    suspend fun customsNeedingPush(limit: Int = 50): List<CustomExerciseEntity>

    @Query(
        """
        UPDATE custom_exercises
        SET syncStatus = :status, revision = :revision, updatedAt = :updatedAt
        WHERE id = :id
        """,
    )
    suspend fun updateCustomSync(
        id: String,
        status: String,
        revision: Int,
        updatedAt: String,
    )

    @Query(
        """
        UPDATE workout_logs SET syncStatus = 'pending', updatedAt = :now
        WHERE ownerId = :ownerId AND syncStatus = 'failed' AND deletedAt IS NULL
        """,
    )
    suspend fun resetFailedWorkoutsToPending(now: String, ownerId: String)

    @Query(
        """
        UPDATE routines SET syncStatus = 'pending', updatedAt = :now
        WHERE syncStatus = 'failed' AND deletedAt IS NULL
        """,
    )
    suspend fun resetFailedRoutinesToPending(now: String)

    @Query(
        """
        UPDATE custom_exercises SET syncStatus = 'pending', updatedAt = :now
        WHERE syncStatus = 'failed' AND deletedAt IS NULL
        """,
    )
    suspend fun resetFailedCustomsToPending(now: String)

    @Query("""
        UPDATE sync_outbox SET attempts = 0 WHERE kind NOT IN ('workout_ref', 'workout')
        OR EXISTS (SELECT 1 FROM workout_logs WHERE ownerId = :ownerId AND id = TRIM(sync_outbox.payloadJson))
    """)
    suspend fun resetOutboxAttempts(ownerId: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSessionDraft(row: SessionDraftEntity)

    @Query("SELECT * FROM session_drafts WHERE id = 1 LIMIT 1")
    suspend fun getSessionDraft(): SessionDraftEntity?

    @Query("DELETE FROM session_drafts WHERE id = 1")
    suspend fun clearSessionDraft()
}
