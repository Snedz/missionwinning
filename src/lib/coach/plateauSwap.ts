/**
 * Plateau-tip 1-tap exercise swap — biomechanically close stand-ins for a stalled lift.
 * Pure, offline. Replaces the movement on all non-done plan sessions; history untouched.
 */

import { EXERCISES, getExerciseById } from '@/data/exercises';
import { EXERCISE_ALTERNATIVES } from '@/data/exerciseEnrichment';
import { equipmentMatches } from '@/lib/coach/equipment';
import { nextTargets } from '@/lib/coach/progression';
import { stallSignal } from '@/lib/coach/progress';
import type {
  CoachContext,
  CoachPlan,
  EquipmentProfile,
  PlanExercise,
  PlanSession,
  PlateauSwapLedgerEntry,
} from '@/lib/coach/types';
import type { HomeGymKit } from '@/lib/workout/homeGymKit';
import { rankSwapCandidates } from '@/lib/workout/activeConsole';
import type { CompletedWorkoutLog, Exercise } from '@/types';

function primaryMuscle(ex: Exercise): string | null {
  return ex.muscleGroups[0] ?? null;
}

function sharesPrimaryMuscle(a: Exercise, b: Exercise): boolean {
  const pa = primaryMuscle(a);
  if (!pa) return false;
  return b.muscleGroups.includes(pa as Exercise['muscleGroups'][number]);
}

const localeSort = (a: string, b: string) => a.localeCompare(b, 'en');

function isPlateauSwapCompatible(from: Exercise, to: Exercise): boolean {
  const fromCardio = from.muscleGroups.includes('Cardio');
  const toCardio = to.muscleGroups.includes('Cardio');
  if (fromCardio !== toCardio) return false;
  const fromDuration = from.logType === 'duration';
  const toDuration = to.logType === 'duration';
  if (fromDuration !== toDuration) return false;
  const fromTags = new Set(from.tags ?? ['strength']);
  const toTags = to.tags ?? ['strength'];
  if (!toTags.some((t) => fromTags.has(t))) return false;
  return true;
}

function collectAlternativeIds(exerciseId: string, current?: Exercise): string[] {
  const ids = new Set<string>();
  for (const id of current?.alternatives ?? []) ids.add(id);
  for (const id of EXERCISE_ALTERNATIVES[exerciseId] ?? []) ids.add(id);
  return [...ids];
}

/**
 * Equipment-filtered swap candidates for a plateaued lift — alternatives first, then catalog fallback.
 */
export function listPlateauSwapCandidates(
  exerciseId: string,
  profile: EquipmentProfile,
  kit?: HomeGymKit | null
): Exercise[] {
  const current = getExerciseById(exerciseId);
  if (!current) return [];

  const ranked: Exercise[] = [];
  const seen = new Set<string>();

  const add = (ex: Exercise | undefined) => {
    if (!ex || ex.id === exerciseId || seen.has(ex.id)) return;
    if (!equipmentMatches(ex, profile, kit)) return;
    if (!isPlateauSwapCompatible(current, ex)) return;
    seen.add(ex.id);
    ranked.push(ex);
  };

  for (const id of collectAlternativeIds(exerciseId, current)) {
    add(getExerciseById(id));
  }

  if (ranked.length === 0) {
    const pool = EXERCISES.filter(
      (e) =>
        e.id !== exerciseId &&
        equipmentMatches(e, profile, kit) &&
        sharesPrimaryMuscle(current, e) &&
        isPlateauSwapCompatible(current, e)
    );
    return rankSwapCandidates(pool, current, localeSort).slice(0, 3);
  }

  return rankSwapCandidates(ranked, current, localeSort);
}

export function pickPlateauSwapPrimary(
  exerciseId: string,
  profile: EquipmentProfile,
  kit?: HomeGymKit | null
): Exercise | null {
  return listPlateauSwapCandidates(exerciseId, profile, kit)[0] ?? null;
}

export function isPlateauSwapAllowed(
  fromExerciseId: string,
  toExerciseId: string,
  profile: EquipmentProfile,
  kit?: HomeGymKit | null
): boolean {
  if (!fromExerciseId || !toExerciseId || fromExerciseId === toExerciseId) return false;
  return listPlateauSwapCandidates(fromExerciseId, profile, kit).some((e) => e.id === toExerciseId);
}

function exerciseIsPlateaued(
  exerciseId: string,
  whyKey: string | undefined,
  history: CompletedWorkoutLog[]
): boolean {
  if (whyKey === 'coachWhyPlateauDeload') return true;
  return stallSignal(history, exerciseId).kind === 'plateaued';
}

/** True when an open session still programs this lift with a plateau why/signal (swap offer). */
export function openSessionOffersPlateauSwap(
  plan: CoachPlan,
  history: CompletedWorkoutLog[],
  exerciseId: string
): boolean {
  return plan.sessions.some(
    (s) =>
      s.status !== 'done' &&
      s.exercises.some(
        (ex) =>
          ex.exerciseId === exerciseId &&
          exerciseIsPlateaued(ex.exerciseId, ex.whyKey, history)
      )
  );
}

