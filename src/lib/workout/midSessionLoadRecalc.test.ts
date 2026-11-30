import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildPrescriptionSnapshot,
  equivalentRepsForLoadChange,
  loadsMatch,
  midSessionLoadSwapActive,
  planMidSessionLoadRecalc,
} from '@/lib/workout/midSessionLoadRecalc';

describe('equivalentRepsForLoadChange', () => {
  it('heavier load yields fewer reps than anchor in strength range', () => {
    const anchor = equivalentRepsForLoadChange({
      anchorWeight: 100,
      anchorReps: 5,
      newWeight: 110,
      repMin: 4,
      repMax: 6,
    });
    const lighter = equivalentRepsForLoadChange({
      anchorWeight: 100,
      anchorReps: 5,
      newWeight: 90,
      repMin: 4,
      repMax: 6,
    });
    assert.ok(anchor < 5, `expected fewer than 5 at 110, got ${anchor}`);
    assert.ok(lighter > 5, `expected more than 5 at 90, got ${lighter}`);
  });

  it('clamps to rep min and max', () => {
    const low = equivalentRepsForLoadChange({
      anchorWeight: 60,
      anchorReps: 5,
      newWeight: 120,
      repMin: 4,
      repMax: 6,
    });
    const high = equivalentRepsForLoadChange({
      anchorWeight: 60,
      anchorReps: 5,
      newWeight: 40,
      repMin: 4,
      repMax: 6,
    });
    assert.equal(low, 4);
    assert.equal(high, 6);
  });

  it('bodyweight both zero holds anchor reps within range', () => {
    const reps = equivalentRepsForLoadChange({
      anchorWeight: 0,
      anchorReps: 12,
      newWeight: 0,
      repMin: 8,
      repMax: 15,
    });
    assert.equal(reps, 12);
  });

  it('uses volume equivalency when e1RM cannot estimate anchor reps', () => {
    const reps = equivalentRepsForLoadChange({
      anchorWeight: 100,
      anchorReps: 20,
      newWeight: 80,
      repMin: 8,
      repMax: 15,
    });
    assert.equal(reps, 15);
  });
});

describe('planMidSessionLoadRecalc', () => {
  const mk = (reps: number, weight: number, completed = false) => ({
    id: `s-${reps}-${weight}-${completed}`,
    reps,
    weight,
    completed,
  });

  it('preserves completed sets and recalculates only open working sets', () => {
    const sets = [mk(5, 100, true), mk(5, 100), mk(5, 100)];
    const snapshot = buildPrescriptionSnapshot(sets);
    const result = planMidSessionLoadRecalc({
      sets,
      snapshot,
      editedSetIdx: 1,
      newWeight: 90,
      step: 2.5,
      repMin: 4,
      repMax: 6,
    });
    assert.equal(result.changed, true);
    assert.equal(result.sets[0]!.reps, 5);
    assert.equal(result.sets[0]!.weight, 100);
    assert.equal(result.sets[1]!.weight, 90);
    assert.ok(result.sets[1]!.reps >= 4 && result.sets[1]!.reps <= 6);
    assert.equal(result.sets[2]!.weight, 90);
    assert.equal(result.sets[2]!.reps, result.sets[1]!.reps);
    assert.ok(result.cue);
    assert.equal(result.cue!.reverted, false);
  });

  it('reverts rep targets when load returns to prescription', () => {
    const sets = [mk(5, 100), mk(6, 90), mk(6, 90)];
    const snapshot = buildPrescriptionSnapshot([mk(5, 100), mk(5, 100), mk(5, 100)]);
    const result = planMidSessionLoadRecalc({
      sets,
      snapshot,
      editedSetIdx: 0,
      newWeight: 100,
      step: 2.5,
      repMin: 4,
      repMax: 6,
    });
    assert.equal(result.changed, true);
    assert.deepEqual(
      result.sets.map((s) => ({ reps: s.reps, weight: s.weight })),
      [
        { reps: 5, weight: 100 },
        { reps: 5, weight: 100 },
        { reps: 5, weight: 100 },
      ]
    );
    assert.equal(result.cue?.reverted, true);
  });

  it('no-op when weight unchanged', () => {
    const sets = [mk(5, 100), mk(5, 100)];
    const snapshot = buildPrescriptionSnapshot(sets);
    const result = planMidSessionLoadRecalc({
      sets,
      snapshot,
      editedSetIdx: 1,
      newWeight: 100,
      step: 2.5,
      repMin: 4,
      repMax: 6,
    });
    assert.equal(result.changed, false);
    assert.equal(result.cue, null);
  });
});

describe('loadsMatch', () => {
  it('treats half-step as same plate', () => {
    assert.equal(loadsMatch(100, 100.5, 2.5), true);
    assert.equal(loadsMatch(100, 102.5, 2.5), false);
  });
});

describe('midSessionLoadSwapActive', () => {
  it('detects active swap on incomplete sets', () => {
    const sets = [
      { id: '1', reps: 5, weight: 100, completed: true },
      { id: '2', reps: 6, weight: 90, completed: false },
    ];
    const snap = buildPrescriptionSnapshot([
      { reps: 5, weight: 100 },
      { reps: 5, weight: 100 },
    ]);
    assert.equal(midSessionLoadSwapActive(sets, snap, 2.5), true);
    sets[1]!.weight = 100;
    sets[1]!.reps = 5;
    assert.equal(midSessionLoadSwapActive(sets, snap, 2.5), false);
  });
});

describe('planMidSessionLoadRecalc warmup guard', () => {
  it('does not change working sets when the edited row is warmup', () => {
    const sets = [
      { id: 'w', reps: 10, weight: 40, completed: false, kind: 'warmup' as const },
      { id: '1', reps: 5, weight: 100, completed: false, kind: 'normal' as const },
      { id: '2', reps: 5, weight: 100, completed: false, kind: 'normal' as const },
    ];
    const snapshot = buildPrescriptionSnapshot([
      { reps: 10, weight: 40 },
      { reps: 5, weight: 100 },
      { reps: 5, weight: 100 },
    ]);
    const result = planMidSessionLoadRecalc({
      sets,
      snapshot,
      editedSetIdx: 0,
      newWeight: 50,
      step: 2.5,
      repMin: 4,
      repMax: 8,
    });
    assert.equal(result.changed, false);
    assert.equal(result.sets[1]!.reps, 5);
    assert.equal(result.sets[1]!.weight, 100);
    assert.equal(result.sets[2]!.reps, 5);
    assert.equal(result.cue, null);
  });
});

describe('load swap cue surface', () => {
  it('ActiveExerciseCard renders log-console-load-swap-cue on the set-table path', () => {
    const src = readFileSync(
      join(import.meta.dirname, '..', '..', 'components', 'workout', 'ActiveExerciseCard.tsx'),
      'utf8'
    );
    assert.match(src, /data-testid="log-console-load-swap-cue"/);
    assert.match(src, /formatMidLoadRecalcCue/);
    assert.match(src, /midLoadRecalcCue/);
  });
});