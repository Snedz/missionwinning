/**
 * CSV history transfer — 0.1 (beta), then freeze.
 *
 * Product in+out is workout CSV, free forever, never gated. 0.1 Profile
 * downloads are Strong (`set-table-b`), the set-table logger (`set-table-a`),
 * and Mission Winning native (`mw`). A program-log dump still *imports*
 * (a file in the hand must not bounce) but is not a 0.1 export dialect.
 * JSON device backup stays on Profile for full-app restore; this is the log.
 *
 * Switchers are the early market for a new logger, and every one of them is
 * holding a CSV from another logger. This module turns those files into the web's native shape
 * so `personalRecordsFor`, `e1rmSeries`, `loadBands` light up against years of
 * the athlete's own history — and writes the same dialects back out.
 *
 * Pure and DOM-free: parsing someone's training history must be provable in a
 * unit test rather than discovered by an athlete whose 400-session export
 * imported as 12.
 *
 * Shapes this parser refuses to guess about:
 * - **Quoted fields can contain newlines** (the set-table logger exercise notes routinely do), so
 *   records are split by a real CSV scanner, never `text.split('\n')`.
 * - **Unknown set types stay 'normal', unknown RPE stays absent.** Dropping a set
 *   because its label is unrecognised would silently shrink someone's history.
 * - **Export dates use local Date fields**, never `toISOString()` calendar slices
 *   — east of UTC an ISO date is yesterday's evening.
 */

import type { CompletedWorkoutLog, SetKind, Rpe } from '@/types';
import type { UnitsPref } from '@/lib/units';
import { EXERCISES } from '@/data/exercises';
import { rpeCategoryToNumber, rpeNumberToCategory } from '@/lib/sync/normalizeExercises';
import { compareKeys } from '@/lib/i18n/formatLocale';

export type CsvFormat = 'set-table-a' | 'set-table-b' | 'program-log' | 'mw';

/** Official the set-table logger workout-export header (kg). Parser also accepts Android's `weight_lbs` column. */
export const SET_TABLE_A_CSV_HEADER =
  'title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,' +
  'set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe';

/** Strong workout-export header. Set Order is 1-based; Weight Unit is `kg` or `lbs`. */
export const SET_TABLE_B_CSV_HEADER =
  'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Weight Unit,Reps,RPE,Notes';

/** Android `WorkoutTransfer.toMwCsv` header — 0.1 Profile download + import. */
export const MW_CSV_HEADER =
  'workout_id,workout_name,completed_at,duration_seconds,weight_unit,' +
  'exercise_id,exercise_name,set_index,reps,weight,rpe,set_kind,note,superset_group';

/** 0.1 Profile download dialects. A program-log dump stays import-only. */
export type WorkoutCsvDialect = 'set-table-b' | 'set-table-a' | 'mw';

export interface CsvImportResult {
  workouts: CompletedWorkoutLog[];
  format: CsvFormat | null;
  /** Data rows that could not be read. Reported, never silently swallowed. */
  skippedRows: number;
  error?: string;
}

const LB_PER_KG = 2.2046226218;

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Scan the whole text, honouring quoted fields (which may contain commas and newlines). */
export function splitCsvRecords(text: string): string[][] {
  const records: string[][] = [];
  let field = '';
  let record: string[] = [];
  let inQuotes = false;

  const pushField = () => {
    record.push(field);
    field = '';
  };
  const pushRecord = () => {
    pushField();
    // A record of one empty field is a blank line, not data.
    if (record.length > 1 || record[0] !== '') records.push(record);
    record = [];
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      pushField();
    } else if (c === '\n') {
      pushRecord();
    } else if (c !== '\r') {
      field += c;
    }
  }
  if (field !== '' || record.length > 0) pushRecord();
  return records;
}

