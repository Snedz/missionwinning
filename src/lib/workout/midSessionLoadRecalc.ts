/**
 * Mid-session target recalculation when the athlete swaps load (plates missing, etc.).
 *
 * Preserves the coach's intended stimulus offline: equivalent e1RM at the new weight,
 * clamped to the goal rep range. Completed sets are never rewritten; reverting load
 * restores the frozen prescription snapshot.
 */

import { estimate1rm, MAX_REPS_FOR_E1RM } from '@/lib/coach/progress';
import { roundToStep, workingSets } from '@/lib/workout/setMath';
import type { LoggedSet } from '@/types';

export type PrescriptionSnapshot = { reps: number; weight: number };

export type MidLoadRecalcCue = {
  anchorWeight: number;
  anchorReps: number;
  newWeight: number;
  adjustedReps: number;
  reverted: boolean;
};

export type PlanMidSessionLoadRecalcInput = {
  sets: LoggedSet[];
  snapshot: PrescriptionSnapshot[];
  editedSetIdx: number;
  newWeight: number;
  step: number;
  repMin: number;
  repMax: number;
};

export type PlanMidSessionLoadRecalcResult = {
  changed: boolean;
  sets: LoggedSet[];
  cue: MidLoadRecalcCue | null;
};

function clampReps(reps: number, repMin: number, repMax: number): number {
  return Math.max(repMin, Math.min(repMax, Math.round(reps)));
}

export function loadsMatch(a: number, b: number, step: number): boolean {
  if (step <= 0) return Math.abs(a - b) < 0.01;
  return Math.abs(a - b) < step / 2;
}

/** Reps at `newWeight` that best match anchor stimulus, clamped to the goal range. */
export function equivalentRepsForLoadChange(params: {
  anchorWeight: number;
  anchorReps: number;
  newWeight: number;
  repMin: number;
  repMax: number;
}): number {
  const { anchorWeight, anchorReps, newWeight, repMin, repMax } = params;
  if (anchorReps <= 0) return clampReps(anchorReps, repMin, repMax);

  if (newWeight <= 0 && anchorWeight <= 0) {
    return clampReps(anchorReps, repMin, repMax);
  }

  if (newWeight <= 0 || anchorWeight <= 0) {
    const vol = anchorWeight * anchorReps;
    if (newWeight > 0) return clampReps(vol / newWeight, repMin, repMax);
    return clampReps(anchorReps, repMin, repMax);
  }

  const targetE1 = estimate1rm(anchorWeight, anchorReps);
  if (targetE1 == null) {
    return clampReps((anchorWeight * anchorReps) / newWeight, repMin, repMax);
  }

  let best = clampReps(anchorReps, repMin, repMax);
  let bestDiff = Infinity;
  const hi = Math.min(repMax, MAX_REPS_FOR_E1RM);
  for (let r = repMin; r <= hi; r++) {
    const est = estimate1rm(newWeight, r);
    if (est == null) continue;
    const diff = Math.abs(est - targetE1);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = r;
    }
  }
  return best;
}

function anchorForSet(
  snapshot: PrescriptionSnapshot[],
  setIdx: number
): PrescriptionSnapshot {
  return snapshot[setIdx] ?? snapshot[0] ?? { reps: 0, weight: 0 };
}

export function buildPrescriptionSnapshot(
  sets: Pick<LoggedSet, 'reps' | 'weight'>[]
): PrescriptionSnapshot[] {
  return sets.map((s) => ({ reps: s.reps, weight: s.weight }));
}

/**
 * Apply load swap to incomplete working sets; leave completed rows untouched.
 */
export function planMidSessionLoadRecalc(
  input: PlanMidSessionLoadRecalcInput
): PlanMidSessionLoadRecalcResult {
  const { sets, snapshot, editedSetIdx, newWeight, step, repMin, repMax } = input;
  if (snapshot.length === 0) {
    return { changed: false, sets, cue: null };
  }

  const edited = sets[editedSetIdx];
  if (edited?.kind === 'warmup') {
    return { changed: false, sets, cue: null };
  }

  const anchor = anchorForSet(snapshot, editedSetIdx);
  const roundedWeight = roundToStep(Math.max(0, newWeight), step);
  const reverted = loadsMatch(roundedWeight, anchor.weight, step);

  let changed = false;
  const nextSets = sets.map((set, idx) => {
    if (set.completed || set.kind === 'warmup') return set;

    if (reverted) {
      const snap = anchorForSet(snapshot, idx);
      if (set.reps !== snap.reps || set.weight !== snap.weight) {
        changed = true;
        return { ...set, reps: snap.reps, weight: snap.weight };
      }
      return set;
    }

    const snap = anchorForSet(snapshot, idx);
    const targetReps = equivalentRepsForLoadChange({
      anchorWeight: snap.weight,
      anchorReps: snap.reps,
      newWeight: roundedWeight,
      repMin,
      repMax,
    });
    if (set.weight !== roundedWeight || set.reps !== targetReps) {
      changed = true;
      return { ...set, weight: roundedWeight, reps: targetReps };
    }
    return set;
  });

  if (!changed) return { changed: false, sets, cue: null };

  const sampleSnap = anchorForSet(snapshot, editedSetIdx);
  const sampleReps = nextSets[editedSetIdx]?.reps ?? sampleSnap.reps;

  const cue: MidLoadRecalcCue = {
    anchorWeight: sampleSnap.weight,
    anchorReps: sampleSnap.reps,
    newWeight: reverted ? sampleSnap.weight : roundedWeight,
    adjustedReps: reverted ? sampleSnap.reps : sampleReps,
    reverted,
  };

  return { changed: true, sets: nextSets, cue };
}

/** True when any incomplete working set still differs from the frozen snapshot load. */
export function midSessionLoadSwapActive(
  sets: LoggedSet[],
  snapshot: PrescriptionSnapshot[],
  step: number
): boolean {
  const ws = workingSets(sets);
  if (!snapshot.length || !ws.length) return false;
  return ws.some((set, wi) => {
    const idx = sets.indexOf(set);
    const snap = anchorForSet(snapshot, idx >= 0 ? idx : wi);
    return !set.completed && !loadsMatch(set.weight, snap.weight, step);
  });
}