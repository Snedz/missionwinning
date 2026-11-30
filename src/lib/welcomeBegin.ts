/**
 * I-Day cold door — one tap from `/welcome` into the free logger.
 *
 * Kept out of the page component so route/e2e guards can pin behaviour without
 * mounting React. Hard navigation is the default: soft `router.push` from a
 * gate-public page was the Beta Field repro for a dead primary control when
 * client routing stalled.
 */
import {
  completeIDay,
  markIDayStarted,
  markMissionAccepted,
} from '@/lib/missionJourney';
import { track } from '@/lib/analytics';
import { scheduleJourneyPush } from '@/lib/journeySync';
import {
  defaultDaysPerWeek,
  saveDaysPerWeek,
} from '@/lib/coach/schedulePrefs';
import { seedHomeGymKitIfUnset } from '@/lib/workout/homeGymKit';
import { writeRaw } from '@/lib/storage/safeStorage';
import { STORAGE_KEYS } from '@/lib/storage/keys';
import { isClientPrivateGateEnabled } from '@/lib/privateGateClientFlag';
import { navigateAfterPrivateGateUnlock } from '@/lib/privateGateNavigate';
import { idayFinishPath } from '@/lib/idayFinishPath';
import { activeSessionHasLoggedWorkFromStorage } from '@/lib/workout/activeWorkoutFromStorage';

export type WelcomeBeginProfile = {
  experience: string;
  equipment: string;
  primaryGoal: string;
};

export function welcomeBeginDestination(opts: {
  isEdit: boolean;
  hasLoggedWork?: boolean;
}): '/profile' | '/active' | '/log' {
  const hasLoggedWork = opts.hasLoggedWork ?? activeSessionHasLoggedWorkFromStorage();
  return idayFinishPath({
    isEdit: opts.isEdit,
    hasLoggedWork,
    gateOn: isClientPrivateGateEnabled(),
  });
}

function saveWelcomeProfileFields(profile: WelcomeBeginProfile): void {
  writeRaw(STORAGE_KEYS.experience, profile.experience);
  writeRaw(STORAGE_KEYS.equipment, profile.equipment);
  writeRaw(STORAGE_KEYS.primaryGoal, profile.primaryGoal);
  writeRaw(STORAGE_KEYS.goals, profile.primaryGoal);
  seedHomeGymKitIfUnset(profile.equipment);
  saveDaysPerWeek(defaultDaysPerWeek(profile.experience));
  scheduleJourneyPush();
}

/**
 * Complete I-Day for a cookieless visitor and enter the logger flow.
 */
export function runWelcomeBegin(opts: {
  isEdit: boolean;
  profile: WelcomeBeginProfile;
  /** Client transition when persistence failed — keeps in-memory safeStorage across navigation. */
  softNavigate: (path: string) => void;
}): void {
  if (typeof window === 'undefined') return;

  const profile = opts.profile;

  if (opts.isEdit) {
    saveWelcomeProfileFields(profile);
    navigateAfterPrivateGateUnlock('/profile', (path) => window.location.assign(path));
    return;
  }

  markIDayStarted();
  markMissionAccepted();
  track('iday_started');
  track('iday_mission_accepted');

  saveWelcomeProfileFields(profile);
  const persisted = completeIDay(profile);
  if (persisted) track('iday_completed', { experience: profile.experience, equipment: profile.equipment });

  const dest = welcomeBeginDestination({ isEdit: false });
  if (persisted) {
    navigateAfterPrivateGateUnlock(dest, (path) => window.location.assign(path));
  } else {
    navigateAfterPrivateGateUnlock(dest, opts.softNavigate);
  }
}