/**
 * Sync peek of today's Mission Coach session for Today CTA honesty.
 * Same rules as loadCoachTodayOptional — no dynamic import (callers already on client).
 */
import type { CoachSessionLike } from '@/lib/justGoSession';
import { loadPlan } from '@/lib/coach/storage';
import { currentWeekStart, todayDayOffset } from '@/lib/coach/splitPlanner';
import type { CoachPlan } from '@/lib/coach/types';
import { readAccountCoachWeek } from '@/lib/coachSync';
import { readStorageOwner } from '@/lib/storage/athleteLocalState';
import { calendarDaysBetween } from '@/lib/time/localDate';

export function pickCoachToday(plan: CoachPlan, weekStart: string, today?: string): CoachSessionLike | null {
  if (plan.weekStart !== weekStart) return null;
  if (today) {
    const offset = calendarDaysBetween(weekStart, today);
    if (offset < 0 || offset > 6) return null;
  }
  const session = plan.sessions.find((s) => s.dayOffset === todayDayOffset(weekStart, today));
  if (!session || session.status === 'done' || !session.exercises?.length) return null;
  return {
    name: session.name,
    status: session.status,
    focusGroups: session.focusGroups,
    exercises: session.exercises,
  };
}

export function peekCoachToday(now = new Date()): CoachSessionLike | null {
  if (typeof window === 'undefined') return null;
  try {
    const plan = loadPlan();
    if (!plan) return null;
    const owner = readStorageOwner();
    const accountWeek = owner ? readAccountCoachWeek(owner, now) : null;
    if (owner && !accountWeek) return null;
    return pickCoachToday(plan, accountWeek?.weekStart ?? currentWeekStart(), accountWeek?.today);
  } catch {
    return null;
  }
}
