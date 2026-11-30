'use client';
/**
 * Page: /coach — Mission Coach weekly plan
 * See: app/INDEX.md, src/page-components/INDEX.md
 */

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PillarPageShell } from '@/components/layout/PillarPageShell';
import { useHouseDesktopPreview } from '@/components/house/HouseDesktopRail';
import { ScreenDock } from '@/components/layout/ScreenDock';
import { WeekStrip } from '@/components/coach/WeekStrip';
import { CoachLogCite } from '@/components/coach/CoachLogCite';
import { CoachPlanSessionGrid } from '@/components/coach/CoachPlanSessionGrid';
import { AdjustSessionSheet } from '@/components/coach/AdjustSessionSheet';
import { CoachAdaptBanner } from '@/components/coach/CoachAdaptBanner';
import { CoachWeekChangePanel } from '@/components/coach/CoachWeekChangePanel';
import { CoachLoadBand } from '@/components/coach/CoachLoadBand';
import { MuscleBalanceMap } from '@/components/coach/MuscleBalanceMap';
import { CoachManageSheet } from '@/components/coach/CoachManageSheet';
import { UnlockButton } from '@/components/UnlockButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonCard } from '@/components/ui/Skeleton';
import { useCoachPlan } from '@/hooks/useCoachPlan';
import { ParqIntakeCard } from '@/components/coach/ParqIntakeCard';
import { CoachNextDayCite } from '@/components/coach/CoachNextDayCite';
import { summarizeWeekDose } from '@/lib/coach/weekDose';
import { nextDayFromLogs } from '@/lib/coach/nextDayFromLogs';
import { resolveCoachBossSessionId } from '@/lib/coach/resolveCoachBossSessionId';
import { isFreeBeta } from '@/lib/freeBeta';
import { useUnits } from '@/hooks/useUnits';
import { SessionTrainerCard } from '@/components/coach/SessionTrainerCard';
import { sessionTrainerSeedFromPlan } from '@/lib/coach/sessionTrainer';
import { loadCoachWeekChange } from '@/lib/coach/storage';

const CoachVoiceCard = dynamic(
  () => import('@/components/coach/CoachVoiceCard').then((m) => m.CoachVoiceCard),
  { ssr: false, loading: () => <SkeletonCard className="min-h-[6rem]" /> }
);

const CoachChatPanel = dynamic(
  () => import('@/components/coach/CoachChatPanel').then((m) => m.CoachChatPanel),
  { ssr: false, loading: () => <SkeletonCard className="min-h-[5rem]" /> }
);

const CoachLiveVoice = dynamic(
  () => import('@/components/coach/CoachLiveVoice').then((m) => m.CoachLiveVoice),
  { ssr: false, loading: () => <SkeletonCard className="min-h-[8rem]" /> }
);

type CoachPageProps = {
  /** From /coach?ask=<exerciseId> — form Q&A entry (Wave 9). */
  askExerciseId?: string;
};

