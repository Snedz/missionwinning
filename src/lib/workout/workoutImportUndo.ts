/**
 * One-step undo for the last workout CSV import batch.
 * Stores a snapshot of history taken immediately before that merge.
 */

import { WORKOUT_STORE_KEY } from '@/lib/backup';
import { readRaw, remove, writeRaw } from '@/lib/storage/safeStorage';
import type { CsvFormat } from '@/lib/workout/importCsv';
import type { CompletedWorkoutLog } from '@/types';

const UNDO_KEY = 'mw_workout_csv_import_undo';

export type WorkoutImportUndoBatch = {
  savedAt: string;
  format: CsvFormat | null;
  added: number;
  previousHistory: CompletedWorkoutLog[];
};

type PersistedWorkoutState = {
  version?: number;
  state?: {
    workoutHistory?: CompletedWorkoutLog[];
    [k: string]: unknown;
  };
  [k: string]: unknown;
};

export function peekWorkoutImportUndoBatch(): WorkoutImportUndoBatch | null {
  try {
    const raw = readRaw(UNDO_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkoutImportUndoBatch;
    if (!Array.isArray(parsed.previousHistory)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearWorkoutImportUndoBatch(): void {
  remove(UNDO_KEY);
}

/** Record undo state before persisting a merge. Only when new workouts were added. */
export function saveWorkoutImportUndoBatch(input: {
  format: CsvFormat | null;
  added: number;
  previousHistory: readonly CompletedWorkoutLog[];
}): void {
  if (input.added <= 0) return;
  const batch: WorkoutImportUndoBatch = {
    savedAt: new Date().toISOString(),
    format: input.format,
    added: input.added,
    previousHistory: [...input.previousHistory],
  };
  writeRaw(UNDO_KEY, JSON.stringify(batch));
}

/**
 * Restore the pre-import history into the zustand persist payload.
 * Returns the history array for callers that update live store without reload.
 */
export function undoLastWorkoutImport():
  | { ok: true; restored: CompletedWorkoutLog[] }
  | { ok: false; error: 'nothing_to_undo' | 'storage' } {
  const batch = peekWorkoutImportUndoBatch();
  if (!batch) return { ok: false, error: 'nothing_to_undo' };
  try {
    const raw = readRaw(WORKOUT_STORE_KEY);
    const current: PersistedWorkoutState = raw ? (JSON.parse(raw) as PersistedWorkoutState) : {};
    const next: PersistedWorkoutState = {
      ...current,
      version: current.version ?? 0,
      state: { ...current.state, workoutHistory: batch.previousHistory },
    };
    if (!writeRaw(WORKOUT_STORE_KEY, JSON.stringify(next))) {
      return { ok: false, error: 'storage' };
    }
    clearWorkoutImportUndoBatch();
    return { ok: true, restored: batch.previousHistory };
  } catch {
    return { ok: false, error: 'storage' };
  }
}