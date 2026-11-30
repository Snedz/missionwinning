'use client';
/**
 * Mission Coach weekly plan state — generate, adapt, persist.
 * Consumers: CoachPage | See: src/lib/coach/INDEX.md
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useWorkoutStore } from '@/store/workoutStore';
import { usePremium } from '@/hooks/usePremium';
import { loadSupabase } from '@/lib/supabaseLazy';
import { track } from '@/lib/analytics';
import { readLocalCoachContext } from '@/lib/coach/contextBuilder';
import {
  historyForWeek,
  loadStartHistoryFrom,
  START_HISTORY_FROM_CHANGED,
} from '@/lib/workout/startHistoryFrom';
import { generateWeek } from '@/lib/coach/planEngine';
import { adaptPlan, adaptForEquipmentChange, reconcileArchivedCompletions, regenerateFutureSessions } from '@/lib/coach/adapt';
import { currentWeekStart, todayDayOffset } from '@/lib/coach/splitPlanner';
import { calendarDaysBetween, localDateKey } from '@/lib/time/localDate';
import {
  loadPlan,
  loadArchivedPlan,
  loadArchivedPlans,
  archivePlan,
  resolveCoachWeek,
  savePlan,
  isTasterUsed,
  markTasterUsed,
  getOrCreateDeviceId,
} from '@/lib/coach/storage';
import type { CoachPlan } from '@/lib/coach/types';
import { adjustTodaySession, type SessionConstraint } from '@/lib/coach/adjust';
import { applyPlateauSwapInPlan, undoLastPlateauSwapInPlan } from '@/lib/coach/plateauSwap';
import { swapExerciseInPlan } from '@/lib/workout/garageSwap';
import { COACH_ACCOUNT_WEEK_CHANGED, readAccountCoachWeek, requestAccountCoachWeek, scheduleCoachPush } from '@/lib/coachSync';
import { readStorageOwner } from '@/lib/storage/athleteLocalState';
import { hasParqScreen } from '@/lib/journey/parqIntake';

export function useCoachPlan(openCoach = false) {
  const history = useWorkoutStore((s) => s.workoutHistory);
  const { premium, loading: premiumLoading } = usePremium();
  const [plan, setPlan] = useState<CoachPlan | null>(() =>
    typeof window !== 'undefined' ? loadPlan() : null
  );
  const [loading, setLoading] = useState(() =>
    typeof window !== 'undefined' ? !loadPlan() : true
  );
  const [userId, setUserId] = useState<string | null | undefined>(
    () => process.env.NEXT_PUBLIC_SUPABASE_URL ? undefined : null
  );
  const [, setAccountWeek] = useState<ReturnType<typeof readAccountCoachWeek>>(null);
  const accountWeek = userId ? readAccountCoachWeek(userId) : null;
  const [needsParq, setNeedsParq] = useState(
    () => typeof window !== 'undefined' && !hasParqScreen()
  );
  const [startFrom, setStartFrom] = useState<string | null>(() =>
    typeof window !== 'undefined' ? loadStartHistoryFrom() : null
  );

  const today = accountWeek?.today ?? localDateKey();
  const accountOffset = accountWeek ? calendarDaysBetween(accountWeek.weekStart, accountWeek.today) : -1;
  const resolvedWeek = resolveCoachWeek(
    userId,
    accountOffset >= 0 && accountOffset < 7 ? accountWeek?.weekStart : undefined,
    currentWeekStart(),
  );
  const weekStart = resolvedWeek ?? plan?.weekStart ?? currentWeekStart();
  const todayOffset = todayDayOffset(weekStart, today);
  const tasterUsed = isTasterUsed();

  const ctx = useMemo(() => {
    const base = readLocalCoachContext(historyForWeek(history, startFrom));
    return { ...base, seedId: userId ?? base.seedId ?? getOrCreateDeviceId() };
  }, [history, userId, startFrom]);

  // Horizon W: never lock the whole Coach week behind Bundle. Free weekly plan + adapt;
  // same-week on-demand regen stays premium (see generate()).
  const locked = false;

  const refresh = useCallback(async (isCurrent: () => boolean) => {
    let existing = loadPlan();
    if (!resolvedWeek) {
      setPlan(existing);
      return;
    }

    if (accountWeek?.timezone) {
      const archived = loadArchivedPlans();
      if (existing && existing.weekStart !== weekStart) archived.push(existing);
      for (const prior of archived) {
        if (prior.weekStart >= weekStart) continue;
        const reconciled = reconcileArchivedCompletions(prior, ctx.history, accountWeek.timezone);
        if (reconciled !== prior) archivePlan(reconciled);
      }
    }

    if (!existing) {
      existing = loadArchivedPlan(weekStart) ?? generateWeek(ctx, weekStart, 1, today);
      if (!tasterUsed) markTasterUsed();
      savePlan(existing);
      scheduleCoachPush();
      track('coach_week_generated', { weekStart, premium: !!premium, auto: true });
      if (premium) track('coach_premium_active', { weekStart });
      setPlan(existing);
      return;
    }

    if (existing.weekStart !== weekStart) {
      const next = loadArchivedPlan(weekStart) ?? generateWeek(ctx, weekStart, existing.revision + 1, today);
      if (!tasterUsed) markTasterUsed();
      savePlan(next);
      scheduleCoachPush();
      track('coach_week_generated', { weekStart, premium: !!premium, rollover: true });
      setPlan(next);
      return;
    }

    /*
     * `.207` — a real today, not the start of the week.
     *
     * This passed `weekStart`, so `adaptPlan`'s `todayDayOffset(weekStart, today)`
     * was always 0 and the coach believed every day was Monday. Two live
     * consequences: `dayOffset < todayOffset` never matched, so **missed
     * sessions were never marked missed** and the "life happened, days
     * re-spread" adaptation could not fire from the automatic path at all; and
     * the low-readiness recovery swap targets `dayOffset === todayOffset`, so on
     * a Thursday with readiness 30 it swapped **Monday's** session and left
     * Thursday's heavy squat day standing.
     *
     * `todayOffset` above was already derived from the real clock and used three
     * lines down — the date was in scope the whole time.
     */
    const adapted = adaptPlan(existing, ctx, today, accountWeek?.timezone);
    const fatigued = premium && ctx.bodyScores.strain >= 70 && todayOffset < 6
      ? regenerateFutureSessions(adapted, ctx, todayOffset)
      : adapted;

    const next = await adaptForEquipmentChange(fatigued, ctx, todayOffset);
    if (!isCurrent()) return;

    if (fatigued !== adapted) {
      track('coach_plan_regenerated_fatigue', { strain: ctx.bodyScores.strain });
    }
    if (next.revision !== existing.revision) {
      track('coach_plan_adapted', { revision: next.revision });
      savePlan(next);
      scheduleCoachPush();
    }
    setPlan(next);
  }, [ctx, weekStart, premium, tasterUsed, todayOffset, resolvedWeek, today, accountWeek?.timezone]);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    void loadSupabase().then(({ supabase }) => {
      if (cancelled) return;
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        const id = session?.user.id ?? (event === 'SIGNED_OUT' ? null : readStorageOwner());
        setUserId(id);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    const sync = () => setAccountWeek(readAccountCoachWeek(userId));
    const reconcile = () => {
      if (openCoach && navigator.onLine && document.visibilityState === 'visible') {
        requestAccountCoachWeek(userId);
      }
    };
    sync();
    reconcile();
    window.addEventListener(COACH_ACCOUNT_WEEK_CHANGED, sync);
    window.addEventListener('online', reconcile);
    document.addEventListener('visibilitychange', reconcile);
    return () => {
      window.removeEventListener(COACH_ACCOUNT_WEEK_CHANGED, sync);
      window.removeEventListener('online', reconcile);
      document.removeEventListener('visibilitychange', reconcile);
    };
  }, [userId, openCoach]);

  useEffect(() => {
    const sync = () => setStartFrom(loadStartHistoryFrom());
    window.addEventListener(START_HISTORY_FROM_CHANGED, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(START_HISTORY_FROM_CHANGED, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    let generation = 0;
    setLoading(true);

    const onChange = () => {
      const current = ++generation;
      const isCurrent = () => current === generation;
      void refresh(isCurrent)
        .catch(() => {
          if (isCurrent()) setPlan(loadPlan());
        })
        .finally(() => {
          if (isCurrent()) setLoading(false);
        });
    };
    window.addEventListener('mw-coach-plan-changed', onChange);
    window.addEventListener('storage', onChange);
    onChange();
    return () => {
      generation++;
      window.removeEventListener('mw-coach-plan-changed', onChange);
      window.removeEventListener('storage', onChange);
    };
  }, [refresh]);

  const generate = useCallback(() => {
    if (!resolvedWeek) return null;
    if (!hasParqScreen()) {
      setNeedsParq(true);
      return null;
    }
    setNeedsParq(false);
    // Free: first plan for this week anytime. Same-week regen = Bundle.
    if (!premium && plan?.weekStart === weekStart) {
      track('coach_taster_locked');
      return null;
    }
    const next = generateWeek(ctx, weekStart, (plan?.revision ?? 0) + 1, today);
    if (!tasterUsed) markTasterUsed();
    savePlan(next);
    scheduleCoachPush();
    setPlan(next);
    track('coach_week_generated', { weekStart, premium: !!premium, manual: true });
    return next;
  }, [ctx, weekStart, plan, premium, tasterUsed, resolvedWeek, today]);

  const todaySession =
    plan?.weekStart === weekStart
      ? (plan.sessions.find((s) => s.dayOffset === todayOffset) ?? null)
      : null;

  /** Free offline adjust — no premium/taster gate. */
  const adjustToday = useCallback(
    (constraint: SessionConstraint): CoachPlan | null => {
      if (!plan || plan.weekStart !== weekStart) return null;
      const next = adjustTodaySession(plan, ctx, todayOffset, constraint);
      if (!next) return null;
      savePlan(next);
      scheduleCoachPush();
      setPlan(next);
      const props: Record<string, string | number | boolean> = { type: constraint.type };
      if (constraint.type === 'time') props.minutes = constraint.minutes;
      if (constraint.type === 'equipment') props.equipment = constraint.equipment;
      if (constraint.type === 'avoid') props.group = constraint.group;
      if (constraint.type === 'readiness') props.why = 'readiness_volume_trim';
      track('coach_session_adjusted', props);
      return next;
    },
    [plan, weekStart, ctx, todayOffset]
  );

  /** Free offline garage swap on one plan line — does not regenerate the week. */
  const swapSessionExercise = useCallback(
    (sessionId: string, fromExerciseId: string, toExerciseId: string): CoachPlan | null => {
      if (!plan || plan.weekStart !== weekStart) return null;
      const next = swapExerciseInPlan(plan, sessionId, fromExerciseId, toExerciseId);
      if (!next) return null;
      savePlan(next);
      scheduleCoachPush();
      setPlan(next);
      track('coach_exercise_swapped', { sessionId, from: fromExerciseId, to: toExerciseId });
      return next;
    },
    [plan, weekStart]
  );

  /** 1-tap plateau swap across all open sessions — does not touch workout history. */
  const applyPlateauSwap = useCallback(
    (fromExerciseId: string, toExerciseId: string): CoachPlan | null => {
      if (!plan || plan.weekStart !== weekStart) return null;
      const next = applyPlateauSwapInPlan(plan, ctx, fromExerciseId, toExerciseId);
      if (!next) return null;
      savePlan(next);
      scheduleCoachPush();
      setPlan(next);
      return next;
    },
    [plan, weekStart, ctx]
  );

  const undoPlateauSwap = useCallback((): CoachPlan | null => {
    if (!plan || plan.weekStart !== weekStart) return null;
    const next = undoLastPlateauSwapInPlan(plan, ctx);
    if (!next) return null;
    savePlan(next);
    scheduleCoachPush();
    setPlan(next);
    return next;
  }, [plan, weekStart, ctx]);

  return {
    plan: plan?.weekStart === weekStart ? plan : locked ? plan : null,
    loading: plan ? false : loading || premiumLoading,
    premium,
    tasterUsed,
    locked,
    todaySession,
    todayOffset,
    weekStart,
    ctx,
    generate,
    needsParq,
    refreshParq: () => setNeedsParq(!hasParqScreen()),
    refresh,
    adjustToday,
    swapSessionExercise,
    applyPlateauSwap,
    undoPlateauSwap,
  };
}
