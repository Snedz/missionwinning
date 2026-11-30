/**
 * Read the active workout slice without importing the Zustand store.
 *
 * Welcome and other entry surfaces must not pull `workoutStore` on first paint:
 * persist hydration is heavy and a storage throw there blanks the door before
 * the Log a set handler attaches.
 */
import type { ActiveWorkout } from '@/types';
import { readRaw } from '@/lib/storage/safeStorage';
import { WORKOUT_STORE_KEY } from '@/lib/storage/keys';
import { hasLoggedWork } from '@/lib/workout/hasLoggedWork';

export function readActiveWorkoutFromStorage(): ActiveWorkout | null {
  const raw = readRaw(WORKOUT_STORE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { state?: { activeWorkout?: ActiveWorkout | null } };
    const active = parsed?.state?.activeWorkout;
    return active && typeof active === 'object' ? active : null;
  } catch {
    return null;
  }
}

export function activeSessionHasLoggedWorkFromStorage(): boolean {
  return hasLoggedWork(readActiveWorkoutFromStorage());
}