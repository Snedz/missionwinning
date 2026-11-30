import { test, expect } from '@playwright/test';
import { gateRequired, unlockGate } from './helpers/gate';
import { seedLegacyOnboarding } from './helpers/journey';
import { startEmptyActiveWorkout } from './helpers/active';
import { todayDesk } from './helpers/houseChrome';

/**
 * The desktop app is handoff 2; the mobile app is handoff 3. They are two
 * designs, not one responsive design, and `useIsCompact()` (768px) is the line.
 *
 * This spec runs ONLY in the `desktop-chrome` project (1440×900) — see
 * playwright.config.ts. Everything else in tests/e2e runs at 390 and asserts
 * the mobile side, which is exactly why desktop went unguarded: `.159`–`.161`
 * each shipped desktop structure under a green suite that never rendered a
 * desktop viewport.
 *
 * These assert *structure*, not pixels — the handoff's screenshots are
 * examples, and each design is responsive within its own band.
 */
/**
 * Desktop adds an exercise inline at the foot of the list — the handoff's
 * `Add exercise — search 300+ movements` input. There is no sheet and no
 * top-of-screen trigger at md+, so this is deliberately NOT the flow
 * `logger-depth` drives at 390.
 */
async function addPushUpsInline(page: import('@playwright/test').Page) {
  const search = page.getByPlaceholder(/add exercise — search/i);
  await expect(search).toBeVisible({ timeout: 10_000 });
  await search.fill('push-ups');
  await page.getByRole('option', { name: /push-ups/i }).first().click();
  await page.getByRole('button', { name: /add selected exercise/i }).click();
}

