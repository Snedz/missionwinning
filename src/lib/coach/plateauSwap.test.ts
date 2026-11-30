import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { CoachContext, CoachPlan, PlanExercise, PlanSession } from '@/lib/coach/types';
import type { CompletedWorkoutLog } from '@/types';
import {
  applyPlateauSwapInPlan,
  canUndoPlateauSwap,
  isPlateauSwapAllowed,
  listPlateauSwapCandidates,
  pickPlateauSwapPrimary,
  plateauedExercisesInPlan,
  undoLastPlateauSwapInPlan,
} from '@/lib/coach/plateauSwap';

const NOW = new Date('2026-07-29T12:00:00Z');

function at(daysAgo: number): string {
  return new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();
}

function ctx(overrides: Partial<CoachContext> = {}): CoachContext {
  return {
    experience: 'intermediate',
    equipment: 'full-gym',
    goalId: 'general',
    daysPerWeek: 3,
    preferredDays: [1, 3, 5],
    history: [],
    readiness: {} as CoachContext['readiness'],
    bodyScores: {
      readiness: 70,
      strain: 40,
      recovery: 60,
      readinessLabelKey: 'todayBodyTrainSmart',
      strainLabelKey: 'todayBodyModerateLoad',
      recoveryLabelKey: 'todayBodyNeedsRest',
    },
    units: 'metric',
    seedId: 'test',
    ...overrides,
  };
}

function planEx(
  exerciseId: string,
  whyKey = 'coachWhyPlateauDeload'
): PlanExercise {
  return { exerciseId, sets: 3, reps: 8, weight: 80, whyKey };
}

function session(
  id: string,
  status: PlanSession['status'],
  exercises: PlanExercise[]
): PlanSession {
  return {
    id,
    dayOffset: 0,
    kind: 'strength',
    name: 'Push',
    focusGroups: ['Chest'],
    exercises,
    estMinutes: 45,
    status,
  };
}

function basePlan(sessions: PlanSession[]): CoachPlan {
  return {
    revision: 1,
    weekStart: '2026-07-28',
    daysPerWeek: 3,
    sessions,
    generatedAt: at(0),
    contextHash: 'h',
    equipmentProfile: 'full-gym',
  };
}

describe('listPlateauSwapCandidates', () => {
  it('prefers catalog alternatives for bench press at full gym', () => {
    const list = listPlateauSwapCandidates('bench-press', 'full-gym');
    assert.ok(list.length >= 1);
    assert.ok(list.some((e) => e.id === 'dumbbell-press' || e.id === 'incline-bench'));
    assert.equal(list.every((e) => e.id !== 'bench-press'), true);
  });

  it('filters to bodyweight-only profile', () => {
    const list = listPlateauSwapCandidates('bench-press', 'bodyweight');
    assert.ok(list.length >= 1);
    assert.equal(
      list.every((e) => !/barbell|cable|machine/i.test(e.equipment ?? '')),
      true
    );
    assert.ok(list.some((e) => e.id === 'push-ups'));
  });

  it('falls back by primary muscle when no alternatives match equipment', () => {
    const pick = pickPlateauSwapPrimary('leg-press', 'bodyweight');
    assert.ok(pick);
    assert.ok(pick.muscleGroups.includes('Legs'));
    assert.equal(pick.muscleGroups.includes('Cardio'), false);
    assert.notEqual(pick.logType, 'duration');
  });
});

