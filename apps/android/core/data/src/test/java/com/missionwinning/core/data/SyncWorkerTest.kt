package com.missionwinning.core.data

import androidx.work.ListenableWorker.Result
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test

class SyncWorkerTest {
    @Test fun retriesPreservedSessionUntilRefreshSucceeds() = runBlocking {
        var token: String? = null
        var flushes = 0
        suspend fun work(attempt: Int) = runAuthenticatedSync(attempt, { token }, { true }) { flushes++ }

        assertEquals(Result.retry(), work(0))
        assertEquals(0, flushes)
        assertEquals(Result.failure(), work(SyncEngine.MAX_ATTEMPTS))
        token = "refreshed"
        assertEquals(Result.success(), work(1))
        assertEquals(1, flushes)
    }

    @Test fun doesNotRetryOrFlushAfterSessionIsCleared() = runBlocking {
        assertEquals(Result.success(), runAuthenticatedSync(0, { null }, { false }) {
            error("Must not flush without a token")
        })
    }
}
