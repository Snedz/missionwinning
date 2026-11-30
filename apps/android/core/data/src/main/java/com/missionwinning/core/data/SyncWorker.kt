package com.missionwinning.core.data

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import androidx.work.ListenableWorker.Result
import dagger.hilt.EntryPoint
import dagger.hilt.InstallIn
import dagger.hilt.android.EntryPointAccessors
import dagger.hilt.components.SingletonComponent
import kotlinx.coroutines.CancellationException

/**
 * Background sync when connected. Max retries handled by WorkManager + SyncEngine ceiling.
 */
class SyncWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {

    @EntryPoint
    @InstallIn(SingletonComponent::class)
    interface SyncEntryPoint {
        fun syncCoordinator(): SyncCoordinator
        fun authRepository(): AuthRepository
    }

    override suspend fun doWork(): Result {
        return try {
            val entry = EntryPointAccessors.fromApplication(
                applicationContext,
                SyncEntryPoint::class.java,
            )
            val auth = entry.authRepository()
            runAuthenticatedSync(runAttemptCount, auth::ensureFreshAccessToken, auth::hasStoredSession) {
                entry.syncCoordinator().flushOutbox(resetDeadLetters = false)
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            retrySync(runAttemptCount)
        }
    }
}

internal suspend fun runAuthenticatedSync(
    attempt: Int,
    freshToken: suspend () -> String?,
    hasStoredSession: suspend () -> Boolean,
    flush: suspend () -> Unit,
): Result {
    if (freshToken().isNullOrBlank()) {
        return if (hasStoredSession()) retrySync(attempt) else Result.success()
    }
    flush()
    return Result.success()
}

private fun retrySync(attempt: Int): Result =
    if (attempt >= SyncEngine.MAX_ATTEMPTS) Result.failure() else Result.retry()
