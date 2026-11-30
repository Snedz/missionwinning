import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  coerceVictoryNextActionForPublicLogger,
  filterVictorySecondaryLinksForPublicLogger,
  isVictoryHrefPublicWhileGated,
  shouldCoerceVictoryNavForPublicLogger,
} from './victoryUngatedNav';

const root = path.join(import.meta.dirname, '..', '..', '..');
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');

describe('victoryUngatedNav', () => {
  it('keeps gate-public logger hrefs', () => {
    assert.equal(isVictoryHrefPublicWhileGated('/active'), true);
    assert.equal(isVictoryHrefPublicWhileGated('/log'), true);
    assert.equal(isVictoryHrefPublicWhileGated('/coach'), false);
    assert.equal(isVictoryHrefPublicWhileGated('/nutrition'), false);
  });

  it('remaps coach Next to Today for the public logger', () => {
    const coerced = coerceVictoryNextActionForPublicLogger({
      href: '/coach',
      labelKey: 'victoryNextCoachLabel',
      defaultLabel: 'See Mission Coach',
      reasonKey: 'victoryNextCoachReason',
      defaultReason: 'Coach adapts your week from this log.',
    });
    assert.equal(coerced.href, '/log');
    assert.equal(coerced.labelKey, 'victoryNextTodayPublic');
  });

  it('drops fuel / mind seams when those routes are gated', () => {
    const filtered = filterVictorySecondaryLinksForPublicLogger([
      {
        href: '/nutrition',
        labelKey: 'victorySecondaryFuel',
        defaultLabel: 'Log protein',
        kind: 'fuel',
      },
    ]);
    assert.equal(filtered.length, 0);
  });

  it('coerces when the client private gate flag is on', () => {
    assert.equal(
      shouldCoerceVictoryNavForPublicLogger({
        clientPrivateGateEnabled: true,
        coachApiReachable: true,
      }),
      true
    );
  });

  it('coerces when coach API is unreachable (403 / no gate cookie)', () => {
    assert.equal(
      shouldCoerceVictoryNavForPublicLogger({
        clientPrivateGateEnabled: false,
        coachApiReachable: false,
      }),
      true
    );
    const coerced = coerceVictoryNextActionForPublicLogger({
      href: '/coach',
      labelKey: 'victoryNextCoachLabel',
      defaultLabel: 'See Mission Coach',
      reasonKey: 'victoryNextCoachReason',
      defaultReason: 'Coach adapts your week from this log.',
    });
    assert.equal(coerced.href, '/log');
  });

  it('keeps coach Next when the gate is off and coach API is reachable', () => {
    assert.equal(
      shouldCoerceVictoryNavForPublicLogger({
        clientPrivateGateEnabled: false,
        coachApiReachable: true,
      }),
      false
    );
  });
});

describe('Session locked modal polish', () => {
  it('Victory sheet uses dark overlay, blocks autofocus, and volume label', () => {
    const sheet = read('src/components/workout/WorkoutVictorySheet.tsx');
    assert.match(sheet, /overlayClassName="victory-dialog-scrim"/);
    assert.match(sheet, /onOpenAutoFocus=\{\(event\) => event\.preventDefault\(\)\}/);
    assert.match(sheet, /kalligator-mark\.svg/);
    assert.doesNotMatch(sheet, /kalligator-celebrate\.webp/);
    assert.match(sheet, /shouldCoerceVictoryNavForPublicLogger/);
    assert.match(sheet, /useCoachApiReachable/);
    assert.match(sheet, /coerceVictoryNextActionForPublicLogger/);
  });

  it('Victory stats volume keeps a space before reps', () => {
    const stats = read('src/components/workout/VictoryStatsStrip.tsx');
    assert.match(stats, /data-testid="victory-volume"/);
    assert.match(stats, / \{volume\.unit\}/);
    const vol = read('src/lib/workout/volumeDisplay.ts');
    assert.match(vol, /label: `\$\{value\} reps`/);
  });

  it('portal fields use ink border focus, not the default ring', () => {
    const css = read('src/components/house/house.css');
    assert.match(css, /\.mw-house\.house-victory-portal \.house-field:focus/);
  });
});