export function plateauSwapAnchorExerciseId(plan: CoachPlan): string | null {
  const last = plan.plateauSwapLedger?.[plan.plateauSwapLedger.length - 1];
  return last?.fromExerciseId ?? null;
}

export function plateauedExercisesInPlan(
  plan: CoachPlan,
  history: CompletedWorkoutLog[]
): { exerciseId: string; sessionIds: string[] }[] {
  const map = new Map<string, Set<string>>();
  for (const s of plan.sessions) {
    if (s.status === 'done') continue;
    for (const ex of s.exercises) {
      if (!exerciseIsPlateaued(ex.exerciseId, ex.whyKey, history)) continue;
      const set = map.get(ex.exerciseId) ?? new Set<string>();
      set.add(s.id);
      map.set(ex.exerciseId, set);
    }
  }
  return [...map.entries()].map(([exerciseId, sessionIds]) => ({
    exerciseId,
    sessionIds: [...sessionIds],
  }));
}

/** First plateaued lift on open sessions with a valid 1-tap candidate, or null. */
export function primaryPlateauSwapOffer(
  plan: CoachPlan,
  history: CompletedWorkoutLog[],
  kit?: HomeGymKit | null
): { fromExerciseId: string; toExerciseId: string } | null {
  for (const row of plateauedExercisesInPlan(plan, history)) {
    const pick = pickPlateauSwapPrimary(row.exerciseId, plan.equipmentProfile, kit);
    if (pick) {
      return { fromExerciseId: row.exerciseId, toExerciseId: pick.id };
    }
  }
  return null;
}

function materializeSwappedExercise(
  ex: PlanExercise,
  toExerciseId: string,
  ctx: CoachContext
): PlanExercise {
  const targets = nextTargets(
    toExerciseId,
    ctx.history,
    ctx.units,
    ctx.goalId,
    ctx.experience,
    ctx.loadZone
  );
  return {
    exerciseId: toExerciseId,
    sets: ex.sets,
    reps: targets.reps,
    weight: targets.weight,
    loadPct: targets.loadPct,
    whyKey: targets.whyKey,
  };
}

function sessionUsesExercise(s: PlanSession, exerciseId: string): boolean {
  return s.exercises.some((e) => e.exerciseId === exerciseId);
}

/**
 * Apply a plateau swap across every non-done session that still programs `fromExerciseId`.
 */
export function applyPlateauSwapInPlan(
  plan: CoachPlan,
  ctx: CoachContext,
  fromExerciseId: string,
  toExerciseId: string,
  nowIso = new Date().toISOString()
): CoachPlan | null {
  if (!isPlateauSwapAllowed(fromExerciseId, toExerciseId, plan.equipmentProfile, ctx.homeGymKit)) {
    return null;
  }

  let touched = false;
  const restores: PlateauSwapLedgerEntry['restores'] = [];
  const sessions = plan.sessions.map((s) => {
    if (s.status === 'done' || !sessionUsesExercise(s, fromExerciseId)) return s;
    if (s.exercises.some((e) => e.exerciseId === toExerciseId)) return s;
    const exercisesBefore = s.exercises.map((e) => ({ ...e }));
    restores.push({ sessionId: s.id, exercisesBefore });
    touched = true;
    return {
      ...s,
      exercises: s.exercises.map((ex) =>
        ex.exerciseId === fromExerciseId
          ? materializeSwappedExercise(ex, toExerciseId, ctx)
          : ex
      ),
    };
  });

  if (!touched) return null;

  const ledger: PlateauSwapLedgerEntry[] = [
    ...(plan.plateauSwapLedger ?? []),
    { fromExerciseId, toExerciseId, appliedAt: nowIso, restores },
  ];

  return {
    ...plan,
    sessions,
    revision: plan.revision + 1,
    plateauSwapLedger: ledger.slice(-8),
  };
}

/** Undo the most recent plateau swap on sessions captured in the ledger restore rows. */
export function undoLastPlateauSwapInPlan(plan: CoachPlan, _ctx: CoachContext): CoachPlan | null {
  const last = plan.plateauSwapLedger?.[plan.plateauSwapLedger.length - 1];
  if (!last?.restores?.length) return null;

  let touched = false;
  const restoreBySession = new Map(last.restores.map((r) => [r.sessionId, r]));
  const sessions = plan.sessions.map((s) => {
    const restore = restoreBySession.get(s.id);
    if (!restore || s.status === 'done') return s;
    if (!s.exercises.some((e) => e.exerciseId === last.toExerciseId)) return s;
    touched = true;
    return {
      ...s,
      exercises: restore.exercisesBefore.map((e) => ({ ...e })),
    };
  });

  if (!touched) return null;

  return {
    ...plan,
    sessions,
    revision: plan.revision + 1,
    plateauSwapLedger: (plan.plateauSwapLedger ?? []).slice(0, -1),
  };
}

export function canUndoPlateauSwap(plan: CoachPlan): boolean {
  const last = plan.plateauSwapLedger?.[plan.plateauSwapLedger.length - 1];
  if (!last?.restores?.length) return false;
  return last.restores.some((r) => {
    const s = plan.sessions.find((x) => x.id === r.sessionId);
    if (!s || s.status === 'done') return false;
    return s.exercises.some((e) => e.exerciseId === last.toExerciseId);
  });
}