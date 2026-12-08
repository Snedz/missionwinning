import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { peekCoachToday, pickCoachToday } from './peekCoachToday.ts';
import { archivePlan, clearPlan, loadArchivedPlan, loadPlan, resolveCoachWeek, savePlan } from './storage.ts';
import { currentWeekStart, todayDayOffset } from './splitPlanner.ts';
import type { CoachPlan } from './types.ts';
import { bindStorageOwner } from '@/lib/storage/athleteLocalState';
import { STORAGE_KEYS } from '@/lib/storage/keys';
import { writeJson } from '@/lib/storage/safeStorage';

function installStorage(): () => void {
  const map = new Map<string, string>();
  const ls = {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
    key: () => null,
    get length() {
      return map.size;
    },
  };
  const g = globalThis as unknown as {
    window?: unknown;
    localStorage?: typeof ls;
  };
  const prevWin = g.window;
  const prevLs = g.localStorage;
  g.window = { localStorage: ls, dispatchEvent: () => true };
  g.localStorage = ls;
  return () => {
    if (prevWin === undefined) delete g.window;
    else g.window = prevWin;
    if (prevLs === undefined) delete g.localStorage;
    else g.localStorage = prevLs;
  };
}

function planWithToday(status: 'planned' | 'done'): CoachPlan {
  const weekStart = currentWeekStart();
  const dayOffset = todayDayOffset(weekStart);
  return {
    revision: 1,
    weekStart,
    daysPerWeek: 3,
    generatedAt: new Date().toISOString(),
    contextHash: 'test',
    equipmentProfile: 'full-gym',
    sessions: [
      {
        id: 's-today',
        dayOffset,
        kind: 'strength',
        name: 'Peek Upper',
        focusGroups: ['Chest'],
        exercises: [
          {
            exerciseId: 'bench-press',
            sets: 3,
            reps: 8,
            weight: 60,
            whyKey: 'coachWhySteadyWeek',
          },
        ],
        estMinutes: 45,
        status,
      },
    ],
  };
}

describe('cached Coach week', () => {
  it('reads the saved account calendar on Today without opening Coach after a reload', () => {
    const restore = installStorage();
    try {
      bindStorageOwner('athlete');
      writeJson(STORAGE_KEYS.coachAccountWeek, {
        userId: 'athlete',
        week: { timezone: 'Pacific/Kiritimati', weekStart: '2026-07-06' },
      });
      const plan = planWithToday('planned');
      plan.weekStart = '2026-07-06';
      plan.sessions[0]!.dayOffset = 0;
      savePlan(plan);
      assert.equal(peekCoachToday(new Date('2026-07-05T12:05:00Z'))?.name, 'Peek Upper');
      assert.equal(peekCoachToday(new Date('2026-07-12T12:05:00Z')), null);
      bindStorageOwner('other-athlete');
      assert.equal(peekCoachToday(new Date('2026-07-05T12:05:00Z')), null);
    } finally {
      restore();
    }
  });
  it('keeps an existing archive when local completion reconciliation ties its revision', () => {
    const restore = installStorage();
    try {
      const cloud = { ...planWithToday('done'), revision: 2 };
      cloud.sessions[0]!.completedWorkoutId = 'cloud-workout';
      const local = { ...planWithToday('done'), revision: 2 };
      local.sessions[0]!.completedWorkoutId = 'local-workout';
      archivePlan(cloud);
      archivePlan(local);
      assert.deepEqual(loadArchivedPlan(cloud.weekStart), cloud);
      archivePlan({ ...cloud, revision: 3 });
      assert.equal(loadArchivedPlan(cloud.weekStart)?.revision, 3);
    } finally {
      restore();
    }
  });
  it('selects account Monday rather than the preceding device Sunday when traveling', () => {
    const plan = planWithToday('planned');
    plan.weekStart = '2026-07-06';
    plan.sessions[0]!.dayOffset = 0;
    assert.equal(pickCoachToday(plan, '2026-06-29', '2026-07-05'), null);
    assert.equal(pickCoachToday(plan, '2026-07-06', '2026-07-06')?.name, 'Peek Upper');
  });
  it('waits for account authority offline and keeps the cached week', () => {
    const restore = installStorage();
    try {
      const old = { ...planWithToday('done'), weekStart: '2026-07-06' };
      savePlan(old);
      assert.equal(resolveCoachWeek('athlete', undefined, '2026-07-13'), undefined);
      assert.deepEqual(loadPlan(), old);
      assert.equal(resolveCoachWeek('athlete', '2026-07-06', '2026-07-13'), '2026-07-06');
      assert.equal(resolveCoachWeek(null, undefined, '2026-07-13'), '2026-07-13');
    } finally {
      restore();
    }
  });

  it('archives the completed week and all its prescriptions when saving the new week', () => {
    const restore = installStorage();
    try {
      const old = { ...planWithToday('done'), weekStart: '2026-07-06' };
      const next = { ...planWithToday('planned'), weekStart: '2026-07-13' };
      savePlan(old);
      savePlan(next);
      assert.deepEqual(loadPlan(), next);
      assert.deepEqual(loadArchivedPlan(old.weekStart), old);
    } finally {
      restore();
    }
  });
});

describe('peekCoachToday', () => {
  let uninstall: () => void;

  beforeEach(() => {
    uninstall = installStorage();
    clearPlan();
  });

  afterEach(() => {
    clearPlan();
    uninstall();
  });

  it('returns null with no plan', () => {
    assert.equal(peekCoachToday(), null);
  });

  it('returns today’s planned session with exercises', () => {
    savePlan(planWithToday('planned'));
    const session = peekCoachToday();
    assert.ok(session);
    assert.equal(session!.name, 'Peek Upper');
    assert.equal(session!.status, 'planned');
    assert.equal(session!.exercises.length, 1);
    assert.equal(session!.exercises[0].exerciseId, 'bench-press');
  });

  it('skips done sessions', () => {
    savePlan(planWithToday('done'));
    assert.equal(peekCoachToday(), null);
  });
});
