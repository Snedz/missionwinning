package com.missionwinning.core.data

import androidx.room.withTransaction
import com.missionwinning.core.network.CoachPlanResponseDto
import com.missionwinning.core.network.MobileApiClient
import com.missionwinning.core.network.TrainerAskRequestDto
import com.missionwinning.core.network.TrainerAskResponseDto
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

/**
 * Weekly coach plan cache (Room) + network seed/adapt. Never hosts planEngine.
 */
class CoachPlanRepository(
    private val db: MwDatabase,
    private val api: MobileApiClient?,
    private val prefs: PrefsRepository,
) {
    private val dao = db.dao()
    private val json = Json { ignoreUnknownKeys = true }

    suspend fun setEquipmentAndReseed(profile: String): CoachPlanResponseDto {
        val equip = LocalCoachSeed.normalizeEquipment(profile)
        prefs.setEquipmentProfile(equip)
        val plan = if (api != null) {
            api.postCoachPlan(equipment = equip, withAdaptDemo = false)
                .getOrElse { offlineSeed(equip) }
        } else {
            offlineSeed(equip)
        }
        savePlanResponse(plan)
        return plan
    }

    /**
     * @param preferNetwork when true, try HTTP first; on failure use Room then seed.
     */
    suspend fun ensureCoachPlan(preferNetwork: Boolean = true): CoachPlanResponseDto {
        val equip = prefs.equipmentProfile()
        if (preferNetwork && api != null) {
            api.fetchCoachPlan(equipment = equip).getOrNull()?.let { remote ->
                savePlanResponse(remote)
                return remote
            }
        }
        dao.getCoachPlan()?.let {
            return json.decodeFromString(CoachPlanResponseDto.serializer(), it.json)
        }
        val local = offlineSeed(equip)
        savePlanResponse(local)
        return local
    }

    suspend fun seedAdaptDemo(): CoachPlanResponseDto {
        val equip = prefs.equipmentProfile()
        val demo = if (api != null) {
            api.postCoachPlan(equipment = equip, withAdaptDemo = true)
                .getOrElse { LocalCoachSeed.build(withAdaptDemo = true, equipment = equip) }
        } else {
            LocalCoachSeed.build(withAdaptDemo = true, equipment = equip)
        }
        savePlanResponse(demo)
        return demo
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
            LocalCoachSeed.markDone(current.plan, sessionId, workoutId, dao.coachProgressionHistory())
        }
        db.withTransaction {
            if (next.plan.weekStart == planWeekStart && dao.getCoachPlan() == cached) {
                savePlanResponse(next)
            }
        }
    }

    suspend fun forceReseedPlan(): CoachPlanResponseDto {
        val equip = prefs.equipmentProfile()
        val plan = if (api != null) {
            api.fetchCoachPlan(equipment = equip).getOrElse {
                api.postCoachPlan(equipment = equip, withAdaptDemo = false)
                    .getOrElse { offlineSeed(equip) }
            }
        } else {
            offlineSeed(equip)
        }
        savePlanResponse(plan)
        return plan
    }

    suspend fun askTrainer(body: TrainerAskRequestDto): Result<TrainerAskResponseDto> {
        val client = api ?: return Result.failure(IllegalStateException("coach offline"))
        return client.postTrainerAsk(body)
    }

    private suspend fun offlineSeed(equipment: String): CoachPlanResponseDto = LocalCoachSeed.build(
        equipment = equipment,
        history = dao.coachWorkingSets(),
        weightUnit = prefs.weightUnit(),
    )

    private suspend fun savePlanResponse(resp: CoachPlanResponseDto) {
        dao.upsertCoachPlan(
            CoachPlanEntity(json = json.encodeToString(CoachPlanResponseDto.serializer(), resp)),
        )
    }
}