/** Which app produced this file, judged by its header row alone. */
export function detectCsvFormat(text: string): CsvFormat | null {
  const firstRecord = splitCsvRecords(stripBom(text).slice(0, 8192))[0];
  if (!firstRecord) return null;
  const header = firstRecord.map((h) => h.trim().toLowerCase());
  const has = (...names: string[]) => names.every((n) => header.includes(n));
  if (has('exercise_title') && (header.includes('set_index') || header.includes('start_time'))) {
    return 'set-table-a';
  }
  if (has('exercise name', 'set order')) return 'set-table-b';
  if (has('workout_name', 'exercise_name')) return 'mw';
  if (has('session_date', 'exercise_name')) return 'program-log';
  if (
    header.includes('exercise') &&
    header.includes('set') &&
    (header.includes('workout') || header.includes('date')) &&
    header.includes('unit')
  ) {
    return 'program-log';
  }
  return null;
}

/**
 * Catalog match by normalised name. Parenthetical equipment is ignored
 * (`Bench Press (Barbell)` → `Bench Press`). A unique singular/plural hits
 * (`Squat` → `Squats` when that is the only catalog name). A miss becomes a
 * slug, which is how custom exercises already work; the set is preserved
 * either way. Matching must never be the reason a set is lost.
 *
 * The index is rebuilt when `EXERCISES.length` changes so a later catalog
 * splice is visible. This function does not edit the seed list. House names
 * stay first: the first id for a normalised name wins.
 */
const CATALOG_BY_ID = new Map<string, string>(EXERCISES.map((e) => [e.id, e.name]));

function normalizeExerciseLookupName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function singularExercisePhrase(phrase: string): string {
  return phrase
    .split(' ')
    .map((word) =>
      word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word
    )
    .join(' ');
}

type CatalogNameIndex = {
  size: number;
  byName: Map<string, string>;
  bySingular: Map<string, string>;
};

let catalogNameIndex: CatalogNameIndex | null = null;

function catalogNameIndexNow(): CatalogNameIndex {
  if (catalogNameIndex && catalogNameIndex.size === EXERCISES.length) return catalogNameIndex;
  const byName = new Map<string, string>();
  const singularOwners = new Map<string, string[]>();
  for (const exercise of EXERCISES) {
    const norm = normalizeExerciseLookupName(exercise.name);
    if (norm && !byName.has(norm)) byName.set(norm, exercise.id);
    const singular = singularExercisePhrase(norm);
    if (!singular) continue;
    const owners = singularOwners.get(singular) ?? [];
    owners.push(exercise.id);
    singularOwners.set(singular, owners);
  }
  const bySingular = new Map<string, string>();
  for (const [singular, owners] of singularOwners) {
    const unique = [...new Set(owners)];
    if (unique.length === 1) bySingular.set(singular, unique[0]);
  }
  catalogNameIndex = { size: EXERCISES.length, byName, bySingular };
  return catalogNameIndex;
}

export function exerciseNameForId(id: string): string {
  return CATALOG_BY_ID.get(id) ?? id;
}

export function exerciseIdForName(rawName: string): string {
  const norm = normalizeExerciseLookupName(rawName);
  if (!norm) return 'unknown-exercise';
  const index = catalogNameIndexNow();
  const direct = index.byName.get(norm);
  if (direct) return direct;
  const viaSingular = index.bySingular.get(singularExercisePhrase(norm));
  if (viaSingular) return viaSingular;
  const slug = norm.replace(/ /g, '-');
  return slug || 'unknown-exercise';
}

function mapSetType(raw: string): SetKind {
  const t = raw.trim().toLowerCase();
  if (t === 'warmup' || t === 'warm up' || t === 'warm-up') return 'warmup';
  if (t === 'failure') return 'failure';
  if (t === 'dropset' || t === 'drop set' || t === 'drop') return 'drop';
  return 'normal';
}

function toIso(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  // Date-only must be local calendar, never UTC midnight (`new Date('YYYY-MM-DD')`
  // is UTC and east-of-UTC evenings land on the previous day).
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (dateOnly) {
    const d = new Date(
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3]),
      12,
      0,
      0
    );
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  // the set-table logger: "14 Jul 2026, 18:05" or ISO; Strong: "2026-07-14 18:05:00".
  const direct = new Date(t);
  if (!Number.isNaN(direct.getTime())) return direct.toISOString();
  const strongish = new Date(t.replace(' ', 'T'));
  if (!Number.isNaN(strongish.getTime())) return strongish.toISOString();
  return null;
}