describe('applyPlateauSwapInPlan', () => {
  it('rejects swaps outside the candidate list', () => {
    const plan = basePlan([
      session('a', 'planned', [planEx('bench-press')]),
    ]);
    const next = applyPlateauSwapInPlan(plan, ctx(), 'bench-press', 'deadlift');
    assert.equal(next, null);
    assert.equal(isPlateauSwapAllowed('bench-press', 'deadlift', 'full-gym'), false);
  });

  it('swaps all open sessions, leaves done sessions and history untouched', () => {
    const primary = pickPlateauSwapPrimary('bench-press', 'full-gym');
    assert.ok(primary);

    const plan = basePlan([
      session('done', 'done', [planEx('bench-press')]),
      session('mon', 'planned', [planEx('bench-press'), planEx('overhead-press', 'coachWhyHold')]),
      session('thu', 'planned', [planEx('bench-press')]),
    ]);

    const next = applyPlateauSwapInPlan(plan, ctx(), 'bench-press', primary!.id, at(0));
    assert.ok(next);
    assert.equal(next!.revision, 2);
    assert.equal(next!.sessions[0]!.exercises[0]!.exerciseId, 'bench-press');
    assert.equal(next!.sessions[1]!.exercises[0]!.exerciseId, primary!.id);
    assert.equal(next!.sessions[2]!.exercises[0]!.exerciseId, primary!.id);
    assert.equal(next!.sessions[1]!.exercises[1]!.exerciseId, 'overhead-press');
    assert.ok(next!.plateauSwapLedger?.length === 1);
  });

  it('undo restores the previous movement on open sessions', () => {
    const primary = pickPlateauSwapPrimary('bench-press', 'full-gym')!;
    const plan = basePlan([session('mon', 'planned', [planEx('bench-press')])]);
    const swapped = applyPlateauSwapInPlan(plan, ctx(), 'bench-press', primary.id)!;
    const restored = undoLastPlateauSwapInPlan(swapped, ctx());
    assert.ok(restored);
    assert.equal(restored!.sessions[0]!.exercises[0]!.exerciseId, 'bench-press');
    assert.equal(canUndoPlateauSwap(restored!), false);
  });

  it('undo restores saved prescriptions instead of recomputing targets', () => {
    const primary = pickPlateauSwapPrimary('bench-press', 'full-gym')!;
    const stamped = { exerciseId: 'bench-press', sets: 4, reps: 6, weight: 92.5, whyKey: 'coachWhyPlateauDeload' as const };
    const plan = basePlan([session('mon', 'planned', [stamped])]);
    const swapped = applyPlateauSwapInPlan(plan, ctx(), 'bench-press', primary.id)!;
    assert.notEqual(swapped.sessions[0]!.exercises[0]!.weight, 92.5);
    const restored = undoLastPlateauSwapInPlan(swapped, ctx())!;
    assert.equal(restored.sessions[0]!.exercises[0]!.weight, 92.5);
    assert.equal(restored.sessions[0]!.exercises[0]!.reps, 6);
    assert.equal(restored.sessions[0]!.exercises[0]!.whyKey, 'coachWhyPlateauDeload');
  });

  it('skips open sessions that already program the swap target', () => {
    const primary = pickPlateauSwapPrimary('bench-press', 'full-gym')!;
    const plan = basePlan([
      session('keep', 'planned', [
        planEx('bench-press'),
        { exerciseId: primary.id, sets: 3, reps: 10, weight: 40, whyKey: 'coachWhyHold' },
      ]),
    ]);
    assert.equal(applyPlateauSwapInPlan(plan, ctx(), 'bench-press', primary.id), null);
  });

  it('undo only touches sessions captured in the ledger restore', () => {
    const primary = pickPlateauSwapPrimary('bench-press', 'full-gym')!;
    const native = { exerciseId: primary.id, sets: 3, reps: 10, weight: 40, whyKey: 'coachWhyHold' as const };
    const plan = basePlan([
      session('swap', 'planned', [planEx('bench-press')]),
      session('native', 'planned', [native]),
    ]);
    const swapped = applyPlateauSwapInPlan(plan, ctx(), 'bench-press', primary.id)!;
    assert.deepEqual(swapped.sessions[1]!.exercises[0], native);
    const restored = undoLastPlateauSwapInPlan(swapped, ctx())!;
    assert.deepEqual(restored.sessions[1]!.exercises[0], native);
    assert.equal(restored.sessions[0]!.exercises[0]!.exerciseId, 'bench-press');
  });

  it('undo stays available after apply even when plateau why keys clear', () => {
    const primary = pickPlateauSwapPrimary('bench-press', 'full-gym')!;
    const plan = basePlan([session('mon', 'planned', [planEx('bench-press')])]);
    const swapped = applyPlateauSwapInPlan(plan, ctx(), 'bench-press', primary.id)!;
    assert.equal(
      swapped.sessions.some((s) =>
        s.exercises.some((e) => e.whyKey === 'coachWhyPlateauDeload')
      ),
      false
    );
    assert.equal(canUndoPlateauSwap(swapped), true);
  });
});

describe('plateauedExercisesInPlan', () => {
  it('finds plateau whyKey on non-done sessions', () => {
    const history: CompletedWorkoutLog[] = [];
    const plan = basePlan([
      session('a', 'planned', [planEx('squats')]),
      session('b', 'done', [planEx('deadlift')]),
    ]);
    const rows = plateauedExercisesInPlan(plan, history);
    assert.deepEqual(
      rows.map((r) => r.exerciseId),
      ['squats']
    );
  });
});