export function CoachPage({ askExerciseId }: CoachPageProps = {}) {
  const { t } = useTranslation();
  const desktopPreview = useHouseDesktopPreview();
  const {
    plan,
    loading,
    premium,
    locked,
    todayOffset,
    weekStart,
    ctx,
    generate,
    needsParq,
    refreshParq,
    todaySession,
    adjustToday,
    swapSessionExercise,
    applyPlateauSwap,
    undoPlateauSwap,
  } = useCoachPlan();
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const weekChange = plan ? loadCoachWeekChange(plan) : null;
  const weekDose = plan ? summarizeWeekDose(plan) : null;
  const doseIntentKey =
    weekDose?.intent === 'strength'
      ? 'coachWeekDoseStrength'
      : weekDose?.intent === 'conditioning'
        ? 'coachWeekDoseConditioning'
        : weekDose?.intent === 'recovery'
          ? 'coachWeekDoseRecovery'
          : 'coachWeekDoseMixed';
  const doseIntentDefault =
    weekDose?.intent === 'strength'
      ? 'mostly strength'
      : weekDose?.intent === 'conditioning'
        ? 'conditioning focus'
        : weekDose?.intent === 'recovery'
          ? 'recovery-heavy'
          : 'mixed strength & recovery';

  const freeBeta = isFreeBeta();
  const units = useUnits();
  const trainerSeed = sessionTrainerSeedFromPlan(
    plan,
    todayOffset,
    units === 'imperial' ? 'lb' : 'kg'
  );
  const weekEyebrow = t('coachWeekEyebrow', { defaultValue: 'This week' });
  const nextDay = nextDayFromLogs({
    history: ctx.history,
    plan,
    now: { weekStart, dayOffset: todayOffset },
  });
  const bossId = plan ? resolveCoachBossSessionId(plan.sessions, todayOffset) : undefined;
  const hideNextDayStart =
    nextDay?.source === 'plan' && !!nextDay.planSessionId && nextDay.planSessionId === bossId;

  return (
    <PillarPageShell
      className="house-plan pb-24"
      icon={Sparkles}
      eyebrow={weekEyebrow}
      title={t('coachPageTitle', { defaultValue: 'Mission Coach' })}
      subtitle={t('coachPageSubtitle', {
        defaultValue:
          'Weekly plans from your workout logs alone — no wearable. Adapts when you miss or crush a session.',
      })}
    >
      {loading && <div className="house-empty" aria-busy="true" data-testid="coach-first-paint" />}

      {!loading && locked && plan && (
        <div className="space-y-4">
          <p className="text-sm font-semibold text-muted-foreground">{weekEyebrow}</p>
          <WeekStrip house weekStart={weekStart} sessions={plan.sessions} todayOffset={todayOffset} />
          <p className="text-sm text-muted-foreground text-center leading-relaxed">
            {t('coachLockedWeekSummary', {
              done: plan.sessions.filter((s) => s.status === 'done').length,
              total: plan.sessions.length,
              defaultValue: `${plan.sessions.filter((s) => s.status === 'done').length}/${plan.sessions.length} sessions logged last week`,
            })}
          </p>
        </div>
      )}

      {/* Free beta: never hard-lock Coach — offer a fresh week.
          Invite only in EmptyState; one red Generate lives in ScreenDock (1A). */}
      {!loading && locked && freeBeta && needsParq && (
        <ParqIntakeCard
          onDone={() => {
            refreshParq();
            generate();
          }}
        />
      )}
      {!loading && locked && freeBeta && !needsParq && (
        <>
          <EmptyState
            className="house-empty"
            icon={Sparkles}
            title={t('coachGenerateEmptyTitle', { defaultValue: 'No plan this week' })}
            description={t('coachFreeBetaNextWeek', {
              defaultValue: "From last week's logs.",
            })}
          />
          <ScreenDock>
            <div className="house-generate-dock">
              <p className="house-kicker">{weekEyebrow}</p>
              <p className="house-lede">
                {t('coachFreeBetaNextWeek', {
                  defaultValue: "From last week's logs.",
                })}
              </p>
              <button
                type="button"
                onClick={() => generate()}
                className="house-btn house-btn-primary primary-action min-h-[52px] w-full tap-target"
              >
                <span className="flex-1 text-start">
                  {t('coachGenerateWeek', { defaultValue: 'Generate this week' })}
                </span>
                <ChevronRight className="ms-auto h-5 w-5 shrink-0" aria-hidden />
              </button>
            </div>
          </ScreenDock>
        </>
      )}

      {!loading && locked && !freeBeta && (
        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="text-lg">
              {t('coachTasterLocked', { defaultValue: 'Your free week is complete' })}
            </CardTitle>
            <CardDescription className="leading-relaxed">
              {t('coachTasterLockedDesc', {
                defaultValue:
                  'You got one free Coach week. Super Bundle unlocks a new plan every Monday, on-demand regeneration, and readiness-aware intent.',
              })}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground border-2 border-border p-3 leading-relaxed">
              {t('coachTasterFatigueNote', {
                defaultValue:
                  'Premium also watches strain: when load runs high, later sessions ease up so you recover without quitting the week.',
              })}
            </p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {(['coachLockedBenefit1', 'coachLockedBenefit2', 'coachLockedBenefit3', 'coachLockedBenefit4'] as const).map(
                (key) => (
                  <li key={key} className="flex gap-2">
                    <span className="text-primary shrink-0">✓</span>
                    <span>{t(key)}</span>
                  </li>
                )
              )}
            </ul>
            <UnlockButton productId="super-bundle" planId="12mo" price="59" title="Super Bundle" isSubscription />
            <Button asChild variant="outline" className="w-full min-h-[44px] tap-target">
              <Link href="/bundle">{t('coachCompareBundle', { defaultValue: 'Compare Super Bundle' })}</Link>
            </Button>
            <p className="text-center text-xs text-muted-foreground leading-relaxed">
              {t('coachFreeCoreNote', {
                defaultValue: 'Workout logger, library, and Today stay free — premium funds the mission.',
              })}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Field manual 1A: EmptyState is invite only (outline CTAs demoted by design).
          Generate dock is house leftover — one filled action on /coach. */}
      {!loading && !plan && !locked && needsParq && (
        <ParqIntakeCard
          onDone={() => {
            refreshParq();
            generate();
          }}
        />
      )}
      {!loading && !plan && !locked && !needsParq && (
        <>
          <EmptyState
            className="house-empty"
            icon={Sparkles}
            title={t('coachGenerateEmptyTitle', { defaultValue: 'No plan this week' })}
            description={t('coachGenerateEmptyDesc', {
              defaultValue: 'From your logs. No wearable.',
            })}
          />
          <CoachNextDayCite cite={nextDay} plan={plan} hideStart={hideNextDayStart} />
          <ScreenDock>
            <div className="house-generate-dock">
              <p className="house-kicker">{weekEyebrow}</p>
              <p className="house-lede">
                {t('coachGenerateEmptyDesc', {
                  defaultValue: 'From your logs. No wearable.',
                })}
              </p>
              <button
                type="button"
                onClick={() => generate()}
                className="house-btn house-btn-primary primary-action min-h-[52px] w-full tap-target"
                data-testid="coach-generate-dock"
              >
                <span className="flex-1 text-start">
                  {t('coachGenerateWeek', { defaultValue: 'Generate this week' })}
                </span>
                <ChevronRight className="ms-auto h-5 w-5 shrink-0" aria-hidden />
              </button>
            </div>
          </ScreenDock>
        </>
      )}

      {plan && !locked && (
        <div className="space-y-5">
          <div>
            <WeekStrip house weekStart={weekStart} sessions={plan.sessions} todayOffset={todayOffset} />
            {weekDose && weekDose.sessionCount > 0 && (
              <p className="house-lede house-week-dose" data-testid="coach-week-dose">
                {t('coachWeekDose', {
                  count: weekDose.sessionCount,
                  intent: t(doseIntentKey, { defaultValue: doseIntentDefault }),
                  minutes: weekDose.estMinutes,
                  defaultValue: `This week’s dose: ${weekDose.sessionCount} sessions · ${doseIntentDefault} · ~${weekDose.estMinutes} min`,
                })}
              </p>
            )}
          </div>

          <CoachAdaptBanner
            plan={plan}
            compact
            todayOffset={todayOffset}
            rationaleHints={{
              loggedWorkoutCount: ctx.history.length,
              loadZone: ctx.loadZone ?? null,
            }}
            coachCtx={ctx}
            workoutHistory={ctx.history}
            onPlateauSwap={(from, to) => !!applyPlateauSwap(from, to)}
            onPlateauUndo={() => !!undoPlateauSwap()}
            onAdjustToday={
              todaySession && todaySession.status !== 'done'
                ? () => setAdjustOpen(true)
                : undefined
            }
          />

          <CoachPlanSessionGrid
            mode="sheet"
            showWeek={desktopPreview}
            sessions={plan.sessions}
            todayOffset={todayOffset}
            onAdjustToday={() => setAdjustOpen(true)}
            onSwapExercise={swapSessionExercise}
            rationaleHints={{
              loggedWorkoutCount: ctx.history.length,
              loadZone: ctx.loadZone ?? null,
            }}
            plan={plan}
            coachCtx={ctx}
            onPlateauSwap={(from, to) => !!applyPlateauSwap(from, to)}
            onPlateauUndo={() => !!undoPlateauSwap()}
          />
          <CoachNextDayCite cite={nextDay} plan={plan} hideStart={hideNextDayStart} />
          {weekChange && (
            <CoachWeekChangePanel change={weekChange} history={ctx.history} />
          )}
        </div>
      )}

      {!loading ? (
        <SessionTrainerCard surface="coach" seed={trainerSeed} />
      ) : null}

      {!loading ? (
        <CoachLiveVoice
          entitled={premium}
          readiness={ctx.bodyScores.readiness}
          strain={ctx.bodyScores.strain}
          recovery={ctx.bodyScores.recovery}
          todaySession={todaySession}
          className="mb-5"
        />
      ) : null}

      {plan && !locked && (
        <div className="space-y-5">
          {askExerciseId ? (
            <div id="coach-chat">
              <CoachChatPanel
                premium={premium}
                readiness={ctx.bodyScores.readiness}
                strain={ctx.bodyScores.strain}
                recovery={ctx.bodyScores.recovery}
                todaySession={todaySession}
                askExerciseId={askExerciseId}
              />
            </div>
          ) : null}

          <AdjustSessionSheet
            open={adjustOpen}
            onClose={() => setAdjustOpen(false)}
            onAdjust={(c) => {
              adjustToday(c);
            }}
          />

          <details className="house-card group">
            <summary
              className="house-show-all-door flex min-h-[44px] cursor-pointer list-none items-center px-4 py-3 [&::-webkit-details-marker]:hidden"
              data-testid="coach-show-all"
            >
              {t('todayShowAll', { defaultValue: 'Show all' })}
            </summary>
            <div className="house-show-all-body space-y-4 p-4">
              <CoachLogCite emphasis />
              <CoachAdaptBanner
                plan={plan}
                todayOffset={todayOffset}
                showWeekRationale
                rationaleHints={{
                  loggedWorkoutCount: ctx.history.length,
                  loadZone: ctx.loadZone ?? null,
                }}
                coachCtx={ctx}
                workoutHistory={ctx.history}
                onPlateauSwap={(from, to) => !!applyPlateauSwap(from, to)}
                onPlateauUndo={() => !!undoPlateauSwap()}
                onAdjustToday={
                  todaySession && todaySession.status !== 'done'
                    ? () => setAdjustOpen(true)
                    : undefined
                }
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="min-h-[44px] text-sm text-muted-foreground hover:text-foreground hover:underline"
                  onClick={() => setManageOpen(true)}
                >
                  {t('coachManageWeek', { defaultValue: 'Manage this week' })}
                </button>
                {todaySession && todaySession.status !== 'done' && !adjustOpen ? (
                  <button
                    type="button"
                    className="min-h-[44px] text-sm text-muted-foreground hover:underline"
                    onClick={() => setAdjustOpen(true)}
                  >
                    {t('coachAdjustToday', { defaultValue: 'Adjust today' })}
                  </button>
                ) : null}
              </div>
              <CoachManageSheet
                open={manageOpen}
                onClose={() => setManageOpen(false)}
                canAdjustToday={!!todaySession && todaySession.status !== 'done'}
                onAdjustToday={() => setAdjustOpen(true)}
                canRegenerate={premium}
                onRegenerate={() => generate()}
              />
              <CoachNextDayCite cite={nextDay} plan={plan} hideStart={hideNextDayStart} />
              <CoachPlanSessionGrid
                mode="week"
                sessions={plan.sessions}
                todayOffset={todayOffset}
                onAdjustToday={() => setAdjustOpen(true)}
                onSwapExercise={swapSessionExercise}
                rationaleHints={{
                  loggedWorkoutCount: ctx.history.length,
                  loadZone: ctx.loadZone ?? null,
                }}
                plan={plan}
                coachCtx={ctx}
                onPlateauSwap={(from, to) => !!applyPlateauSwap(from, to)}
                onPlateauUndo={() => !!undoPlateauSwap()}
              />
              <CoachVoiceCard plan={plan} bodyScores={ctx.bodyScores} premium={premium} />
              <CoachLoadBand />
              {!askExerciseId ? (
                <div id="coach-chat">
                  <CoachChatPanel
                    premium={premium}
                    readiness={ctx.bodyScores.readiness}
                    strain={ctx.bodyScores.strain}
                    recovery={ctx.bodyScores.recovery}
                    todaySession={todaySession}
                  />
                </div>
              ) : null}
              {todaySession ? (
                <p className="text-xs text-center text-muted-foreground">
                  <Link
                    href="/log"
                    className="text-primary hover:underline min-h-[44px] inline-flex items-center tap-target"
                  >
                    {t('navToday', { defaultValue: 'Today' })}
                  </Link>
                </p>
              ) : null}
            </div>
          </details>
        </div>
      )}

      {!loading ? <MuscleBalanceMap /> : null}
    </PillarPageShell>
  );
}
