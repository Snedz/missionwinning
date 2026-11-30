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
    clear: () => map.clear(),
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

function historyLen(): number {
  const raw = readRaw(WORKOUT_STORE_KEY);
  if (!raw) return 0;
  const parsed = JSON.parse(raw) as { state?: { workoutHistory?: unknown[] } };
  return parsed.state?.workoutHistory?.length ?? 0;
}

let uninstall: () => void;

beforeEach(() => {
  uninstall = installStorage();
  resetStorage();
  writeRaw(WORKOUT_STORE_KEY, JSON.stringify({ version: 0, state: { workoutHistory: [] } }));
});

afterEach(() => {
  uninstall();
  resetStorage();
});

describe('workoutImportUndo', () => {
  it('undo restores history from before the last import', () => {
    assert.equal(importWorkoutCsvText(STRONG_ONE).added, 1);
    assert.equal(historyLen(), 1);
    assert.ok(peekWorkoutImportUndoBatch());

    const undone = undoLastWorkoutImport();
    assert.equal(undone.ok, true);
    if (!undone.ok) return;
    assert.equal(historyLen(), 0);
    assert.equal(peekWorkoutImportUndoBatch(), null);
  });

  it('re-import with added=0 keeps the prior undo batch', () => {
    importWorkoutCsvText(STRONG_ONE);
    assert.ok(peekWorkoutImportUndoBatch());
    importWorkoutCsvText(STRONG_ONE);
    assert.ok(peekWorkoutImportUndoBatch());
    const undone = undoLastWorkoutImport();
    assert.equal(undone.ok, true);
    assert.equal(historyLen(), 0);
  });

  it('manual batch save is readable', () => {
    saveWorkoutImportUndoBatch({
      format: 'set-table-b',
      added: 2,
      previousHistory: [],
    });
    const batch = peekWorkoutImportUndoBatch();
    assert.ok(batch);
    assert.equal(batch?.added, 2);
  });
});