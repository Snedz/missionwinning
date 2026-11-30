/**
 * Whether Train / Coach UI may call gated `/api/coach/*` routes from the browser.
 * While `PRIVATE_MODE` is on, proxy returns 403 without the httpOnly gate cookie.
 * The free logger on `/active` stays open — it must not fire those calls ungated.
 */

import { confirmPrivateGateCookie } from '@/lib/confirmPrivateGateCookie';
import { isClientPrivateGateEnabled } from '@/lib/privateGateClientFlag';

export function isCoachApiGateProbeRequired(): boolean {
  return isClientPrivateGateEnabled();
}

export function isOfflineForCoachApi(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}

/** Sync guess before the gate probe resolves — conservative when gate is on. */
export function coachApiReachableSync(): boolean {
  if (isOfflineForCoachApi()) return false;
  if (!isClientPrivateGateEnabled()) return true;
  return false;
}

export function coachApiReachableAfterGateProbe(cookieAccepted: boolean): boolean {
  if (isOfflineForCoachApi()) return false;
  if (!isClientPrivateGateEnabled()) return true;
  return cookieAccepted;
}

/** Same probe as private-access recovery — 403 means no gate cookie. */
export { confirmPrivateGateCookie };