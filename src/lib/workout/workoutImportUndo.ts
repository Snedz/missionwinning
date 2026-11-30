/**
 * One-step undo for the last workout CSV import batch.
 * Stores only the IDs inserted by that merge — not a full history snapshot.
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
  addedIds: string[];
};

type PersistedWorkoutState = {
  version?: number;
  state?: {
    workoutHistory?: CompletedWorkoutLog[];
    [k: string]: unknown;
  };
  [k: string]: unknown;
};

type LegacyUndoBatch = {
  previousHistory?: unknown;
};

function parseUndoBatch(raw: string): WorkoutImportUndoBatch | null {
  const parsed = JSON.parse(raw) as WorkoutImportUndoBatch & LegacyUndoBatch;
  if (!Array.isArray(parsed.addedIds)) {
    if (Array.isArray(parsed.previousHistory)) {
      clearWorkoutImportUndoBatch();
    }
    return null;
  }
  if (typeof parsed.savedAt !== 'string' || typeof parsed.added !== 'number') return null;
  return {
    savedAt: parsed.savedAt,
    format: parsed.format ?? null,
    added: parsed.added,
    addedIds: parsed.addedIds,
  };
}

export function peekWorkoutImportUndoBatch(): WorkoutImportUndoBatch | null {
  try {
    const raw = readRaw(UNDO_KEY);
    if (!raw) return null;
    return parseUndoBatch(raw);
  } catch {
    return null;
  }
}

export function clearWorkoutImportUndoBatch(): void {
  remove(UNDO_KEY);
}

/** Record undo state after a merge. Only when new workouts were added. */
export function saveWorkoutImportUndoBatch(input: {
  format: CsvFormat | null;
  added: number;
  addedIds: readonly string[];
}): void {
  if (input.added <= 0 || input.addedIds.length === 0) return;
  const batch: WorkoutImportUndoBatch = {
    savedAt: new Date().toISOString(),
    format: input.format,
    added: input.added,
    addedIds: [...input.addedIds],
  };
  writeRaw(UNDO_KEY, JSON.stringify(batch));
}

/**
 * Remove only workouts from the last import batch from current history.
 * Workouts logged after the import are preserved.
 */
export function undoLastWorkoutImport():
  | { ok: true; restored: CompletedWorkoutLog[] }
  | { ok: false; error: 'nothing_to_undo' | 'storage' } {
  const batch = peekWorkoutImportUndoBatch();
  if (!batch) return { ok: false, error: 'nothing_to_undo' };
  try {
    const raw = readRaw(WORKOUT_STORE_KEY);
    const current: PersistedWorkoutState = raw ? (JSON.parse(raw) as PersistedWorkoutState) : {};
    const history = current.state?.workoutHistory ?? [];
    const remove = new Set(batch.addedIds);
    const nextHistory = history.filter((log) => !remove.has(log.id));
    const next: PersistedWorkoutState = {
      ...current,
      version: current.version ?? 0,
      state: { ...current.state, workoutHistory: nextHistory },
    };
    if (!writeRaw(WORKOUT_STORE_KEY, JSON.stringify(next))) {
      return { ok: false, error: 'storage' };
    }
    clearWorkoutImportUndoBatch();
    return { ok: true, restored: nextHistory };
  } catch {
    return { ok: false, error: 'storage' };
  }
}