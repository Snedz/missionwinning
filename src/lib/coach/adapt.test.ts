import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getExerciseById } from '@/data/exercises';
import type { CompletedWorkoutLog } from '@/types';
import { buildCoachContextFromInputs } from '@/lib/coach/contextBuilder';
import { equipmentMatches } from '@/lib/coach/equipment';
import { generateWeek } from '@/lib/coach/planEngine';
import type { PlanSession } from '@/lib/coach/types';
import { adaptPlan, adaptForEquipmentChange, markSessionsFromExternalWorkouts, reconcileArchivedCompletions, regenerateFutureSessions, sessionsMateriallyEqual } from '@/lib/coach/adapt';

describe('account-week workout matching', () => {
  const week = '2026-07-06';
  const timezone = 'Pacific/Kiritimati';
  const exercise = getExerciseById('squats')!;
  const ctx = buildCoachContextFromInputs({ history: [], daysPerWeek: 3 });
  const base = generateWeek(ctx, week, 1, week);
  const first: PlanSession = {
    ...base.sessions[0]!,
    dayOffset: 0,
    status: 'planned' as const,
    focusGroups: ['Legs', 'Core'],
    exercises: [{ exerciseId: exercise.id, sets: 3, reps: 10, weight: 72.5, whyKey: 'test' }],
  };
  const plan = { ...base, sessions: [first, { ...first, id: 'second', dayOffset: 2 }] };
  const workout: CompletedWorkoutLog = {
    id: 'workout',
    workoutName: 'Squat',
    startedAt: '2026-07-05T12:05:00Z',
    completedAt: '2026-07-05T13:05:00Z',
    durationSeconds: 3600,
    exercises: [{ exerciseId: exercise.id, sets: [{ reps: 10, weight: 72.5 }] }],
    totalVolume: 725,
  };

  it('keeps a Sunday draft completed on Monday in History but does not complete the new assignment', () => {
    const sundayDraft = { ...workout, startedAt: '2026-07-05T09:55:00Z' };
    assert.equal(markSessionsFromExternalWorkouts(plan, [sundayDraft], week, timezone), plan);
  });

  it('completes a same-week assignment once and keeps personalized weight', () => {
    const history = [workout];
    const once = markSessionsFromExternalWorkouts(plan, history, week, timezone);
    const retry = markSessionsFromExternalWorkouts(once, history, week, timezone);
    assert.deepEqual(once.sessions.map((session) => session.status), ['done', 'planned']);
    assert.deepEqual(retry.sessions, once.sessions);
    assert.equal(retry.sessions[0]!.exercises[0]!.weight, 72.5);
  });

  it('reconciles a workout logged before calendar resolution into its archived week once', () => {
    const archived = reconcileArchivedCompletions(plan, [workout], timezone);
    assert.equal(archived.revision, plan.revision + 1);
    assert.equal(archived.sessions[0]!.status, 'done');
    assert.equal(archived.sessions[0]!.exercises[0]!.weight, 72.5);
    assert.equal(reconcileArchivedCompletions(archived, [workout], timezone), archived);
  });

  it('does not assign a compatible log twice when the completed session predates workout IDs', () => {
    const legacy = { ...plan, sessions: [{ ...first, status: 'done' as const }, plan.sessions[1]!] };
    assert.equal(reconcileArchivedCompletions(legacy, [workout], timezone), legacy);
    const unrelated: PlanSession = { ...legacy.sessions[0]!, focusGroups: ['Chest'] };
    const unmatchedLegacy = {
      ...legacy,
      sessions: [unrelated, plan.sessions[1]!],
    };
    assert.equal(reconcileArchivedCompletions(unmatchedLegacy, [workout], timezone).sessions[1]!.completedWorkoutId, workout.id);
  });
});

