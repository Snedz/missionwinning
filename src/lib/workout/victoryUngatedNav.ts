/**
 * Victory "Next" stays on gate-public wedge routes when PRIVATE_MODE is on.
 * Free loggers finish on `/active` without a 307 to `/private`.
 */

import { isPrivateGatePublicPath } from '@/lib/publicRoutes';
import type { VictoryNextAction } from '@/lib/workout/workoutVictory';
import type { VictorySecondaryLink } from '@/lib/workout/victorySecondaryLinks';

function hrefPath(href: string): string {
  const raw = href.trim().split(/[?#]/)[0] ?? '';
  if (!raw) return '/';
  return raw.length > 1 && raw.endsWith('/') ? raw.slice(0, -1) : raw;
}

export function isVictoryHrefPublicWhileGated(href: string): boolean {
  return isPrivateGatePublicPath(hrefPath(href));
}

export function coerceVictoryNextActionForPublicLogger(
  action: VictoryNextAction
): VictoryNextAction {
  if (isVictoryHrefPublicWhileGated(action.href)) return action;
  return {
    href: '/log',
    labelKey: 'victoryNextTodayPublic',
    defaultLabel: 'Back to Today',
    reasonKey: 'victoryNextTodayPublicReason',
    defaultReason:
      'Session saved on this device. Today is the free path while the gate is up.',
  };
}

export function filterVictorySecondaryLinksForPublicLogger(
  links: readonly VictorySecondaryLink[]
): VictorySecondaryLink[] {
  return links.filter((link) => isVictoryHrefPublicWhileGated(link.href));
}

/** Coerce Victory Next when the public gate is on or coach APIs are unreachable (403). */
export function shouldCoerceVictoryNavForPublicLogger(input: {
  clientPrivateGateEnabled: boolean;
  coachApiReachable: boolean;
}): boolean {
  return input.clientPrivateGateEnabled || !input.coachApiReachable;
}