/**
 * a program-log app History→CSV writes slash dates: EU `dd/mm/yy` when the row unit is kg,
 * US `mm/dd/yy` when it is lb. Unambiguous ISO stays ISO.
 */
export function parseProgramLogDate(raw: string, unit: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(raw.trim());
  if (m) {
    // Slash dates must not go through Date.parse — it is US-biased (`03/04/26`
    // becomes March 4 even when the dump is EU).
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    const u = unit.trim().toLowerCase();
    const dayFirst = u !== 'lb' && u !== 'lbs';
    const day = dayFirst ? Number(m[1]) : Number(m[2]);
    const month = dayFirst ? Number(m[2]) : Number(m[1]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(year, month - 1, day, 12, 0, 0);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  return toIso(raw);
}

/** Strong writes duration as "1h 5m" / "45m" / "32s". */
export function parseDurationSeconds(raw: string): number {
  let seconds = 0;
  const h = /(\d+)\s*h/.exec(raw);
  const m = /(\d+)\s*m(?!s)/.exec(raw);
  const s = /(\d+)\s*s/.exec(raw);
  if (h) seconds += Number(h[1]) * 3600;
  if (m) seconds += Number(m[1]) * 60;
  if (s) seconds += Number(s[1]);
  return seconds;
}

/** Inverse of `parseDurationSeconds` — Strong's duration column. */
export function formatDurationSeconds(total: number): string {
  const s = Math.max(0, Math.round(total));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts: string[] = [];
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (sec || parts.length === 0) parts.push(`${sec}s`);
  return parts.join(' ');
}

interface RawSet {
  workoutKey: string;
  /** When present (MW native), reuse the exported id so round-trip stays stable. */
  workoutId?: string;
  workoutName: string;
  startIso: string | null;
  endIso: string | null;
  durationSeconds: number;
  /** Strong "Workout Notes" column — applied once per session. */
  workoutNote?: string;
  exerciseName: string;
  exerciseId?: string;
  setIndex: number;
  reps: number;
  weight: number;
  kind: SetKind;
  rpe?: Rpe;
  note?: string;
  /** Per-set hold/cardio seconds when the export carries them. */
  setDurationSeconds?: number;
}

function toWebWeight(kg: number | null, lbs: number | null, units: UnitsPref): number {
  // The logger stores the number the athlete sees, in their display unit.
  if (units === 'metric') {
    if (kg != null) return round1(kg);
    if (lbs != null) return round1(lbs / LB_PER_KG);
  } else {
    if (lbs != null) return round1(lbs);
    if (kg != null) return round1(kg * LB_PER_KG);
  }
  return 0;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function num(raw: string | undefined): number | null {
  if (raw == null || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function assembleWorkouts(sets: RawSet[], newId: () => string): CompletedWorkoutLog[] {
  const byWorkout = new Map<string, RawSet[]>();
  for (const s of sets) {
    const list = byWorkout.get(s.workoutKey) ?? [];
    list.push(s);
    byWorkout.set(s.workoutKey, list);
  }

  const workouts: CompletedWorkoutLog[] = [];
  for (const group of byWorkout.values()) {
    const first = group[0];
    const completedAt = first.endIso ?? first.startIso ?? new Date(0).toISOString();
    const startedAt = first.startIso ?? completedAt;
    const duration =
      first.durationSeconds > 0
        ? first.durationSeconds
        : first.startIso && first.endIso
          ? Math.max(
              0,
              Math.round(
                (new Date(first.endIso).getTime() - new Date(first.startIso).getTime()) / 1000
              )
            )
          : 0;

    // Nested by exercise, sets in recorded order — the web's native shape.
    const byExercise = new Map<string, RawSet[]>();
    for (const s of group) {
      const id = s.exerciseId?.trim() || exerciseIdForName(s.exerciseName);
      const list = byExercise.get(id) ?? [];
      list.push(s);
      byExercise.set(id, list);
    }

    let totalVolume = 0;
    const sessionNote = group.find((s) => s.workoutNote)?.workoutNote;
    const exercises = [...byExercise.entries()].map(([exerciseId, exSets]) => {
      const note = exSets.find((s) => s.note)?.note;
      return {
        exerciseId,
        ...(note ? { note } : {}),
        sets: exSets
          .sort((a, b) => a.setIndex - b.setIndex)
          .map((s) => {
            totalVolume += Math.max(0, s.reps * s.weight);
            const set: {
              reps: number;
              weight: number;
              kind?: SetKind;
              rpe?: Rpe;
              durationSeconds?: number;
            } = {
              reps: s.reps,
              weight: s.weight,
            };
            if (s.kind !== 'normal') set.kind = s.kind;
            if (s.rpe) set.rpe = s.rpe;
            if (s.setDurationSeconds != null && s.setDurationSeconds > 0) {
              set.durationSeconds = s.setDurationSeconds;
            }
            return set;
          }),
      };
    });

    const id = first.workoutId?.trim() || newId();
    workouts.push({
      id,
      clientId: id,
      workoutName: first.workoutName || 'Imported workout',
      startedAt,
      completedAt,
      durationSeconds: duration,
      ...(sessionNote ? { sessionNote } : {}),
      exercises,
      totalVolume: Math.round(totalVolume),
    });
  }

  return workouts.sort((a, b) => compareKeys(a.completedAt, b.completedAt));
}

function headerIndex(header: string[]): (...names: string[]) => number {
  const lower = header.map((h) => h.trim().toLowerCase());
  return (...names: string[]) => {
    for (const n of names) {
      const i = lower.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };
}

function parseSetTableA(records: string[][], units: UnitsPref, newId: () => string): CsvImportResult {
  const idx = headerIndex(records[0]);
  const iTitle = idx('title');
  const iStart = idx('start_time');
  const iEnd = idx('end_time');
  const iEx = idx('exercise_title');
  const iSet = idx('set_index');
  const iType = idx('set_type');
  const iKg = idx('weight_kg');
  const iLbs = idx('weight_lbs');
  const iReps = idx('reps');
  const iRpe = idx('rpe');
  const iNote = idx('exercise_notes');
  const iDurSet = idx('duration_seconds');
  if (iTitle < 0 || iEx < 0) {
    return { workouts: [], format: 'set-table-a', skippedRows: 0, error: 'missing_columns' };
  }

  let skipped = 0;
  const sets: RawSet[] = [];
  for (const cols of records.slice(1)) {
    const col = (i: number) => (i >= 0 ? (cols[i] ?? '').trim() : '');
    const exerciseName = col(iEx);
    const reps = num(col(iReps));
    const durationSec = iDurSet >= 0 ? num(col(iDurSet)) : null;
    if (!exerciseName || (reps == null && durationSec == null)) {
      skipped++;
      continue;
    }
    const start = col(iStart);
    sets.push({
      workoutKey: `${col(iTitle)}|${start}`,
      workoutName: col(iTitle),
      startIso: toIso(start),
      endIso: toIso(col(iEnd)),
      durationSeconds: 0,
      exerciseName,
      setIndex: num(col(iSet)) ?? sets.length,
      reps: Math.max(0, Math.round(reps ?? 0)),
      weight: toWebWeight(num(col(iKg)), num(col(iLbs)), units),
      kind: mapSetType(col(iType)),
      rpe: rpeNumberToCategory(num(col(iRpe))),
      note: col(iNote) || undefined,
      setDurationSeconds:
        durationSec != null && durationSec > 0 ? Math.max(0, Math.round(durationSec)) : undefined,
    });
  }

  return { workouts: assembleWorkouts(sets, newId), format: 'set-table-a', skippedRows: skipped };
}

function parseSetTableB(records: string[][], units: UnitsPref, newId: () => string): CsvImportResult {
  const idx = headerIndex(records[0]);
  const iDate = idx('date');
  const iName = idx('workout name');
  const iDur = idx('duration', 'workout duration');
  const iEx = idx('exercise name');
  const iOrder = idx('set order');
  const iWeight = idx('weight');
  const iUnit = idx('weight unit');
  const iReps = idx('reps');
  const iRpe = idx('rpe');
  const iNote = idx('notes');
  const iWorkoutNotes = idx('workout notes');
  const iSeconds = idx('seconds');
  if (iDate < 0 || iEx < 0) {
    return { workouts: [], format: 'set-table-b', skippedRows: 0, error: 'missing_columns' };
  }

  let skipped = 0;
  const sets: RawSet[] = [];
  for (const cols of records.slice(1)) {
    const col = (i: number) => (i >= 0 ? (cols[i] ?? '').trim() : '');
    const exerciseName = col(iEx);
    const reps = num(col(iReps));
    const holdSeconds = iSeconds >= 0 ? num(col(iSeconds)) : null;
    if (!exerciseName || (reps == null && holdSeconds == null)) {
      skipped++;
      continue;
    }
    // "Rest Timer" / note-only rows in some Strong exports have no weight and 0 reps —
    // they fall out via the reps check above only when reps is blank, so a genuine
    // 0-rep set survives.
    const weightRaw = num(col(iWeight));
    const rowUnit = iUnit >= 0 ? col(iUnit).toLowerCase() : '';
    const kg = rowUnit === 'kg' ? weightRaw : rowUnit ? null : units === 'metric' ? weightRaw : null;
    const lbs = rowUnit === 'lbs' || rowUnit === 'lb' ? weightRaw : rowUnit ? null : units === 'imperial' ? weightRaw : null;
    const date = col(iDate);
    const workoutNote = iWorkoutNotes >= 0 ? col(iWorkoutNotes) : '';
    sets.push({
      workoutKey: `${col(iName)}|${date}`,
      workoutName: col(iName),
      startIso: toIso(date),
      endIso: null,
      durationSeconds: parseDurationSeconds(col(iDur)),
      ...(workoutNote ? { workoutNote } : {}),
      exerciseName,
      setIndex: num(col(iOrder)) ?? sets.length,
      reps: Math.max(0, Math.round(reps ?? 0)),
      weight: toWebWeight(kg, lbs, units),
      kind: 'normal',
      rpe: rpeNumberToCategory(num(col(iRpe))),
      note: col(iNote) || undefined,
      setDurationSeconds:
        holdSeconds != null && holdSeconds > 0 ? Math.max(0, Math.round(holdSeconds)) : undefined,
    });
  }

  return { workouts: assembleWorkouts(sets, newId), format: 'set-table-b', skippedRows: skipped };
}

function isTruthyFlag(raw: string): boolean {
  const t = raw.trim().toLowerCase();
  return t === 'true' || t === '1' || t === 'yes';
}

function parseMw(records: string[][], units: UnitsPref, newId: () => string): CsvImportResult {
  const idx = headerIndex(records[0]);
  const iId = idx('workout_id');
  const iName = idx('workout_name');
  const iAt = idx('completed_at');
  const iDur = idx('duration_seconds');
  const iUnit = idx('weight_unit');
  const iExId = idx('exercise_id');
  const iEx = idx('exercise_name');
  const iSet = idx('set_index');
  const iReps = idx('reps');
  const iWeight = idx('weight');
  const iRpe = idx('rpe');
  const iKind = idx('set_kind');
  const iNote = idx('note');
  if (iName < 0 || (iEx < 0 && iExId < 0)) {
    return { workouts: [], format: 'mw', skippedRows: 0, error: 'missing_columns' };
  }

  let skipped = 0;
  const sets: RawSet[] = [];
  for (const cols of records.slice(1)) {
    const col = (i: number) => (i >= 0 ? (cols[i] ?? '').trim() : '');
    const exerciseName = col(iEx);
    const exerciseId = col(iExId);
    const reps = num(col(iReps));
    if ((!exerciseName && !exerciseId) || reps == null) {
      skipped++;
      continue;
    }
    const completed = col(iAt);
    const duration = Math.max(0, Math.round(num(col(iDur)) ?? 0));
    const endIso = toIso(completed);
    let startIso = endIso;
    if (endIso && duration > 0) {
      const start = new Date(new Date(endIso).getTime() - duration * 1000);
      if (!Number.isNaN(start.getTime())) startIso = start.toISOString();
    }
    const rowUnit = col(iUnit).toLowerCase();
    const weightRaw = num(col(iWeight));
    const kg = rowUnit === 'kg' ? weightRaw : rowUnit ? null : units === 'metric' ? weightRaw : null;
    const lbs =
      rowUnit === 'lbs' || rowUnit === 'lb'
        ? weightRaw
        : rowUnit
          ? null
          : units === 'imperial'
            ? weightRaw
            : null;
    const workoutId = col(iId);
    const workoutName = col(iName) || 'Imported workout';
    sets.push({
      workoutKey: workoutId || `${workoutName}|${completed}`,
      workoutId: workoutId || undefined,
      workoutName,
      startIso,
      endIso,
      durationSeconds: duration,
      exerciseName: exerciseName || exerciseId,
      exerciseId: exerciseId || undefined,
      setIndex: num(col(iSet)) ?? sets.length,
      reps: Math.max(0, Math.round(reps)),
      weight: toWebWeight(kg, lbs, units),
      kind: mapSetType(col(iKind)),
      rpe: rpeNumberToCategory(num(col(iRpe))),
      note: col(iNote) || undefined,
    });
  }

  return { workouts: assembleWorkouts(sets, newId), format: 'mw', skippedRows: skipped };
}

function parseProgramLog(
  records: string[][],
  units: UnitsPref,
  newId: () => string
): CsvImportResult {
  const idx = headerIndex(records[0]);
  const iDate = idx('date', 'session_date', 'session_finished_at');
  const iName = idx('workout', 'session_title', 'session_name');
  const iWeek = idx('week', 'session_week');
  const iDay = idx('day', 'session_day');
  const iEx = idx('exercise', 'exercise_name');
  const iSet = idx('set', 'set_index');
  const iWeight = idx('archived_weight', 'set_value_weight', 'weight');
  const iReps = idx('archived_reps', 'set_amount_reps', 'reps');
  const iUnit = idx('unit', 'set_weight_unit', 'weight_unit');
  const iRpe = idx('archived_rpe', 'rpe');
  const iSkip = idx('set_skipped', 'skipped');
  const iWarm = idx('iswarmup', 'set_iswarmup', 'is_warmup');
  if (iEx < 0 || iDate < 0) {
    return { workouts: [], format: 'program-log', skippedRows: 0, error: 'missing_columns' };
  }

  let skipped = 0;
  const sets: RawSet[] = [];
  for (const cols of records.slice(1)) {
    const col = (i: number) => (i >= 0 ? (cols[i] ?? '').trim() : '');
    if (iSkip >= 0 && isTruthyFlag(col(iSkip))) {
      skipped++;
      continue;
    }
    const exerciseName = col(iEx);
    const reps = num(col(iReps));
    if (!exerciseName || reps == null) {
      skipped++;
      continue;
    }
    const rowUnit = col(iUnit);
    const date = col(iDate);
    const startIso = parseProgramLogDate(date, rowUnit);
    const week = col(iWeek);
    const day = col(iDay);
    const workoutName =
      col(iName) || [week, day].filter(Boolean).join(' ').trim() || 'Imported workout';
    const weightRaw = num(col(iWeight));
    const u = rowUnit.toLowerCase();
    const kg = u === 'kg' ? weightRaw : u ? null : units === 'metric' ? weightRaw : null;
    const lbs =
      u === 'lbs' || u === 'lb' ? weightRaw : u ? null : units === 'imperial' ? weightRaw : null;
    sets.push({
      workoutKey: `${workoutName}|${date}`,
      workoutName,
      startIso,
      endIso: startIso,
      durationSeconds: 0,
      exerciseName,
      setIndex: num(col(iSet)) ?? sets.length,
      reps: Math.max(0, Math.round(reps)),
      weight: toWebWeight(kg, lbs, units),
      kind: iWarm >= 0 && isTruthyFlag(col(iWarm)) ? 'warmup' : 'normal',
      rpe: rpeNumberToCategory(num(col(iRpe))),
    });
  }

  return { workouts: assembleWorkouts(sets, newId), format: 'program-log', skippedRows: skipped };
}

export function csvEscape(value: string): string {
  if (!/[",\n]/.test(value)) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

/**
 * Portable MW CSV — same columns as Android `WorkoutTransfer.toMwCsv`.
 * Re-importing this file is a no-op against the history it came from.
 */
export function workoutsToMwCsv(workouts: CompletedWorkoutLog[], units: UnitsPref): string {
  const unit = units === 'imperial' ? 'lb' : 'kg';
  const lines = [MW_CSV_HEADER];
  for (const w of workouts) {
    if (w.deletedAt) continue;
    for (const ex of w.exercises) {
      ex.sets.forEach((s, i) => {
        const rpe = rpeCategoryToNumber(s.rpe);
        lines.push(
          [
            w.id,
            w.workoutName,
            w.completedAt,
            String(w.durationSeconds),
            unit,
            ex.exerciseId,
            exerciseNameForId(ex.exerciseId),
            String(i),
            String(s.reps),
            String(s.weight),
            rpe != null ? String(rpe) : '',
            s.kind ?? 'normal',
            ex.note ?? '',
            '',
          ]
            .map((cell) => csvEscape(String(cell)))
            .join(',')
        );
      });
    }
  }
  return `${lines.join('\n')}\n`;
}

const SET_TABLE_A_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * the set-table logger `"d MMM yyyy, HH:mm"` from local fields. English month names are the
 * dialect, not the athlete's UI language.
 */
export function formatSetTableALocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${SET_TABLE_A_MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** Strong `"YYYY-MM-DD HH:mm:ss"` from local fields. */
export function formatSetTableBLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

function setTableASetType(kind?: SetKind): string {
  if (kind === 'warmup') return 'warmup';
  if (kind === 'drop') return 'dropset';
  if (kind === 'failure') return 'failure';
  return 'normal';
}

function storedToKg(weight: number, units: UnitsPref): number {
  return units === 'metric' ? weight : round1(weight / LB_PER_KG);
}

/**
 * the set-table logger infers session length from start/end. Strong imports store duration
 * separately with identical timestamps — offset the end so a the set-table logger round-trip
 * keeps the minutes.
 */
function setTableAEndIso(w: CompletedWorkoutLog): string {
  const start = w.startedAt || w.completedAt;
  const end = w.completedAt || w.startedAt;
  if (!end) return '';
  if (w.durationSeconds > 0 && start) {
    const startMs = Date.parse(start);
    const endMs = Date.parse(end);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) {
      return new Date(startMs + w.durationSeconds * 1000).toISOString();
    }
  }
  return end;
}

function csvRow(cells: Array<string | number>): string {
  return cells.map((cell) => csvEscape(String(cell))).join(',');
}

/**
 * Official the set-table logger workout CSV (kg column). Re-import is a no-op against the
 * history it came from (merge identity is minute + name + set count).
 */
export function workoutsToSetTableACsv(workouts: CompletedWorkoutLog[], units: UnitsPref): string {
  const lines = [SET_TABLE_A_CSV_HEADER];
  for (const w of workouts) {
    if (w.deletedAt) continue;
    const start = formatSetTableALocal(w.startedAt || w.completedAt);
    const end = formatSetTableALocal(setTableAEndIso(w));
    for (const ex of w.exercises) {
      const name = exerciseNameForId(ex.exerciseId);
      const note = ex.note ?? '';
      ex.sets.forEach((s, i) => {
        const rpe = rpeCategoryToNumber(s.rpe);
        lines.push(
          csvRow([
            w.workoutName,
            start,
            end,
            '',
            name,
            '',
            note,
            String(i),
            setTableASetType(s.kind),
            String(storedToKg(s.weight, units)),
            String(s.reps),
            '',
            '',
            rpe != null ? String(rpe) : '',
          ])
        );
      });
    }
  }
  return `${lines.join('\n')}\n`;
}

/**
 * Strong workout CSV. Set Order is 1-based per exercise. Re-import is a no-op.
 * Strong has no set-kind column — warmup/drop/failure flatten to normal on the
 * way out (the set-table logger is the dialect that keeps kinds).
 */
export function workoutsToSetTableBCsv(workouts: CompletedWorkoutLog[], units: UnitsPref): string {
  const unit = units === 'imperial' ? 'lbs' : 'kg';
  const lines = [SET_TABLE_B_CSV_HEADER];
  for (const w of workouts) {
    if (w.deletedAt) continue;
    const date = formatSetTableBLocal(w.startedAt || w.completedAt);
    const duration = formatDurationSeconds(w.durationSeconds);
    for (const ex of w.exercises) {
      const name = exerciseNameForId(ex.exerciseId);
      const note = ex.note ?? '';
      ex.sets.forEach((s, i) => {
        const rpe = rpeCategoryToNumber(s.rpe);
        lines.push(
          csvRow([
            date,
            w.workoutName,
            duration,
            name,
            String(i + 1),
            String(s.weight),
            unit,
            String(s.reps),
            rpe != null ? String(rpe) : '',
            note,
          ])
        );
      });
    }
  }
  return `${lines.join('\n')}\n`;
}

let idCounter = 0;
function defaultNewId(): string {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  } catch {
    /* fall through */
  }
  idCounter += 1;
  return `import-${Date.now()}-${idCounter}`;
}

/** Parse a Strong, the set-table logger, a program-log app, or Mission Winning CSV. Format from the header, never the filename. */
export function parseWorkoutCsv(
  text: string,
  units: UnitsPref,
  newId: () => string = defaultNewId
): CsvImportResult {
  const body = stripBom(text);
  const format = detectCsvFormat(body);
  if (!format) return { workouts: [], format: null, skippedRows: 0, error: 'unrecognized_format' };
  const records = splitCsvRecords(body);
  if (records.length < 2) return { workouts: [], format, skippedRows: 0, error: 'no_data_rows' };
  if (format === 'set-table-a') return parseSetTableA(records, units, newId);
  if (format === 'set-table-b') return parseSetTableB(records, units, newId);
  if (format === 'mw') return parseMw(records, units, newId);
  return parseProgramLog(records, units, newId);
}

/**
 * Merge imported workouts into existing history without duplicating.
 *
 * Identity is (completedAt minute, workoutName, working-set count) — re-importing the
 * same file must be a no-op, and an import must never clobber a session the athlete
 * logged natively at the same time. Existing history always wins: an import is a
 * migration, not an authority.
 */
export function mergeImportedLogs(
  existing: CompletedWorkoutLog[],
  imported: CompletedWorkoutLog[]
): { merged: CompletedWorkoutLog[]; added: number; duplicates: number; addedIds: string[] } {
  const keyOf = (log: CompletedWorkoutLog) => {
    const minute = log.completedAt.slice(0, 16);
    const setCount = log.exercises.reduce((n, e) => n + e.sets.length, 0);
    return `${minute}|${log.workoutName.trim().toLowerCase()}|${setCount}`;
  };
  const seen = new Set(existing.filter((l) => !l.deletedAt).map(keyOf));
  const fresh: CompletedWorkoutLog[] = [];
  let duplicates = 0;
  for (const log of imported) {
    const key = keyOf(log);
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    fresh.push(log);
  }
  // History is stored newest-first (workoutStore prepends on complete).
  const merged = [...fresh, ...existing].sort((a, b) =>
    compareKeys(b.completedAt, a.completedAt)
  );
  return { merged, added: fresh.length, duplicates, addedIds: fresh.map((log) => log.id) };
}