describe('adaptPlan', () => {
  /*
   * `.207` — this test used to pass `today = weekStart` and then assert
   * `missed.length >= 0`, which is true of every array ever created. It was
   * green for the whole life of the bug it was named after, and it is why the
   * defect below survived: `useCoachPlan` also passed `weekStart` as today, so
   * `todayDayOffset` was always 0, `dayOffset < todayOffset` never matched, and
   * **no session was ever marked missed on the automatic path.** The "life
   * happened, remaining days re-spread" adaptation could not fire at all.
   *
   * A Thursday, and a real count.
   */
  it('marks past planned sessions as missed', () => {
    const ctx = buildCoachContextFromInputs({
      history: [],
      experience: 'beginner',
      equipment: 'bodyweight',
      goal: 'goal:general',
      daysPerWeek: 3,
      seedId: 'adapt-miss',
    });
    // 2026-07-06 is a Monday; 2026-07-09 is the Thursday of the same week.
    const plan = generateWeek(ctx, '2026-07-06');
    const before = plan.sessions.filter((s) => s.dayOffset < 3 && s.status === 'planned');
    assert.ok(before.length > 0, 'fixture should have planned sessions before Thursday');

    const adapted = adaptPlan(plan, ctx, '2026-07-09');
    const stillPlannedInThePast = adapted.sessions.filter(
      (s) => s.dayOffset < 3 && s.status === 'planned'
    );
    assert.deepEqual(
      stillPlannedInThePast,
      [],
      'a session whose day has passed is missed or done — never still "planned"'
    );
  });

  it('marks nothing missed on the first day of the week', () => {
    const ctx = buildCoachContextFromInputs({
      history: [],
      experience: 'beginner',
      equipment: 'bodyweight',
      goal: 'goal:general',
      daysPerWeek: 3,
      seedId: 'adapt-miss-monday',
    });
    const plan = generateWeek(ctx, '2026-07-06', 1, '2026-07-06');
    const adapted = adaptPlan(plan, ctx, '2026-07-06');
    assert.deepEqual(
      adapted.sessions.filter((s) => s.status === 'missed'),
      [],
      'nothing has been missed yet on Monday — the other direction of the same rule'
    );
  });

  /*
   * Cold-start Sunday: seed used to place Mon/Wed/Fri, adapt marked all three
   * missed (no remaining future sessions to re-spread), and Coach opened with
   * "Life happened — 3 sessions missed" for an athlete who had never trained.
   */
  it('does not leave a wall of missed sessions on a cold-start late week', () => {
    const ctx = buildCoachContextFromInputs({
      history: [],
      experience: 'beginner',
      equipment: 'bodyweight',
      goal: 'goal:general',
      daysPerWeek: 3,
      seedId: 'adapt-cold-sunday',
    });
    // Generate as if Monday (full pattern), then adapt on Sunday — the stored
    // plan shape an athlete would hit after a mid-week code path or old seed.
    const plan = generateWeek(ctx, '2026-07-06', 1, '2026-07-06');
    assert.ok(
      plan.sessions.some((s) => s.dayOffset < 6),
      'fixture needs past-week sessions to exercise the collapse path'
    );
    const adapted = adaptPlan(plan, ctx, '2026-07-12'); // Sunday of that week
    const missed = adapted.sessions.filter((s) => s.status === 'missed');
    const planned = adapted.sessions.filter(
      (s) => s.status === 'planned' || s.status === 'swapped'
    );
    assert.deepEqual(missed, [], 'cold start must not paint past seed days as missed');
    assert.ok(planned.length >= 1, 'at least one session must still be open on Sunday');
    assert.ok(
      planned.every((s) => s.dayOffset >= 6),
      'open sessions sit on the remaining day(s), not the past'
    );
  });

  it('generateWeek mid-week only schedules remaining days', () => {
    const ctx = buildCoachContextFromInputs({
      history: [],
      experience: 'beginner',
      equipment: 'bodyweight',
      goal: 'goal:general',
      daysPerWeek: 3,
      seedId: 'gen-midweek',
    });
    // Thursday of the week starting Monday 2026-07-06
    const plan = generateWeek(ctx, '2026-07-06', 1, '2026-07-09');
    assert.ok(plan.sessions.length >= 1);
    assert.ok(
      plan.sessions.every((s) => s.dayOffset >= 3),
      `no session before Thursday, got offsets ${plan.sessions.map((s) => s.dayOffset)}`
    );
    assert.ok(
      plan.sessions.every((s) => s.status === 'planned'),
      'fresh generate is all planned'
    );
  });

  it('swaps today strength to recovery when readiness low', () => {
    const ctx = buildCoachContextFromInputs({
      history: [],
      experience: 'intermediate',
      equipment: 'dumbbells',
      goal: 'goal:strength',
      daysPerWeek: 4,
      seedId: 'adapt-readiness',
    });
    ctx.bodyScores.readiness = 30;
    const plan = generateWeek(ctx, '2026-07-06');
    const todaySession = plan.sessions.find((s) => s.dayOffset === 0);
    if (todaySession?.kind === 'strength') {
      const adapted = adaptPlan(plan, ctx, '2026-07-06');
      const today = adapted.sessions.find((s) => s.dayOffset === 0);
      assert.ok(today?.kind === 'recovery' || today?.status === 'swapped');
    }
  });

  /*
   * `.207` — the recovery swap targets `dayOffset === todayOffset`, and
   * `todayOffset` was always 0. So on a Thursday with readiness 30 the app
   * swapped **Monday's** session — already in the past — and left Thursday's
   * heavy squat day exactly where it was. The athlete asked for a lighter day
   * and got one, retroactively, on a day they had already trained.
   */
  it('swaps the session for the day it actually is', () => {
    const ctx = buildCoachContextFromInputs({
      history: [],
      experience: 'intermediate',
      equipment: 'full-gym',
      goal: 'goal:strength',
      daysPerWeek: 5,
      seedId: 'adapt-readiness-midweek',
    });
    ctx.bodyScores.readiness = 30;
    const generated = generateWeek(ctx, '2026-07-06');

    /*
     * Preconditions are asserted, never skipped past.
     *
     * The first draft of this test read `if (session?.kind !== 'strength') return;`
     * and the `recovery-swap-hits-the-wrong-day` mutant **survived** — the
     * fixture has no session on day 3 at all, so the test returned without
     * asserting anything. That is the fifth vacuous guard in this programme and
     * the reason the rule is now: state what the fixture must provide, and fail
     * loudly when it stops providing it.
     *
     * Days 0 and 1 are marked done so the missed-session re-spread (which runs
     * first and rewrites dayOffsets) cannot move the session under test.
     */
    const TODAY_OFFSET = 2; // 2026-07-08, the Wednesday of that week
    const plan = {
      ...generated,
      sessions: generated.sessions.map((s) =>
        s.dayOffset < TODAY_OFFSET ? { ...s, status: 'done' as const } : s
      ),
    };
    const target = plan.sessions.find((s) => s.dayOffset === TODAY_OFFSET);
    assert.ok(target, `fixture must have a session on day ${TODAY_OFFSET}`);
    assert.equal(target.kind, 'strength', 'the swap only applies to a strength session');

    const adapted = adaptPlan(plan, ctx, '2026-07-08');
    const after = adapted.sessions.find((s) => s.dayOffset === TODAY_OFFSET);
    assert.ok(
      after?.kind === 'recovery' || after?.status === 'swapped',
      "low readiness on Wednesday must reach Wednesday's session — it used to swap Monday's, " +
        'because todayOffset was always 0'
    );
  });

  /*
   * `.207` — the revision is a claim, and it was made unconditionally.
   *
   * `adaptPlan` returned `plan.revision + 1` every time, and `useCoachPlan`
   * guards its save with `next.revision !== existing.revision` — always true. So
   * every mount rewrote the plan and called `scheduleCoachPush()`. Downstream,
   * `hasCoachAdaptationSignal` is `revision > 1`, so `CoachAdaptBanner` told
   * every athlete on every visit that the coach had adapted their week, whether
   * or not anything had changed. `.127`: nothing said on thin data.
   */
  it('does not claim an adaptation when nothing changed', () => {
    const ctx = buildCoachContextFromInputs({
      history: [],
      experience: 'beginner',
      equipment: 'bodyweight',
      goal: 'goal:general',
      daysPerWeek: 3,
      seedId: 'adapt-idempotent',
    });
    const plan = generateWeek(ctx, '2026-07-06');
    const once = adaptPlan(plan, ctx, '2026-07-06');
    const twice = adaptPlan(once, ctx, '2026-07-06');

    assert.equal(
      twice.revision,
      once.revision,
      'adapting an already-adapted, unchanged week must not bump the revision — ' +
        'that is what made the "your coach adapted your week" banner permanent'
    );
    assert.deepEqual(twice.sessions, once.sessions, 'and the week itself must be unchanged');
  });

  it('H-08: order-only week is not a material adapt', () => {
    const ctx = buildCoachContextFromInputs({
      history: [],
      experience: 'beginner',
      equipment: 'bodyweight',
      goal: 'goal:general',
      daysPerWeek: 3,
      seedId: 'adapt-order-only',
    });
    const plan = generateWeek(ctx, '2026-07-06');
    assert.ok(plan.sessions.length >= 2, 'need two sessions to reorder');
    const reversed = [...plan.sessions].reverse();
    assert.equal(
      sessionsMateriallyEqual(plan.sessions, reversed),
      true,
      'the same sessions in another array order must not mount a diff'
    );
    const dropped = plan.sessions.map((s, i) =>
      i === 0 ? { ...s, exercises: [] } : s
    );
    assert.equal(
      sessionsMateriallyEqual(plan.sessions, dropped),
      false,
      'dropping a session\'s exercises is material — the banner must still fire'
    );
  });

  it('still bumps the revision when the week really changes', () => {
    const ctx = buildCoachContextFromInputs({
      history: [],
      experience: 'beginner',
      equipment: 'bodyweight',
      goal: 'goal:general',
      daysPerWeek: 3,
      seedId: 'adapt-real-change',
    });
    const plan = generateWeek(ctx, '2026-07-06');
    const adapted = adaptPlan(plan, ctx, '2026-07-09');
    if (adapted.sessions.some((s, i) => s.status !== plan.sessions[i]?.status)) {
      assert.equal(
        adapted.revision,
        plan.revision + 1,
        'a week that changed must say so — the guard above must not silence real adaptations'
      );
    }
  });

  it('checks lazy catalog exercises in saved dumbbells plans on a cold start', async () => {
    const week = '2026-01-26';
    const ctx = buildCoachContextFromInputs({
      history: [], equipment: 'dumbbells', daysPerWeek: 2, experience: 'beginner',
      goal: 'goal:strength', seedId: 'local', includeCheckIn: false, homeGymKit: null,
    });
    assert.equal(getExerciseById('incline-dumbbell-press'), undefined, 'start with the base catalog only');
    const plan = generateWeek(ctx, week, 1, week);
    const pending = plan.sessions[1];
    const legacy = {
      ...plan,
      sessions: [plan.sessions[0], {
        ...pending, exercises: [{ ...pending.exercises[0], exerciseId: 'incline-dumbbell-press' }],
      }],
    };
    const adapted = await adaptForEquipmentChange(legacy, ctx, 0);
    assert.ok(getExerciseById('incline-dumbbell-press'), 'load the lazy exercise before checking its equipment');
    assert.equal(adapted.revision, 2);
    assert.ok(adapted.sessions.every((s) => s.exercises.every((e) => e.exerciseId !== 'incline-dumbbell-press')));
  });

  it('done sessions stay immutable on equipment change', async () => {
    const ctx = buildCoachContextFromInputs({
      history: [],
      experience: 'beginner',
      equipment: 'bodyweight',
      goal: 'goal:general',
      daysPerWeek: 3,
      seedId: 'adapt-eq',
    });
    const plan = generateWeek(ctx, '2026-07-06');
    const doneId = plan.sessions[0].id;
    plan.sessions[0] = { ...plan.sessions[0], status: 'done' };
    const newCtx = { ...ctx, equipment: 'full-gym' as const };
    const adapted = await adaptForEquipmentChange(plan, newCtx, 1);
    const done = adapted.sessions.find((s) => s.id === doneId);
    assert.equal(done?.status, 'done');
  });

  it('rebuilds a saved dumbbells week with incompatible future exercises only once', async () => {
    const week = '2026-01-26';
    const ctx = buildCoachContextFromInputs({
      history: [], equipment: 'dumbbells', daysPerWeek: 2, experience: 'beginner',
      goal: 'goal:strength', seedId: 'local', includeCheckIn: false, homeGymKit: null,
    });
    const plan = generateWeek(ctx, week, 1, week);
    const done = { ...plan.sessions[0], status: 'done' as const };
    const pending = plan.sessions[1];
    const legacy = {
      ...plan,
      sessions: [done, {
        ...pending,
        exercises: [{ ...pending.exercises[0], exerciseId: 'banded-dislocate' }],
      }],
    };
    const adapted = await adaptForEquipmentChange(legacy, ctx, 1);
    assert.equal(adapted.revision, 2);
    assert.equal(adapted.sessions[0], done);
    assert.ok(adapted.sessions.some((s) => s.status !== 'done' && s.exercises.length > 0));
    assert.ok(!adapted.sessions.flatMap((s) => s.exercises).some((e) => e.exerciseId === 'banded-dislocate'));
    assert.equal(await adaptForEquipmentChange(adapted, ctx, 1), adapted);
  });

  it('keeps one compatible catch-up workout when equipment changes on Friday', async () => {
    const week = '2026-01-26';
    const ctx = buildCoachContextFromInputs({
      history: [], equipment: 'dumbbells', daysPerWeek: 2, experience: 'beginner',
      goal: 'goal:strength', seedId: 'local', includeCheckIn: false, homeGymKit: null,
      preferredDays: [],
    });
    const plan = generateWeek(ctx, week, 1, week);
    const done = { ...plan.sessions[0], status: 'done' as const };
    const pending = plan.sessions[1];
    const legacy = {
      ...plan,
      sessions: [done, {
        ...pending, id: `${week}-d4`, dayOffset: 4, status: 'swapped' as const,
        exercises: [{ ...pending.exercises[0], exerciseId: 'banded-dislocate' }],
      }],
    };
    const adapted = await adaptForEquipmentChange(legacy, ctx, 4);
    assert.equal(adapted.sessions[0], done);
    assert.equal(adapted.sessions.length, 2, 'keep exactly one remaining workout');
    assert.ok(adapted.sessions[1].dayOffset >= 4);
    assert.ok(adapted.sessions[1].exercises.length > 0);
    assert.ok(adapted.sessions[1].exercises.every((e) => e.exerciseId !== 'banded-dislocate'));
  });

  it('does not move the second workout back out of the catch-up slots during fatigue regeneration', async () => {
    const week = '2026-01-26';
    const ctx = buildCoachContextFromInputs({
      history: [], equipment: 'dumbbells', daysPerWeek: 5, experience: 'beginner',
      goal: 'goal:strength', seedId: 'local', includeCheckIn: false, homeGymKit: null,
      preferredDays: [],
    });
    ctx.bodyScores = { ...ctx.bodyScores, strain: 70 };
    const plan = generateWeek(ctx, week, 1, week);
    const saved = {
      ...plan,
      sessions: plan.sessions.map((s, i) => ({
        ...(i === 4 ? plan.sessions[3] : s),
        id: s.id,
        dayOffset: [0, 1, 2, 4, 5][i],
        status: i < 3 ? 'missed' as const : 'planned' as const,
      })),
    };
    const fatigue = regenerateFutureSessions(saved, ctx, 4);
    assert.deepEqual(fatigue.sessions.filter((s) => s.status !== 'missed').map((s) => s.dayOffset), [4, 5]);
    const refresh = async (existing: Parameters<typeof adaptPlan>[0]) => adaptForEquipmentChange(
      regenerateFutureSessions(adaptPlan(existing, ctx, '2026-01-30'), ctx, 4), ctx, 4
    );
    assert.equal(fatigue.sessions.find((s) => s.dayOffset === 5)?.kind, 'recovery');
    assert.equal(await refresh(fatigue), fatigue, 'the saved result must not trigger another save');
  });

  it('keeps moved session IDs distinct when repairing incompatible equipment', async () => {
    const week = '2026-01-26';
    const ctx = buildCoachContextFromInputs({
      history: [], equipment: 'dumbbells', daysPerWeek: 2, experience: 'beginner',
      goal: 'goal:strength', seedId: 'local', includeCheckIn: false, homeGymKit: null,
      preferredDays: [],
    });
    const plan = generateWeek(ctx, week, 1, week);
    const [first, second] = plan.sessions;
    const done = { ...first, id: `${week}-d5`, dayOffset: 4, status: 'done' as const };
    const moved = {
      ...second, dayOffset: 6,
      exercises: [{ ...second.exercises[0], exerciseId: 'dumbbell-fly' }],
    };
    const adapted = await adaptForEquipmentChange({ ...plan, sessions: [done, moved] }, ctx, 5);
    assert.equal(adapted.sessions[0], done);
    assert.equal(adapted.sessions[1].id, moved.id);
    assert.equal(adapted.sessions[1].dayOffset, moved.dayOffset);
    assert.equal(new Set(adapted.sessions.map((s) => s.id)).size, 2);
    assert.equal(adapted.sessions[1].exercises[0].exerciseId, 'push-ups');
  });

  it('repairs the exercises without turning a pending recovery session into strength', async () => {
    const week = '2026-01-26';
    const ctx = buildCoachContextFromInputs({
      history: [], equipment: 'dumbbells', daysPerWeek: 2, experience: 'beginner',
      goal: 'goal:mobility', seedId: 'local', includeCheckIn: false, homeGymKit: null,
    });
    const plan = generateWeek(ctx, week, 1, week);
    const [first, recovery] = plan.sessions;
    assert.equal(recovery.kind, 'recovery');
    const legacy = {
      ...plan,
      sessions: [{ ...first, status: 'done' as const }, {
        ...recovery, exercises: [{ ...recovery.exercises[0], exerciseId: 'banded-dislocate' }],
      }],
    };
    const adapted = await adaptForEquipmentChange(legacy, ctx, 1);
    assert.equal(adapted.sessions[1].kind, 'recovery');
    assert.equal(adapted.sessions[1].id, recovery.id);
    assert.equal(adapted.sessions[1].dayOffset, recovery.dayOffset);
    assert.ok(adapted.sessions[1].exercises.length > 0);
    assert.ok(adapted.sessions[1].exercises.every((e) => e.exerciseId !== 'banded-dislocate'));
  });

  it('finds a compatible strength replacement when the original muscle has no eligible match', async () => {
    const week = '2026-01-26';
    const ctx = buildCoachContextFromInputs({
      history: [], equipment: 'dumbbells', daysPerWeek: 2, experience: 'beginner',
      goal: 'goal:strength', seedId: 'local', includeCheckIn: false, homeGymKit: { items: ['dumbbells'] },
    });
    const plan = generateWeek(ctx, week, 1, week);
    const [session] = plan.sessions;
    const saved = { ...plan, sessions: [{
      ...session, exercises: [{ ...session.exercises[0], exerciseId: 'dumbbell-fly' }],
    }] };
    const repaired = await adaptForEquipmentChange(saved, ctx, 0);
    const [replacement] = repaired.sessions[0].exercises;
    assert.ok(replacement, 'the selector has compatible strength alternatives for the session');
    const data = getExerciseById(replacement.exerciseId);
    assert.ok(data && equipmentMatches(data, ctx.equipment, ctx.homeGymKit));
    assert.equal(await adaptForEquipmentChange(repaired, ctx, 0), repaired);
  });

  it('does not spend the same fatigue recovery slot twice after a missed workout', () => {
    const week = '2026-01-26';
    const today = '2026-01-28';
    const ctx = buildCoachContextFromInputs({
      history: [], equipment: 'dumbbells', daysPerWeek: 3, experience: 'beginner',
      goal: 'goal:strength', seedId: 'local', includeCheckIn: false, homeGymKit: null,
    });
    const plan = generateWeek(ctx, week, 1, week);
    ctx.bodyScores = { ...ctx.bodyScores, readiness: 35, strain: 70 };
    const refresh = (existing: typeof plan) => regenerateFutureSessions(adaptPlan(existing, ctx, today), ctx, 2);
    const first = refresh(plan);
    assert.equal(first.sessions.filter((s) => s.kind === 'recovery').length, 1);
    const settled = refresh(first);
    assert.equal(settled.sessions.filter((s) => s.kind === 'recovery').length, 1);
    assert.equal(refresh(settled), settled);
    assert.equal(adaptPlan(settled, ctx, today), settled);
  });

  it('repairs a conditioning session from the conditioning selector pool', async () => {
    const week = '2026-01-26';
    const ctx = buildCoachContextFromInputs({
      history: [], equipment: 'dumbbells', daysPerWeek: 2, experience: 'beginner',
      goal: 'goal:endurance', seedId: 'local', includeCheckIn: false, homeGymKit: null,
    });
    const plan = generateWeek(ctx, week, 1, week);
    const session = plan.sessions.find((s) => s.kind === 'conditioning');
    assert.ok(session);
    const saved = { ...plan, sessions: [{
      ...session, exercises: [{ ...session.exercises[0], exerciseId: 'kettlebell-swing' }],
    }] };
    const repaired = await adaptForEquipmentChange(saved, ctx, 0);
    const [replacement] = repaired.sessions[0].exercises;
    assert.ok(replacement);
    const data = getExerciseById(replacement.exerciseId);
    assert.ok(data && (data.tags?.includes('conditioning') || data.muscleGroups.includes('Cardio') ||
      data.muscleGroups.includes('Full Body')));
  });

  it('regenerateFutureSessions is idempotent when the week is unchanged', () => {
    const history: CompletedWorkoutLog[] = Array.from({ length: 20 }, (_, i) => ({
      id: `w-${i}`,
      clientId: `w-${i}`,
      workoutName: 'Session',
      startedAt: new Date(Date.now() - i * 86400000 - 3600000).toISOString(),
      completedAt: new Date(Date.now() - i * 86400000).toISOString(),
      durationSeconds: 3600,
      exercises: [
        {
          exerciseId: 'squat',
          muscleGroups: ['Legs'],
          sets: [{ reps: 10, weight: 100, kind: 'normal' as const }],
        },
      ],
      totalVolume: 50_000,
      revision: 1,
      updatedAt: new Date().toISOString(),
    }));
    const ctx = buildCoachContextFromInputs({
      history,
      experience: 'intermediate',
      equipment: 'full-gym',
      goal: 'goal:strength',
      daysPerWeek: 4,
      seedId: 'regen-idempotent',
    });
    assert.ok(ctx.bodyScores.strain >= 70, 'fixture must exercise fatigue regen path');
    const plan = generateWeek(ctx, '2026-07-06');
    const todayOffset = 2;
    const once = regenerateFutureSessions(plan, ctx, todayOffset);
    const twice = regenerateFutureSessions(once, ctx, todayOffset);
    assert.equal(
      twice.revision,
      once.revision,
      'fatigue regen must not bump revision when sessions are already regen-shaped'
    );
    assert.deepEqual(twice.sessions, once.sessions);
  });
});
