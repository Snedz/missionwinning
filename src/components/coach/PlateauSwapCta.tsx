'use client';

/**
 * One-tap plateau swap — applies a equipment-safe equivalent across the open week plan.
 */

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getExerciseById } from '@/data/exercises';
import {
  canUndoPlateauSwap,
  listPlateauSwapCandidates,
  openSessionOffersPlateauSwap,
  pickPlateauSwapPrimary,
  plateauSwapAnchorExerciseId,
} from '@/lib/coach/plateauSwap';
import type { CoachContext, CoachPlan } from '@/lib/coach/types';
import { track } from '@/lib/analytics';

type Props = {
  plan: CoachPlan;
  ctx: CoachContext;
  exerciseId?: string;
  compact?: boolean;
  onApply: (fromExerciseId: string, toExerciseId: string) => boolean;
  onUndo?: () => boolean;
};

export function PlateauSwapCta({ plan, ctx, exerciseId, compact, onApply, onUndo }: Props) {
  const { t } = useTranslation();

  const anchorId = exerciseId ?? plateauSwapAnchorExerciseId(plan) ?? '';
  const history = ctx.history;

  const primary = useMemo(() => {
    if (!anchorId || !openSessionOffersPlateauSwap(plan, history, anchorId)) return null;
    return pickPlateauSwapPrimary(anchorId, plan.equipmentProfile, ctx.homeGymKit);
  }, [anchorId, plan, history, ctx.homeGymKit]);

  const undoable = canUndoPlateauSwap(plan);
  const fromName =
    getExerciseById(anchorId)?.name ?? anchorId.replace(/-/g, ' ');

  if (!primary && !undoable) return null;

  const apply = () => {
    if (!primary || !anchorId) return;
    if (
      !listPlateauSwapCandidates(anchorId, plan.equipmentProfile, ctx.homeGymKit).some(
        (e) => e.id === primary.id
      )
    ) {
      return;
    }
    const ok = onApply(anchorId, primary.id);
    if (ok) {
      track('coach_plateau_swap_applied', {
        from: anchorId,
        to: primary.id,
        compact: !!compact,
      });
    }
  };

  const undo = () => {
    if (!onUndo) return;
    const ok = onUndo();
    if (ok) track('coach_plateau_swap_undo', { from: anchorId });
  };

  return (
    <div
      className={compact ? 'mt-2 flex flex-col gap-2' : 'mt-3 flex flex-col gap-2'}
      data-testid="plateau-swap-cta"
    >
      {primary ? (
        <button
          type="button"
          className="house-btn house-btn-ghost min-h-[44px] w-full tap-target"
          onClick={apply}
        >
          {t('coachPlateauSwapOneTap', {
            from: fromName,
            to: primary.name,
            defaultValue: 'Swap {{from}} → {{to}}',
          })}
        </button>
      ) : null}
      {undoable && onUndo ? (
        <button
          type="button"
          className="house-btn house-btn-ghost min-h-[44px] w-full tap-target"
          data-testid="plateau-swap-undo"
          onClick={undo}
        >
          {t('coachPlateauSwapUndo', { defaultValue: 'Undo last swap' })}
        </button>
      ) : null}
    </div>
  );
}