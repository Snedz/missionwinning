/**
 * Athlete-facing labels and counts for workout CSV import preview.
 * Pure — no storage or DOM.
 */

import { getExerciseById } from '@/data/exercises';
import type { CsvFormat } from '@/lib/workout/importCsv';
import { localDateKeyFromIso } from '@/lib/time/localDate';
import type { CompletedWorkoutLog } from '@/types';

export type CsvImportSourceLabel = 'Strong' | 'Hevy' | 'Mission Winning' | 'Other';

/** Friendly name for the detected dialect. */
export function csvImportSourceLabel(format: CsvFormat | null | undefined): CsvImportSourceLabel {
  if (format === 'set-table-b') return 'Strong';
  if (format === 'set-table-a') return 'Hevy';
  if (format === 'mw') return 'Mission Winning';
  return 'Other';
}

export type CsvImportExerciseMatchStats = {
  matched: number;
  custom: number;
};

/** Unique exercise names in the import vs the MW catalog. */
export function csvImportExerciseMatchStats(
  workouts: readonly CompletedWorkoutLog[]
): CsvImportExerciseMatchStats {
  const seen = new Set<string>();
  let matched = 0;
  let custom = 0;
  for (const workout of workouts) {
    if (workout.deletedAt) continue;
    for (const exercise of workout.exercises) {
      const id = exercise.exerciseId;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (getExerciseById(id)) matched += 1;
      else custom += 1;
    }
  }
  return { matched, custom };
}

export type CsvImportDateRange = { from: string; to: string } | null;

export function csvImportDateRange(workouts: readonly CompletedWorkoutLog[]): CsvImportDateRange {
  const live = workouts.filter((w) => !w.deletedAt);
  if (live.length === 0) return null;
  const keys = live
    .map((w) => localDateKeyFromIso(w.completedAt || w.startedAt))
    .filter(Boolean)
  if (keys.length === 0) return null;
  const sorted = [...keys].sort();
  return { from: sorted[0]!, to: sorted[sorted.length - 1]! };
}