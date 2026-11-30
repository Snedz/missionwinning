package com.missionwinning.core.data

import androidx.room.withTransaction
import com.missionwinning.core.network.CoachAccountWeek
import com.missionwinning.core.network.CoachPlanResponseDto
import com.missionwinning.core.network.MobileApiClient
import com.missionwinning.core.network.TrainerAskRequestDto
import com.missionwinning.core.network.TrainerAskResponseDto
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/**
 * Weekly coach plan cache (Room) + network seed/adapt. Never hosts planEngine.
 */
class CoachPlanRepository(
    private val db: MwDatabase,
    private val api: MobileApiClient?,
    private val prefs: PrefsRepository,
    private val fetchAccountWeek: suspend (String, String) -> CoachAccountWeek? = { _, _ -> null },
) {
    private val dao = db.dao()
    private val json = Json { ignoreUnknownKeys = true }
    private val rollover = Mutex()

    suspend fun setEquipmentAndReseed(profile: String): CoachPlanResponseDto {
        val equip = LocalCoachSeed.normalizeEquipment(profile)
        prefs.setEquipmentProfile(equip)
        return rebuildWeek(equip)
    }

    /**
     * @param preferNetwork when true, allow an HTTP seed if no cached plan exists.
     */
    suspend fun ensureCoachPlan(preferNetwork: Boolean = true): CoachPlanResponseDto {
        dao.getCoachPlan()?.let { return decode(it.json) }
        val equip = prefs.equipmentProfile()
        val remote = if (preferNetwork && currentAccount() == null && dao.coachWorkingSets().isEmpty()) {
            api?.fetchCoachPlan(equipment = equip)?.getOrNull()
        } else null
        return db.withTransaction {
            dao.getCoachPlan()?.let { return@withTransaction decode(it.json) }
            val initial = remote ?: offlineSeed(equip)
            savePlanResponse(initial)
            initial
        }
    }

    suspend fun openCoach(
        now: Instant = Instant.now(),
        deviceZone: ZoneId = ZoneId.systemDefault(),
    ): CoachPlanResponseDto = rollover.withLock {
        val account = currentAccount()
        val serverWeek = account?.let { fetchAccountWeek(it, deviceZone.id) }
        db.withTransaction {
            val cached = dao.getCoachPlan()?.let { decode(it.json) }
            val activeAccount = currentAccount()
            val calendar = if (activeAccount == account) {
                resolveCoachCalendar(account != null, serverWeek, now, deviceZone)
            } else null
            if (activeAccount != null && calendar != null) {
                dao.setPref(PrefEntity(zoneKey(activeAccount), calendar.zone.id))
            }
            if (cached != null && (calendar == null || cached.plan.weekStart == calendar.weekStart)) {
                return@withTransaction cached
            }
            val next = calendar?.let { dao.getPref(archiveKey(activeAccount, it.weekStart))?.let(::decode) }
                ?: offlineSeed(prefs.equipmentProfile(), now, calendar?.zone ?: deviceZone, calendar?.today)
            if (cached != null) {
                dao.setPref(PrefEntity(archiveKey(activeAccount, cached.plan.weekStart), json.encodeToString(cached)))
            }
            savePlanResponse(next)
            next
        }
    }

    suspend fun archivedCoachPlan(weekStart: String): CoachPlanResponseDto? =
        dao.getPref(archiveKey(currentAccount(), weekStart))?.let(::decode)

    suspend fun coachToday(now: Instant = Instant.now()): LocalDate = now.atZone(trainingZone()).toLocalDate()

    suspend fun seedAdaptDemo(): CoachPlanResponseDto {
        val equip = prefs.equipmentProfile()
        val remote = api?.postCoachPlan(equipment = equip, withAdaptDemo = true)?.getOrNull()
        return db.withTransaction {
            val week = dao.getCoachPlan()?.let { decode(it.json).plan.weekStart }
            val zone = trainingZone()
            val today = cachedWeekDate(week, LocalDate.now(zone))
            val demo = remote?.takeIf { it.plan.weekStart == LocalCoachSeed.weekStartMonday(today) }
                ?: LocalCoachSeed.build(withAdaptDemo = true, equipment = equip, today = today)
            savePlanResponse(demo)
            demo
        }
    }

    suspend fun markSessionDone(sessionId: String, workoutId: String, planWeekStart: String?) {
        if (planWeekStart.isNullOrBlank()) return
        val cached = dao.getCoachPlan() ?: return
        val current = json.decodeFromString(CoachPlanResponseDto.serializer(), cached.json)
        if (current.plan.weekStart != planWeekStart) return
        val session = current.plan.sessions.find { it.id == sessionId } ?: return
        if (session.status == "done") return
        val next = if (api != null && !LocalCoachSeed.isOfflinePlan(current.plan)) {
            api.adaptPlan(current.plan, sessionId).getOrElse {
                LocalCoachSeed.markDone(current.plan, sessionId)
            }
        } else {
            LocalCoachSeed.markDone(current.plan, sessionId, workoutId, dao.coachProgressionHistory(), zone = trainingZone())
        }
        db.withTransaction {
            if (next.plan.weekStart == planWeekStart && dao.getCoachPlan() == cached) {
                savePlanResponse(next)
            }
        }
    }

    suspend fun forceReseedPlan(): CoachPlanResponseDto = rebuildWeek(prefs.equipmentProfile())

    private suspend fun rebuildWeek(equipment: String): CoachPlanResponseDto = db.withTransaction {
        val current = dao.getCoachPlan()?.let { decode(it.json).plan }
        val zone = trainingZone()
        val next = offlineSeed(equipment, zone = zone, today = cachedWeekDate(current?.weekStart, LocalDate.now(zone)))
        val done = current?.sessions.orEmpty().filter { it.status == "done" }.associateBy { it.dayOffset }
        val plan = if (current?.weekStart == next.plan.weekStart) {
            val daysPerWeek = if (done.isEmpty()) next.plan.daysPerWeek else current.daysPerWeek
            val remainingCount = if (current.sessions.all { it.status == "done" }) 0
                else (daysPerWeek - done.size).coerceAtLeast(0)
            val remaining = next.plan.sessions.filterNot { it.dayOffset in done }.take(remainingCount)
            next.copy(plan = next.plan.copy(
                revision = current.revision + 1,
                daysPerWeek = daysPerWeek,
                sessions = (remaining + done.values).sortedBy { it.dayOffset },
            ))
        } else next
        savePlanResponse(plan)
        plan
    }

    private suspend fun trainingZone(): ZoneId =
        currentAccount()?.let { dao.getPref(zoneKey(it)) }?.let { ZoneId.of(it) } ?: ZoneId.systemDefault()

    private fun cachedWeekDate(week: String?, today: LocalDate): LocalDate {
        if (week == null || week == LocalCoachSeed.weekStartMonday(today)) return today
        return runCatching { LocalDate.parse(week) }.getOrDefault(today)
    }

    suspend fun askTrainer(body: TrainerAskRequestDto): Result<TrainerAskResponseDto> {
        val client = api ?: return Result.failure(IllegalStateException("coach offline"))
        return client.postTrainerAsk(body)
    }

    private suspend fun offlineSeed(
        equipment: String,
        now: Instant = Instant.now(),
        zone: ZoneId = ZoneId.systemDefault(),
        today: LocalDate? = null,
    ): CoachPlanResponseDto = LocalCoachSeed.build(
        equipment = equipment,
        history = dao.coachWorkingSets(),
        weightUnit = prefs.weightUnit(),
        now = now,
        zone = zone,
        today = today ?: now.atZone(zone).toLocalDate(),
    )

    private suspend fun currentAccount(): String? =
        dao.getPref(TokenStore.KEY_USER_ID)?.takeIf(String::isNotBlank)

    private fun decode(payload: String): CoachPlanResponseDto =
        json.decodeFromString(CoachPlanResponseDto.serializer(), payload)

    private fun archiveKey(account: String?, weekStart: String) =
        if (account == null) "coach_week:$weekStart" else "account:$account:coach_week:$weekStart"

    private fun zoneKey(account: String) = "account:$account:coach_timezone"

    private suspend fun savePlanResponse(resp: CoachPlanResponseDto) {
        dao.upsertCoachPlan(
            CoachPlanEntity(json = json.encodeToString(CoachPlanResponseDto.serializer(), resp)),
        )
    }
}

internal data class CoachCalendar(val today: LocalDate, val zone: ZoneId) {
    val weekStart: String get() = LocalCoachSeed.weekStartMonday(today)
}

internal fun resolveCoachCalendar(
    signedIn: Boolean,
    serverWeek: CoachAccountWeek?,
    now: Instant,
    deviceZone: ZoneId,
): CoachCalendar? {
    if (!signedIn) return CoachCalendar(now.atZone(deviceZone).toLocalDate(), deviceZone)
    return serverWeek?.let {
        runCatching {
            CoachCalendar(LocalDate.parse(it.today), ZoneId.of(it.timezone))
                .takeIf { calendar -> calendar.weekStart == it.weekStart }
        }.getOrNull()
    }
}
