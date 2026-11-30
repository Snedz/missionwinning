import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { WORKOUT_STORE_KEY } from '@/lib/backup';
import { __resetForTests as resetStorage, readRaw, writeRaw } from '@/lib/storage/safeStorage';
import {
  peekWorkoutImportUndoBatch,
  saveWorkoutImportUndoBatch,
  undoLastWorkoutImport,
} from '@/lib/workout/workoutImportUndo';
import { importWorkoutCsvText } from '@/lib/workout/importCsvRestore';
import type { CompletedWorkoutLog } from '@/types';

const fixture = (name: string) =>
  readFileSync(path.join(import.meta.dirname, 'fixtures', name), 'utf8');

const STRONG_ONE = fixture('strong-one-workout.csv');

function installStorage(): () => void {
  const map = new Map<string, string>();
  const g = globalThis as { localStorage?: Storage };
  const prev = g.localStorage;
  g.localStorage = {
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => void map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  } as unknown as Storage;
  return () => {
    if (prev === undefined) delete g.localStorage;
    else g.localStorage = prev;
  };
}

function readHistory(): CompletedWorkoutLog[] {
  const raw = readRaw(WORKOUT_STORE_KEY);
  if (!raw) return [];
  const parsed = JSON.parse(raw) as { state?: { workoutHistory?: CompletedWorkoutLog[] } };
  return parsed.state?.workoutHistory ?? [];
}

function writeHistory(history: CompletedWorkoutLog[]): void {
  writeRaw(WORKOUT_STORE_KEY, JSON.stringify({ version: 0, state: { workoutHistory: history } }));
}

let uninstall: () => void;

beforeEach(() => {
  uninstall = installStorage();
  resetStorage();
  writeHistory([]);
});

afterEach(() => {
  uninstall();
  resetStorage();
});

describe('workoutImportUndo', () => {
  it('undo removes only imported workouts from the last batch', () => {
    assert.equal(importWorkoutCsvText(STRONG_ONE).added, 1);
    assert.equal(readHistory().length, 1);
    assert.ok(peekWorkoutImportUndoBatch());

    const undone = undoLastWorkoutImport();
    assert.equal(undone.ok, true);
    assert.equal(readHistory().length, 0);
    assert.equal(peekWorkoutImportUndoBatch(), null);
  });

  it('workout logged after import survives undo', () => {
    const importResult = importWorkoutCsvText(STRONG_ONE);
    assert.equal(importResult.added, 1);
    const batch = peekWorkoutImportUndoBatch();
    assert.ok(batch);
    const importedIds = new Set(batch!.addedIds);

    const afterImport = readHistory();
    const loggedAfter: CompletedWorkoutLog = {
      ...afterImport[0],
      id: 'post-import-log-1',
      workoutName: 'Logged after import',
      completedAt: new Date().toISOString(),
    };
    writeHistory([loggedAfter, ...afterImport]);

    const undone = undoLastWorkoutImport();
    assert.equal(undone.ok, true);
    const remaining = readHistory();
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].id, 'post-import-log-1');
    for (const id of importedIds) {
      assert.ok(!remaining.some((w) => w.id === id));
    }
  });

  it('re-import with added=0 keeps the prior undo batch', () => {
    importWorkoutCsvText(STRONG_ONE);
    assert.ok(peekWorkoutImportUndoBatch());
    importWorkoutCsvText(STRONG_ONE);
    assert.ok(peekWorkoutImportUndoBatch());
    const undone = undoLastWorkoutImport();
    assert.equal(undone.ok, true);
    assert.equal(readHistory().length, 0);
  });

  it('manual batch save is readable', () => {
    saveWorkoutImportUndoBatch({
      format: 'set-table-b',
      added: 2,
      addedIds: ['a', 'b'],
    });
    const batch = peekWorkoutImportUndoBatch();
    assert.ok(batch);
    assert.deepEqual(batch?.addedIds, ['a', 'b']);
  });
});