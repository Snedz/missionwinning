import { loadSupabase } from '@/lib/supabaseLazy';
import { archivePlan, loadPlan, isTasterUsed, savePlan } from '@/lib/coach/storage';
import type { CoachPlan } from '@/lib/coach/types';
import { enqueue, registerHandler } from '@/lib/sync/outbox';
import { isLocalDateKey, zonedDateKey } from '@/lib/time/localDate';
import { readStorageOwner } from '@/lib/storage/athleteLocalState';
import { STORAGE_KEYS } from '@/lib/storage/keys';
import { readJson, writeJson } from '@/lib/storage/safeStorage';

interface AccountCoachWeek {
  timezone: string;
  today: string;
  weekStart: string;
}

export const COACH_ACCOUNT_WEEK_CHANGED = 'mw-coach-account-week-changed';
export function readAccountCoachWeek(userId: string, now = new Date()): AccountCoachWeek | null {
  const cached = readJson<{ userId: string; week: Omit<AccountCoachWeek, 'today'> } | null>(STORAGE_KEYS.coachAccountWeek, null);
  if (cached?.userId !== userId || typeof cached.week?.timezone !== 'string' ||
      !isLocalDateKey(cached.week.weekStart)) return null;
  try {
    return { ...cached.week, today: zonedDateKey(now, cached.week.timezone) };
  } catch {
    return null;
  }
}

export function requestAccountCoachWeek(userId: string): void {
  enqueue('coach.account-week', userId, {
    userId,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
}

async function resolveAccountCoachWeek(payload: unknown): Promise<boolean> {
  const request = payload as { userId?: string; timezone?: string } | null;
  if (!request?.userId || typeof request.timezone !== 'string') return true;
  const { supabase, getUser } = await loadSupabase();
  const user = await getUser();
  if (user?.id !== request.userId) return !!user;
  const owner = readStorageOwner();
  if (owner && owner !== user.id) return false;
  const { data, error } = await supabase.rpc('coach_account_week', { device_timezone: request.timezone });
  if (error) return false;
  const row = data?.[0];
  if (!row || typeof row.timezone !== 'string' ||
      !isLocalDateKey(row.today) || !isLocalDateKey(row.week_start)) return true;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: row.timezone });
  } catch {
    return true;
  }
  const local = loadPlan();
  if (local?.weekStart !== row.week_start) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles').select('coach_plan').eq('id', user.id).maybeSingle();
    if (profileError) return false;
    const cloudPlan = profile?.coach_plan as CoachPlan | null | undefined;
    if (cloudPlan && cloudPlan.weekStart === row.week_start && readStorageOwner() === user.id) {
      const latest = loadPlan();
      const merged = mergeCoachPlans(latest, cloudPlan);
      if (merged && merged !== latest) savePlan(merged);
    } else if (cloudPlan && readStorageOwner() === user.id) {
      archivePlan(cloudPlan);
    }
  }
  const liveOwner = readStorageOwner();
  if (liveOwner && liveOwner !== user.id) return false;
  writeJson(STORAGE_KEYS.coachAccountWeek, {
    userId: user.id,
    week: { timezone: row.timezone, weekStart: row.week_start },
  });
  window.dispatchEvent(new Event(COACH_ACCOUNT_WEEK_CHANGED));
  return true;
}

export async function pushCoachToCloud(): Promise<boolean> {
  const { supabase, getUser } = await loadSupabase();
  const user = await getUser();
  // Signed out or no cloud configured is not a failure — the plan lives locally and
  // is re-queued on sign-in. Returning false here would spin the outbox backoff.
  if (!user || !process.env.NEXT_PUBLIC_SUPABASE_URL) return true;

  const plan = loadPlan();
  const tasterUsed = isTasterUsed();

  const { error } = await supabase.from('profiles').upsert(
    {
      id: user.id,
      coach_plan: plan,
      coach_taster_used: tasterUsed,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    console.error('pushCoachToCloud error', error);
    return false;
  }
  return true;
}

/**
 * Queue the coach plan for the cloud. Latest-state: one dedupe key for the whole
 * kind, so ten edits in a minute collapse to one push. `delayMs` is accepted for
 * call-site compatibility and ignored — the outbox owns timing now.
 */
export function scheduleCoachPush(_delayMs = 1500): void {
  if (typeof window === 'undefined') return;
  // Empty payload: the handler re-reads storage at flush time, so a queued op can
  // never carry a stale plan.
  enqueue('coach.plan', 'plan', null);
}

let registered = false;

/** Idempotent. Called from useOutboxDrain. */
export function registerCoachSyncHandler(): void {
  if (registered) return;
  registered = true;
  registerHandler('coach.plan', () => pushCoachToCloud());
  registerHandler('coach.account-week', resolveAccountCoachWeek);
}

export function mergeCoachPlans(a: CoachPlan | null, b: CoachPlan | null): CoachPlan | null {
  if (!a) return b;
  if (!b) return a;
  if (a.weekStart !== b.weekStart) return a.weekStart > b.weekStart ? a : b;
  return a.revision >= b.revision ? a : b;
}
