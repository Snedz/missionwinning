package com.missionwinning.core.data

import com.missionwinning.core.network.AuthSession
import com.missionwinning.core.network.MobileApiClient
import com.missionwinning.core.network.PremiumStatusDto
import com.missionwinning.core.network.SessionRefreshHttpException
import com.missionwinning.core.network.SupabaseAuthClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.util.concurrent.atomic.AtomicReference

data class AuthUiSnapshot(
    val signedIn: Boolean = false,
    val email: String = "",
    val userId: String = "",
    val premium: Boolean = false,
    val premiumSource: String = "anonymous",
    val configured: Boolean = false,
)

/**
 * Session lifecycle for optional sign-in. Logging never requires this.
 * Access tokens exposed synchronously for [MobileApiClient] via [accessTokenOrNull].
 */
class AuthRepository(
    private val authClient: SupabaseAuthClient,
    private val tokenStore: TokenStore,
    private val mobileApi: MobileApiClient,
) {
    private val sessionRef = AtomicReference<AuthSession?>(null)
    private val refreshMutex = Mutex()
    private val _state = MutableStateFlow(
        AuthUiSnapshot(configured = authClient.isConfigured),
    )
    val state: StateFlow<AuthUiSnapshot> = _state.asStateFlow()

    fun accessTokenOrNull(): String? = sessionRef.get()?.accessToken

    internal fun sessionForSync(): AuthSession? = sessionRef.get()

    internal suspend fun hasStoredSession(): Boolean = tokenStore.load() != null

    suspend fun coachAccountWeek(userId: String, deviceTimezone: String) =
        ensureFreshAccessToken()?.let { token ->
            val session = tokenStore.load()
            if (session?.userId == userId && session.accessToken == token) {
                authClient.coachAccountWeek(token, deviceTimezone).getOrNull()
            } else null
        }

    val isConfigured: Boolean get() = authClient.isConfigured

    /** Load disk session into memory (call from Application onCreate). */
    suspend fun bootstrap() {
        val session = tokenStore.load()
        if (session == null) {
            sessionRef.set(null)
            _state.value = AuthUiSnapshot(configured = authClient.isConfigured)
            return
        }
        applySession(session)
        refreshPremiumQuietly()
    }

    suspend fun requestOtp(email: String): Result<Unit> =
        authClient.requestOtp(email)

    suspend fun verifyOtp(email: String, code: String): Result<AuthSession> {
        val result = authClient.verifyOtp(email, code)
        result.getOrNull()?.let {
            tokenStore.save(it)
            applySession(it)
            refreshPremiumQuietly()
        }
        return result
    }

    suspend fun signOut() = refreshMutex.withLock {
        tokenStore.clear()
        sessionRef.set(null)
        _state.value = AuthUiSnapshot(configured = authClient.isConfigured)
    }

    /**
     * Ensure a non-expired access token when signed in.
     * On hard failure, signs out of tokens only (local logs kept).
     */
    suspend fun ensureFreshAccessToken(): String? {
        val current = tokenStore.load() ?: run {
            sessionRef.set(null)
            return null
        }
        if (!current.needsRefresh()) {
            sessionRef.set(current)
            return current.accessToken
        }
        return refreshMutex.withLock {
            val again = tokenStore.load() ?: return@withLock null
            if (!again.needsRefresh()) {
                sessionRef.set(again)
                return@withLock again.accessToken
            }
            val refreshed = authClient.refresh(again.refreshToken).getOrElse { failure ->
                if (failure is CancellationException) throw failure
                if (tokenStore.load() != again) return@withLock null
                if (failure is SessionRefreshHttpException && failure.statusCode in setOf(400, 401)) {
                    tokenStore.clear()
                    sessionRef.set(null)
                    _state.value = AuthUiSnapshot(configured = authClient.isConfigured)
                } else {
                    sessionRef.set(null)
                }
                return@withLock null
            }
            if (tokenStore.load() != again) return@withLock null
            tokenStore.save(refreshed)
            applySession(refreshed)
            refreshed.accessToken
        }
    }

    suspend fun refreshPremium(): PremiumStatusDto {
        val token = ensureFreshAccessToken()
        if (token.isNullOrBlank()) {
            _state.value = _state.value.copy(premium = false, premiumSource = "anonymous")
            return PremiumStatusDto(premium = false, source = "anonymous")
        }
        val result = mobileApi.fetchPremiumStatus().getOrElse {
            PremiumStatusDto(premium = false, source = "error")
        }
        _state.value = _state.value.copy(
            premium = result.premium,
            premiumSource = result.source,
        )
        return result
    }

    private fun applySession(session: AuthSession) {
        sessionRef.set(session.takeUnless { it.isExpired() })
        _state.value = AuthUiSnapshot(
            signedIn = true,
            email = session.email,
            userId = session.userId,
            premium = _state.value.premium,
            premiumSource = _state.value.premiumSource,
            configured = authClient.isConfigured,
        )
    }

    private suspend fun refreshPremiumQuietly() {
        runCatching { refreshPremium() }
    }
}