test.describe('Desktop surface @gate', () => {
  test.beforeEach(async ({ page, context, baseURL }) => {
    if (!baseURL) throw new Error('baseURL required');
    const ok = await unlockGate(page, context, baseURL);
    if (gateRequired() && !ok) {
      test.skip(true, 'SMOKE_ACCESS_SECRET required to unlock private gate');
    }
    await seedLegacyOnboarding(page);
  });

  test('shell is the rail, not the tab bar', async ({ page }) => {
    await page.goto('/log');

    if (process.env.DESKTOP_SHELL_PREVIEW === 'true') {
      const rail = page.locator('.desktop-preview-rail');
      await expect(rail).toBeVisible();
      await expect(rail.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('nav.house-rail')).toBeHidden();
      await expect(page.locator('.desktop-preview-today-links a[href="/coach"]')).toBeVisible();

      await rail.getByRole('link', { name: 'Train' }).click();
      await expect(rail.getByRole('link', { name: 'Train' })).toHaveAttribute('aria-current', 'page');
      await expect(page.getByTestId('set-log-table').first()).toBeVisible();

      await rail.locator('a[href="/coach"]').click();
      await expect(rail.locator('a[href="/coach"]')).toHaveAttribute('aria-current', 'page', { timeout: 20_000 });
      await expect(page.locator('.house-session-grid.is-sheet > .house-session').nth(1)).toBeVisible();
      await page.setViewportSize({ width: 1023, height: 900 });
      await expect(rail).toBeHidden();
      await expect(page.locator('.house-session-grid.is-sheet > .house-session')).toHaveCount(1);
      return;
    }

    // House leftover desktop: side icon rail. Floor hides ≥723. More stays on
    // the rail (not a compact Search tab). The old AppLayout `aside` is gone.
    await expect(page.locator('nav.house-rail')).toBeVisible();
    await expect(page.locator('.desktop-preview-rail')).toHaveCount(0);
    await expect(page.locator('nav.house-floor')).toBeHidden();
    await expect(page.locator('nav.house-rail [data-house-rail-open="more"]')).toBeVisible();

    const brandButton = page.getByRole('button', { name: /mission winning/i });
    await expect(brandButton).toHaveCount(0);
  });

  test('add exercise is inline, not a sheet', async ({ page }) => {
    await startEmptyActiveWorkout(page);

    // The compact trigger that opens `AddExerciseSheet` is `md:hidden` — on
    // desktop the picker is already in the page, so a modal would be a second
    // entry point to the same action.
    await expect(page.getByRole('button', { name: /^add exercise$/i })).toBeHidden();
    await expect(page.getByPlaceholder(/add exercise — search/i)).toBeVisible();
  });

  test('desktop Today distinguishes a finished plan from an unplanned week', async ({ page }) => {
    test.skip(process.env.DESKTOP_SHELL_PREVIEW !== 'true', 'Desktop shell preview is off');
    await page.clock.setFixedTime(new Date('2026-11-25T12:00:00'));
    await page.addInitScript(() => {
      localStorage.setItem('mw_coach_plan', JSON.stringify({
        weekStart: '2026-11-23',
        revision: 1,
        sessions: [{ id: 'last-session', name: 'Final workout', dayOffset: 2, status: 'done', exercises: [] }],
      }));
    });
    await page.goto('/log');
    const links = page.locator('.desktop-preview-today-links');
    await expect(links.getByText('No sessions left this week')).toBeVisible();
    await expect(links.getByText('No plan this week')).toHaveCount(0);
  });

  test('desktop Today shows the most recently completed workout after a backfill', async ({ page }) => {
    test.skip(process.env.DESKTOP_SHELL_PREVIEW !== 'true', 'Desktop shell preview is off');
    await page.clock.setFixedTime(new Date('2026-11-25T12:00:00'));
    await page.addInitScript(() => {
      const log = (id: string, workoutName: string, completedAt: string) => ({
        id, workoutName, completedAt, startedAt: completedAt, durationSeconds: 60, totalVolume: 0,
        exercises: [{ exerciseId: 'push-ups', sets: [{ reps: 4, weight: 0 }] }],
      });
      localStorage.setItem('workout-tracker-storage', JSON.stringify({
        state: {
          workoutHistory: [
            log('backfill', 'Backfilled workout', '2026-11-21T10:00:00'),
            { ...log('deleted', 'Deleted workout', '2026-11-25T10:00:00'), deletedAt: '2026-11-25T11:00:00' },
            log('latest', 'Latest workout', '2026-11-24T10:00:00'),
          ],
        },
        version: 1,
      }));
    });
    await page.goto('/log');
    const links = page.locator('.desktop-preview-today-links');
    await expect(links.getByText('Latest workout')).toBeVisible();
    await expect(links.getByText('Backfilled workout')).toHaveCount(0);
    await expect(links.getByText('Deleted workout')).toHaveCount(0);
  });

  test('desktop Coach swaps and restores plateaued lifts across the expanded grid', async ({ page }) => {
    test.skip(process.env.DESKTOP_SHELL_PREVIEW !== 'true', 'Desktop shell preview is off');
    await page.clock.setFixedTime(new Date('2026-11-25T12:00:00'));
    await page.evaluate(() => {
      const session = (id: string, name: string, dayOffset: number, status: 'planned' | 'done') => ({
        id, name, dayOffset, status, kind: 'strength', estMinutes: 45, focusGroups: ['Chest'],
        exercises: [{ exerciseId: 'bench-press', sets: 3, reps: 8, weight: 50, whyKey: 'coachWhyPlateauDeload' }],
      });
      localStorage.setItem('mw_equipment', 'full-gym');
      localStorage.setItem('mw_mind_checkins', JSON.stringify([
        { date: '2026-11-25', sleep: 3, mood: 3, stress: 3, energy: 3 },
      ]));
      localStorage.setItem('workout-tracker-storage', JSON.stringify({
        state: {
          workoutHistory: [{
            id: 'prior-workout', workoutName: 'Prior workout', durationSeconds: 60, totalVolume: 0,
            startedAt: '2026-11-21T10:00:00', completedAt: '2026-11-21T10:01:00',
            exercises: [{ exerciseId: 'push-ups', sets: [{ reps: 8, weight: 0 }] }],
          }],
        },
        version: 1,
      }));
      localStorage.setItem('mw_coach_plan', JSON.stringify({
        weekStart: '2026-11-23', revision: 1, daysPerWeek: 3, equipmentProfile: 'full-gym',
        generatedAt: '2026-11-23T12:00:00', contextHash: 'desktop-plateau',
        sessions: [
          session('finished', 'Finished session', 0, 'done'),
          session('current', 'Current session', 2, 'planned'),
          session('upcoming', 'Upcoming session', 4, 'planned'),
        ],
      }));
    });
    await page.goto('/coach');
    const rows = page.locator('.house-session-grid.is-sheet > .house-session');
    const finished = rows.filter({ hasText: 'Finished session' });
    const current = rows.filter({ hasText: 'Current session' });
    const upcoming = rows.filter({ hasText: 'Upcoming session' });
    const lift = 'Bench Press';
    await expect(rows).toHaveCount(3);
    const swap = current.getByTestId('plateau-swap-cta').getByRole('button', { name: /^Swap Bench Press/i });
    await expect(swap).toBeVisible();
    const [, replacement = ''] = (await swap.innerText()).split('→').map((part) => part.trim());
    expect(replacement).toBeTruthy();
    await swap.click();
    for (const row of [current, upcoming]) {
      await expect(row.locator('.house-session-lifts')).toContainText(replacement);
    }
    await expect(finished.locator('.house-session-lifts')).toContainText(lift);
    await upcoming.getByTestId('plateau-swap-undo').click();
    for (const row of [current, upcoming]) {
      await expect(row.locator('.house-session-lifts')).toContainText(lift);
      await expect(row.getByTestId('plateau-swap-undo')).toHaveCount(0);
    }
    await page.setViewportSize({ width: 1023, height: 900 });
    await expect(rows).toHaveCount(1);
  });

  test('Today fills the column instead of a phone measure', async ({ page }) => {
    await page.goto('/log');
    const shell = todayDesk(page);
    await expect(shell).toBeVisible();

    // `max-w-lg` is 512px. Desktop takes AppLayout's container, which is well
    // past that at 1440 — the exact value is a breakpoint decision, so this
    // asserts "not the phone measure" rather than a magic number.
    const width = await shell.evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(600);
  });

  test('logger enters the set in the row, not a docked console', async ({ page }) => {
    await startEmptyActiveWorkout(page);

    await addPushUpsInline(page);

    // The handoff's table: Set · Prev · kg · Reps · (action).
    const table = page.locator('table').first();
    await expect(table).toBeVisible({ timeout: 10_000 });
    await expect(table.locator('thead th')).toContainText([/set/i, /prev/i]);

    // Entry is inline on the active row — two inputs, one Log set.
    await expect(table.locator('tbody input')).toHaveCount(2);
    await expect(page.getByRole('button', { name: /^log set$/i })).toHaveCount(1);

    // Honest empty: Prev is the dash, not an invented load.
    await expect(page.getByTestId('set-table-prev').first()).toHaveAttribute(
      'data-prev-anchor',
      'empty'
    );
    await expect(page.getByTestId('set-table-adjacency').first()).toBeVisible();
    await expect(page.getByTestId('set-table-target')).toHaveCount(0);
    await expect(page.getByTestId('set-table-target-empty').first()).toBeVisible();

    // And the dock is empty: a docked console here would be a second place to
    // type the same number.
    const dockChildren = await page.evaluate(
      () => document.getElementById('screen-dock')?.children.length ?? -1
    );
    expect(dockChildren).toBe(0);
  });

  test('set kind stays reachable without the console', async ({ page }) => {
    // Regression guard. The warm-up/failure/drop chips lived inside
    // `LogConsole`; making the console compact-only silently removed every way
    // to mark a set kind on desktop, and no suite noticed because no suite ran
    // at desktop width.
    await startEmptyActiveWorkout(page);

    await addPushUpsInline(page);

    // Just Go first paint already has a set table — several Warmup chips.
    // Kind lives on the row (`set-table-tag-warmup`), not in a docked console.
    const warmup = page.getByTestId('set-table-tag-warmup').first();
    await expect(warmup).toBeVisible({ timeout: 10_000 });

    /*
     * ...and specifically NOT from the docked console. A falsification probe
     * (forcing `useIsCompact` true) showed the bare visibility check above
     * passing for the wrong reason: the console renders its own kind chips, so
     * the assertion was satisfied by the mobile surface leaking in. Anchoring
     * it outside `#screen-dock` is what makes this a desktop guard.
     */
    const insideDock = await warmup.evaluate(
      (el) => !!el.closest('#screen-dock')
    );
    expect(insideDock).toBe(false);
  });
});
