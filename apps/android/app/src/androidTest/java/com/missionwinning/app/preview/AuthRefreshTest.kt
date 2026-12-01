package com.missionwinning.app.preview

import androidx.room.Room
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.missionwinning.core.data.AuthRepository
import com.missionwinning.core.data.MwDatabase
import com.missionwinning.core.data.TokenStore
import com.missionwinning.core.network.AuthSession
import com.missionwinning.core.network.MobileApiClient
import com.missionwinning.core.network.SupabaseAuthClient
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.net.ServerSocket

@RunWith(AndroidJUnit4::class)
class AuthRefreshTest {
    @Test fun offlineRefreshKeepsSignedInAccountWithoutUsingExpiredToken() = runBlocking {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val db = Room.inMemoryDatabaseBuilder(context, MwDatabase::class.java).build()
        try {
            val store = TokenStore(db)
            val url = ServerSocket(0).use { "http://127.0.0.1:${it.localPort}" }
            val auth = AuthRepository(SupabaseAuthClient(url, "test"), store, MobileApiClient(url))
            val clock = System.currentTimeMillis()
            store.save(AuthSession("session", "refresh", clock + 3_600_000, "athlete", "athlete@example.test"))
            auth.bootstrap()
            val expired = AuthSession("session", "refresh", clock - 1_000, "athlete", "athlete@example.test")
            store.save(expired)
            assertNull(auth.ensureFreshAccessToken())
            assertEquals(expired, store.load())
            assertTrue(auth.state.value.signedIn)
            assertNull(auth.accessTokenOrNull())
            auth.bootstrap()
            assertEquals(expired, store.load())
            assertTrue(auth.state.value.signedIn)
        } finally {
            db.close()
        }
    }
}
