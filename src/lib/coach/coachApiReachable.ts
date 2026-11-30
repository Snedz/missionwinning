/**
 * Whether Train / Coach UI may call gated `/api/coach/*` routes from the browser.
 * While `PRIVATE_MODE` is on, proxy returns 403 without the httpOnly gate cookie.
 * The free logger on `/active` stays open — it must not fire those calls ungated.
 */

import { confirmPrivateGateCookie } from '@/lib/confirmPrivateGateCookie';
import { isClientPrivateGateEnabled } from '@/lib/privateGateClientFlag';

export function isCoachApiGateProbeRequired(): boolean {
  if (isClientPrivateGateEnabled()) return true;
  /** Live prod may gate APIs while `NEXT_PUBLIC_PRIVATE_GATE` is absent from a chunk. */
  return process.env.NODE_ENV === 'production';
}

export function isOfflineForCoachApi(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}

/** Sync guess before the gate probe resolves — conservative when gate is on. */
export function coachApiReachableSync(): boolean {
  if (isOfflineForCoachApi()) return false;
  if (isCoachApiGateProbeRequired()) return false;
  return true;
}

export function coachApiReachableAfterGateProbe(cookieAccepted: boolean): boolean {
  if (isOfflineForCoachApi()) return false;
  return cookieAccepted;
}

/** Same probe as private-access recovery — 403 means no gate cookie. */
export { confirmPrivateGateCookie };