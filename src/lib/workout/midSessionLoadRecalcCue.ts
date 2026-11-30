import type { MwTranslateFn } from '@/i18n/mwTranslateFn';
import type { MidLoadRecalcCue } from '@/lib/workout/midSessionLoadRecalc';
import { formatSetLoadLine } from '@/lib/workout/bodyweightLoad';

export function formatMidLoadRecalcCue(
  cue: MidLoadRecalcCue,
  unitLabel: string,
  t: MwTranslateFn
): string {
  if (cue.reverted) {
    return t('activeMidLoadRecalcReverted', {
      defaultValue: 'Back to Coach load — rep targets restored.',
    });
  }
  const anchorLine = formatSetLoadLine({
    reps: cue.anchorReps,
    weight: cue.anchorWeight,
    unitLabel,
    bodyweightLabel: 'BW',
    plusLoad: false,
  });
  const nextLine = formatSetLoadLine({
    reps: cue.adjustedReps,
    weight: cue.newWeight,
    unitLabel,
    bodyweightLabel: 'BW',
    plusLoad: false,
  });
  if (cue.newWeight < cue.anchorWeight - 0.01) {
    return t('activeMidLoadRecalcLighter', {
      defaultValue:
        '{{newLine}} matches Coach stimulus (was {{anchorLine}}). Remaining targets updated.',
      anchorLine,
      newLine: nextLine,
    });
  }
  return t('activeMidLoadRecalcHeavier', {
    defaultValue:
      '{{newLine}} matches Coach stimulus (was {{anchorLine}}). Remaining targets updated.',
    anchorLine,
    newLine: nextLine,
  });
}