import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  csvImportDateRange,
  csvImportExerciseMatchStats,
  csvImportSourceLabel,
} from '@/lib/workout/csvImportPreviewMeta';
import { parseWorkoutCsv } from '@/lib/workout/importCsv';

const fixture = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8');

describe('csvImportPreviewMeta', () => {
  it('labels Strong and Hevy exports', () => {
    assert.equal(csvImportSourceLabel('set-table-b'), 'Strong');
    assert.equal(csvImportSourceLabel('set-table-a'), 'Hevy');
  });

  it('counts matched vs custom exercise ids', () => {
    const strong = parseWorkoutCsv(fixture('set-table-b-sample.csv'), 'metric');
    const stats = csvImportExerciseMatchStats(strong.workouts);
    assert.equal(stats.matched, 2, 'bench-press and squats');
    assert.equal(stats.custom, 0);
    const range = csvImportDateRange(strong.workouts);
    assert.ok(range);
    assert.equal(range!.from, '2026-07-14');
    assert.equal(range!.to, '2026-07-16');
  });
});