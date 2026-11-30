/**
 * Whether an in-progress session has a completed working set — the line between
 * noise (started, never logged) and work worth resuming.
 */
export function hasLoggedWork(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const w = value as { exercises?: unknown };
  if (!Array.isArray(w.exercises)) return false;
  return w.exercises.some((ex) => {
    const sets = (ex as { sets?: unknown } | null)?.sets;
    return Array.isArray(sets) && sets.some((s) => !!(s as { completed?: unknown })?.completed);
  });
}