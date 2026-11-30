package com.missionwinning.app.di

import android.content.Context
import com.missionwinning.app.BuildConfig
import com.missionwinning.core.data.AuthRepository
import com.missionwinning.core.data.CoachPlanRepository
import com.missionwinning.core.data.CustomExerciseRepository
import com.missionwinning.core.data.MwDatabase
import com.missionwinning.core.data.MwRepository
import com.missionwinning.core.data.PrefsRepository
import com.missionwinning.core.data.NoOpPremiumPurchaseGateway
import com.missionwinning.core.data.PremiumPurchaseGateway
import com.missionwinning.core.data.RoutineRepository
import com.missionwinning.core.data.SessionDraftRepository
import com.missionwinning.core.data.SyncCoordinator
import com.missionwinning.core.data.SyncEngine
import com.missionwinning.core.data.SyncScheduler
import com.missionwinning.core.data.TokenStore
import com.missionwinning.core.data.WorkoutImportRepository
import com.missionwinning.core.data.WorkoutRepository
import com.missionwinning.core.network.MobileApiClient
import com.missionwinning.core.network.SupabaseAuthClient
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object AppModule {
    @Provides
    @Singleton
    fun provideDatabase(@ApplicationContext context: Context): MwDatabase =
        MwDatabase.get(context)

    @Provides
    @Singleton
    fun provideSupabaseAuthClient(): SupabaseAuthClient =
        SupabaseAuthClient(
            supabaseUrl = BuildConfig.SUPABASE_URL,
            anonKey = BuildConfig.SUPABASE_ANON_KEY,
        )

    @Provides
    @Singleton
    fun provideTokenStore(db: MwDatabase): TokenStore = TokenStore(db)

    /**
     * Api + Auth are co-dependent: api needs tokenProvider, auth needs api for premium.
     * Construct both, then wire tokenProvider via AuthRepository.accessTokenOrNull.
     */
    @Provides
    @Singleton
    fun provideAuthAndApi(
        authClient: SupabaseAuthClient,
        tokenStore: TokenStore,
    ): AuthAndApi {
        val holder = AuthAndApiHolder()
        val api = MobileApiClient(
            baseUrl = BuildConfig.API_BASE_URL,
            tokenProvider = { holder.auth?.accessTokenOrNull() },
            privateAccessCookie = BuildConfig.PRIVATE_ACCESS_COOKIE.takeIf { it.isNotBlank() },
        )
        val auth = AuthRepository(authClient, tokenStore, api)
        holder.auth = auth
        return AuthAndApi(auth = auth, api = api)
    }

    @Provides
    @Singleton
    fun provideApiClient(bundle: AuthAndApi): MobileApiClient = bundle.api

    @Provides
    @Singleton
    fun provideAuthRepository(bundle: AuthAndApi): AuthRepository = bundle.auth

    @Provides
    @Singleton
    fun provideSyncEngine(
        db: MwDatabase,
        api: MobileApiClient,
        auth: AuthRepository,
    ): SyncEngine = SyncEngine(db, api, auth)

    @Provides
    @Singleton
    fun providePrefsRepository(db: MwDatabase, api: MobileApiClient): PrefsRepository =
        PrefsRepository(db, api)

    @Provides
    @Singleton
    fun provideSyncCoordinator(
        db: MwDatabase,
        api: MobileApiClient,
        syncEngine: SyncEngine,
    ): SyncCoordinator = SyncCoordinator(db, api, syncEngine)

    @Provides
    @Singleton
    fun provideCoachPlanRepository(
        db: MwDatabase,
        api: MobileApiClient,
        prefs: PrefsRepository,
        auth: AuthRepository,
    ): CoachPlanRepository = CoachPlanRepository(db, api, prefs, auth::coachAccountWeek)

    @Provides
    @Singleton
    fun provideWorkoutRepository(
        db: MwDatabase,
        prefs: PrefsRepository,
        sync: SyncCoordinator,
    ): WorkoutRepository = WorkoutRepository(db, prefs, sync)

    @Provides
    @Singleton
    fun provideRoutineRepository(
        db: MwDatabase,
        sync: SyncCoordinator,
    ): RoutineRepository = RoutineRepository(db, sync)

    @Provides
    @Singleton
    fun provideCustomExerciseRepository(
        db: MwDatabase,
        sync: SyncCoordinator,
    ): CustomExerciseRepository = CustomExerciseRepository(db, sync)

    @Provides
    @Singleton
    fun provideSessionDraftRepository(db: MwDatabase): SessionDraftRepository =
        SessionDraftRepository(db)

    @Provides
    @Singleton
    fun provideWorkoutImportRepository(
        db: MwDatabase,
        sync: SyncCoordinator,
    ): WorkoutImportRepository = WorkoutImportRepository(db, sync)

    @Provides
    @Singleton
    fun provideRepository(
        prefs: PrefsRepository,
        coach: CoachPlanRepository,
        workouts: WorkoutRepository,
        routines: RoutineRepository,
        sync: SyncCoordinator,
        customExercises: CustomExerciseRepository,
        transfer: WorkoutImportRepository,
    ): MwRepository = MwRepository(prefs, coach, workouts, routines, sync, customExercises, transfer)

    @Provides
    @Singleton
    fun provideSyncScheduler(
        @ApplicationContext context: Context,
    ): SyncScheduler = SyncScheduler(context)
}

/** Package of co-constructed auth + mobile API. */
data class AuthAndApi(
    val auth: AuthRepository,
    val api: MobileApiClient,
)

private class AuthAndApiHolder {
    @Volatile var auth: AuthRepository? = null
}

@Module
@InstallIn(SingletonComponent::class)
object BillingBindModule {
    @Provides
    @Singleton
    fun premiumPurchaseGateway(): PremiumPurchaseGateway = NoOpPremiumPurchaseGateway()
}
