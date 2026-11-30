/** Mission Coach UI copy — merged into i18n `common` namespace. */

type CoachStrings = {
  coachPageTitle: string;
  coachPageSubtitle: string;
  /** `.766` — the log fact a Coach line stands on, and the no-logs admission. */
  coachCiteFromLog: string;
  coachCiteNoLogs: string;
  coachWeekEyebrow: string;
  coachGenerateWeek: string;
  coachGenerateWeekHint: string;
  coachRegenerate: string;
  coachRegenerateConfirm: string;
  coachStartSession: string;
  /** Today hero title when the primary CTA loads today's coach session (not freestyle). */
  coachPlanHeroTitle: string;
  /** Today hero body: honest that this is the plan, not Just Go. */
  coachPlanHeroDesc: string;
  coachViewPlan: string;
  coachTodayMission: string;
  coachWeekOverview: string;
  coachAdaptHeadline: string;
  coachAdaptMissedNote: string;
  coachAdaptSwappedNote: string;
  coachAdaptLoggedNote: string;
  coachAdaptRevisionNote: string;
  /** Why panel: today's prescription rationales (`.287`). */
  coachWhyTodayEyebrow: string;
  /** `.693` — log-cited why-this-week / adapt rationale (inputs · rule · effect). */
  coachWhyWeekEyebrow: string;
  /** `.699` — log-cited why-this-session (boss card; inputs · rule · effect). */
  coachWhySessionEyebrow: string;
  coachRationaleInputLabel: string;
  coachRationaleRuleLabel: string;
  coachRationaleEffectLabel: string;
  coachRationaleMissedInput: string;
  coachRationaleMissedRule: string;
  coachRationaleMissedEffect: string;
  coachRationaleMissedCompact: string;
  coachRationaleSwapInput: string;
  coachRationaleSwapRule: string;
  coachRationaleSwapEffect: string;
  coachRationaleSwapCompact: string;
  coachRationaleLoggedInput: string;
  coachRationaleLoggedRule: string;
  coachRationaleLoggedEffect: string;
  coachRationaleLoggedCompact: string;
  coachRationaleDeloadInput: string;
  coachRationaleDeloadRule: string;
  coachRationaleDeloadEffect: string;
  coachRationaleDeloadCompact: string;
  coachRationalePlateauInput: string;
  coachRationalePlateauRule: string;
  coachRationalePlateauEffect: string;
  coachRationalePlateauCompact: string;
  coachRationaleSteadyInput: string;
  coachRationaleSteadyRule: string;
  coachRationaleSteadyEffect: string;
  coachRationaleSteadyCompact: string;
  coachRationaleLoadUpInput: string;
  coachRationaleLoadUpRule: string;
  coachRationaleLoadUpEffect: string;
  coachRationaleLoadUpCompact: string;
  coachRationaleHoldInput: string;
  coachRationaleHoldRule: string;
  coachRationaleHoldEffect: string;
  coachRationaleHoldCompact: string;
  coachRationaleGenerateInput: string;
  coachRationaleGenerateInputFresh: string;
  coachRationaleGenerateRule: string;
  coachRationaleGenerateEffect: string;
  coachRationaleGenerateCompact: string;
  coachRationaleGenerateCompactFresh: string;
  /** `.699` — session-scoped rationale stories (F-012 / F-002-session). */
  coachSessionRationaleSwapInput: string;
  coachSessionRationaleSwapRule: string;
  coachSessionRationaleSwapEffect: string;
  coachSessionRationaleSwapCompact: string;
  coachSessionRationaleDeloadInput: string;
  coachSessionRationaleDeloadRule: string;
  coachSessionRationaleDeloadEffect: string;
  coachSessionRationaleDeloadCompact: string;
  coachSessionRationalePlateauInput: string;
  coachSessionRationalePlateauRule: string;
  coachSessionRationalePlateauEffect: string;
  coachSessionRationalePlateauCompact: string;
  coachSessionRationaleSteadyInput: string;
  coachSessionRationaleSteadyRule: string;
  coachSessionRationaleSteadyEffect: string;
  coachSessionRationaleSteadyCompact: string;
  coachSessionRationaleLoadUpInput: string;
  coachSessionRationaleLoadUpRule: string;
  coachSessionRationaleLoadUpEffect: string;
  coachSessionRationaleLoadUpCompact: string;
  coachSessionRationaleRepInput: string;
  coachSessionRationaleRepRule: string;
  coachSessionRationaleRepEffect: string;
  coachSessionRationaleRepCompact: string;
  coachSessionRationaleBwInput: string;
  coachSessionRationaleBwRule: string;
  coachSessionRationaleBwEffect: string;
  coachSessionRationaleBwCompact: string;
  coachSessionRationaleConservativeInput: string;
  coachSessionRationaleConservativeRule: string;
  coachSessionRationaleConservativeEffect: string;
  coachSessionRationaleConservativeCompact: string;
  coachSessionRationaleHoldInput: string;
  coachSessionRationaleHoldRule: string;
  coachSessionRationaleHoldEffect: string;
  coachSessionRationaleHoldCompact: string;
  coachSessionRationaleRecoveryInput: string;
  coachSessionRationaleRecoveryRule: string;
  coachSessionRationaleRecoveryEffect: string;
  coachSessionRationaleRecoveryCompact: string;
  coachSessionRationaleFocusInput: string;
  coachSessionRationaleFocusRule: string;
  coachSessionRationaleFocusEffect: string;
  coachSessionRationaleFocusCompact: string;
  /** `.932` — honest empty when the athlete opted into Coach with no logs. */
  coachSessionRationaleEmptyInput: string;
  coachSessionRationaleEmptyRule: string;
  coachSessionRationaleEmptyEffect: string;
  coachSessionRationaleEmptyCompact: string;
  coachAdaptKeepVersion: string;
  coachWeekDose: string;
  coachWeekDoseStrength: string;
  coachWeekDoseConditioning: string;
  coachWeekDoseRecovery: string;
  coachWeekDoseMixed: string;
  coachChangeTitle: string;
  coachChangeRebuild: string;
  coachChangeAdapt: string;
  coachChangeScheduleList: string;
  coachChangeMoved: string;
  coachChangeAdded: string;
  coachChangeCompleted: string;
  coachChangeMissed: string;
  coachChangeDropped: string;
  coachChangePrescriptions: string;
  coachChangeBefore: string;
  coachChangeAfter: string;
  coachChangeTarget: string;
  coachChangeUnset: string;
  coachChangeSavedSet: string;
  coachAdaptReentryLead: string;
  coachAdaptJustGo: string;
  coachAdaptLighterWeek: string;
  /** `.945` — planned-day miss prompt (Today + Coach). Shame-free. */
  plannedMissLine: string;
  plannedMissDoNow: string;
  plannedMissSkip: string;
  plannedMissSlide: string;
  coachNoSessionToday: string;
  coachRestDay: string;
  coachDaysPerWeek: string;
  coachVoiceTitle: string;
  coachVoiceLoading: string;
  coachVoiceError: string;
  coachVoiceOffline: string;
  coachVoiceErrorDesc: string;
  coachVoiceListen: string;
  coachVoiceListenAria: string;
  coachVoiceStop: string;
  coachVoiceStopAria: string;
  /** `.608` — the load band. `coachLoadUnmeasured*` is the honest pre-evidence state. */
  coachLoadTitle: string;
  coachLoadUnmeasured: string;
  coachLoadUnmeasuredBody: string;
  coachLoadBody: string;
  coachLoadDisclaimer: string;
  coachLoadZoneLight: string;
  coachLoadZoneSteady: string;
  coachLoadZoneHigh: string;
  coachTasterLocked: string;
  coachTasterLockedDesc: string;
  coachTasterFatigueNote: string;
  coachTasterDesc: string;
  coachCompareBundle: string;
  coachUnlockBundle: string;
  coachViewLockedPlan: string;
  coachLockedWeekSummary: string;
  coachLockedBenefit1: string;
  coachLockedBenefit2: string;
  coachLockedBenefit3: string;
  coachLockedBenefit4: string;
  coachFreeCoreNote: string;
  coachWhyLoadUp: string;
  coachWhyRepProgress: string;
  coachWhyHold: string;
  coachWhyHoldHard: string;
  /**
   * `.252` — restored. Both are emitted by the engine (`loadGuard.ts:42`,
   * `progression.ts:173`) and had **no entry here at all**, so
   * `PlanExerciseLine`'s `i18n.exists(whyKey) ? t(whyKey) : ''` rendered an
   * empty line for a steady week and a plateau deload, in every language. The
   * stale `public/locales/en/coach.json` still carried the copy, which is where
   * these strings come from.
   */
  coachWhySteadyWeek: string;
  coachWhyPlateauDeload: string;
  coachPlateauSwapOneTap: string;
  coachPlateauSwapUndo: string;
  coachWhyDeload: string;
  coachWhyRecovery: string;
  coachWhyBodyweightReps: string;
  coachFindWorkingWeight: string;
  coachSessionDone: string;
  coachSessionMissed: string;
  coachSessionSwapped: string;
  coachEstMinutes: string;
  coachVoiceDefault: string;
  coachVoiceDeload: string;
  coachVoiceRecovery: string;
  coachVoiceHighVolume: string;
  coachWhyConservative: string;
  coachAdjustTitle: string;
  coachAdjustToday: string;
  coachAdjust20: string;
  coachAdjust30: string;
  coachAdjustBodyweight: string;
  coachAdjustHurts: string;
  coachAdjustNoteTime: string;
  coachAdjustNoteEquipment: string;
  coachAdjustNoteAvoid: string;
  coachAdjustClose: string;
  coachChatTitle: string;
  coachChatPlaceholder: string;
  coachChatSend: string;
  coachChatLockedTitle: string;
  coachChatLockedDesc: string;
  coachChatOffline: string;
  coachChatOpen: string;
  /** D12 — manage-week sheet */
  coachManageWeek: string;
  coachMoreDepth: string;
  coachChangeSchedule: string;
  coachAskCoach: string;
  coachScheduleRemapNote: string;
  coachRemapThisWeek: string;
  coachRegenerateWeekPlan: string;
  coachPreferredDays: string;
  coachPreferredDaysUsed: string;
  coachPreferredDaysSpread: string;
  coachGenerateEmptyTitle: string;
  coachNoSessionsLeftThisWeek: string;
  coachFreeBetaNextWeek: string;
  coachGenerateEmptyDesc: string;
  coachManageCancel: string;
  coachManageBack: string;
  /** Kaizen Loop 3 M1 — Adjust/chat/today (.301) */
  coachAdjustAppliedTime: string;
  coachAdjustAppliedEquipment: string;
  coachAdjustAppliedAvoid: string;
  coachAdjustAppliedReadiness: string;
  coachAdjustAppliedTitle: string;
  coachAdjustGroupTime: string;
  coachAdjustGroupGear: string;
  coachAdjustGroupHurt: string;
  coachAdjustMinutes: string;
  coachAdjustPickArea: string;
  coachFreeFormTitle: string;
  coachFreeFormFallback: string;
  coachFreeFormChatHintFree: string;
  coachFreeFormChatHint: string;
  coachChatSoftTip: string;
  coachChatAskFormPrefill: string;
  coachChatRateLimited: string;
  coachChatUnauthorized: string;
  coachChatPremium: string;
  coachChatError: string;
  coachChatBrowserOffline: string;
  coachChatQuota: string;
  coachChatStopped: string;
  coachChatStop: string;
  coachChatMic: string;
  coachChatMicAria: string;
  coachChatMicListening: string;
  coachChatMicStopAria: string;
  coachChatListenReply: string;
  coachChatListenReplyAria: string;
  coachChatStopReplyAria: string;
  coachLiveTitle: string;
  coachLiveLead: string;
  coachLiveReady: string;
  coachLiveListening: string;
  coachLiveThinking: string;
  coachLiveSpeaking: string;
  coachLiveTalk: string;
  coachLiveEnd: string;
  coachLiveOffline: string;
  coachLiveTalkAria: string;
  coachLiveListeningAria: string;
  coachLiveEndAria: string;
  coachLiveNoMic: string;
  coachTodayBandHigh: string;
  coachTodayBandLight: string;
  coachTodayBandSteady: string;
  coachTodayMoreExercises: string;
  coachSessionMobility: string;
  /** House week strip — a word per day, not a glyph or a dash. */
  coachWeekRest: string;
  coachWeekLift: string;
  coachWeekCondition: string;
  coachAiBadge: string;
  coachLoading: string;
  coachWeekDiffHeadlineOne: string;
  coachWeekDiffHeadlineMany: string;
  /** Anterior/posterior session frequency on /coach. */
  coachMuscleBalanceTitle: string;
  coachMuscleBalanceLead: string;
  coachMuscleBalanceEmpty: string;
  coachMuscleBalanceSessions: string;
  /** `.1123` — the personal-trainer card rows (Next set / Form / Plan). */
  sessionTrainerKicker: string;
  sessionTrainerNoSet: string;
  sessionTrainerLineCue: string;
  sessionTrainerLine: string;
  sessionTrainerLineName: string;
  sessionTrainerNext: string;
  sessionTrainerForm: string;
  sessionTrainerNoCue: string;
  sessionTrainerPlan: string;
  sessionTrainerNoPlan: string;
  sessionTrainerLibrary: string;
};

const en: CoachStrings = {
  coachPageTitle: 'Mission Coach',
  coachPageSubtitle:
    'Weekly plans from your workout logs alone — no wearable. Adapts when you miss or crush a session.',
  coachCiteFromLog: 'From your log: {{fact}}',
  coachCiteNoLogs:
    'No sets logged yet — log one and Coach builds the week from it.',
  coachLoadTitle: 'Training load',
  coachLoadUnmeasured: 'Not enough history yet',
  coachLoadUnmeasuredBody:
    'Keep logging — about {{days}} more days of training and this compares your last week against your own baseline.',
  coachLoadBody:
    'Last week against your 4-week baseline: {{ratio}}×. Built from your logged sets — no wearable involved.',
  coachLoadDisclaimer:
    'A description of your recent workload, not a medical or recovery reading.',
  coachLoadZoneLight: 'Lighter than your recent normal',
  coachLoadZoneSteady: 'In line with your recent normal',
  coachLoadZoneHigh: 'Above your recent normal',
  coachWeekEyebrow: "THIS WEEK'S MISSION",
  coachGenerateWeek: 'Generate this week',
  coachGenerateWeekHint: 'Generate a weekly plan from your logs — no wearable required.',
  coachRegenerate: 'Regenerate week',
  coachRegenerateConfirm: 'Tap again to confirm',
  coachStartSession: 'Start this session',
  coachPlanHeroTitle: '{{name}}',
  coachPlanHeroDesc:
    "Today's planned session from Mission Coach — not freestyle Just Go.",
  coachViewPlan: 'View full week',
  coachTodayMission: 'Mission Coach · adapts from logs',
  coachWeekOverview: 'Mission Coach · this week',
  coachAdaptHeadline: 'Adapted from your logs — no wearable needed',
  coachAdaptMissedNote:
    'Life happened — {{count}} session(s) missed. Remaining days are re-spread so the week still fits. No shame; just continue.',
  coachAdaptSwappedNote:
    '{{count}} day(s) swapped to recovery from readiness / strain — from logs, not a wearable.',
  coachAdaptLoggedNote:
    'Week updated from workouts you already logged — plan revision bumped, no wearable required.',
  coachAdaptRevisionNote:
    'Plan revision {{rev}} — week reshaped from workout history alone.',
  coachWhyTodayEyebrow: "Why today's plan",
  coachWhyWeekEyebrow: 'Why this week — from your logs',
  coachWhySessionEyebrow: 'Why this session — from your logs',
  coachRationaleInputLabel: 'From your logs',
  coachRationaleRuleLabel: 'Rule applied',
  coachRationaleEffectLabel: 'Expected effect',
  coachRationaleMissedInput:
    'Missed {{days}} ({{count}} session(s)) in your plan log — past days with no finish.',
  coachRationaleMissedRule: 'Missed-day re-spread — remaining days still fit the week.',
  coachRationaleMissedEffect:
    'Later sessions keep their focus; the calendar shifts forward. No shame; just continue.',
  coachRationaleMissedCompact:
    'Missed {{days}} in your logs → re-spread remaining days → week still fits.',
  coachRationaleSwapInput:
    'Readiness / strain from your logs flagged {{days}} for a lighter day.',
  coachRationaleSwapRule:
    'Readiness recovery swap — strength day becomes recovery when readiness is low.',
  coachRationaleSwapEffect: 'That day is recovery / mobility — keep quality high, strain low.',
  coachRationaleSwapCompact:
    '{{days}}: readiness from logs → recovery swap → lighter day, same week.',
  coachRationaleLoggedInput:
    '{{count}} session(s) already finished in your workout log this week.',
  coachRationaleLoggedRule: 'Log match — finished workouts mark plan days done (no wearable).',
  coachRationaleLoggedEffect:
    'Week revision updated from what you logged; remaining days stay on mission.',
  coachRationaleLoggedCompact:
    '{{count}} logged → plan marked done → week updated from history alone.',
  coachRationaleDeloadInput:
    'Recent sets in your logs called for recovery (hard RPE / stall signals).',
  coachRationaleDeloadRule: 'Deload progression — lighter load, same movement patterns.',
  coachRationaleDeloadEffect:
    'Working sets stay patterned but lighter so you rebuild from a solid base.',
  coachRationaleDeloadCompact:
    'Logs showed recovery need → deload rule → lighter load, same patterns.',
  coachRationalePlateauInput: 'No new best in roughly a month across your logged sets.',
  coachRationalePlateauRule: 'Plateau deload — step back to rebuild.',
  coachRationalePlateauEffect: 'Lighter week so progress can restart from quality reps.',
  coachRationalePlateauCompact:
    'No recent best in logs → plateau deload → lighter rebuild week.',
  coachRationaleSteadyInput: 'Your last week of logs is heavier than your month (load band).',
  coachRationaleSteadyRule: 'Load guard — hold the rise; never auto-deload from the band alone.',
  coachRationaleSteadyEffect: 'Intensity held steady — clean reps over chasing fatigue.',
  coachRationaleSteadyCompact: 'Heavy recent week in logs → hold rise → intensity stays put.',
  coachRationaleLoadUpInput:
    'Last logged session felt manageable — room for a small load bump.',
  coachRationaleLoadUpRule: 'Load progression — small bump from easy recent sets.',
  coachRationaleLoadUpEffect: 'Working weight steps up slightly on the main lifts.',
  coachRationaleLoadUpCompact:
    'Easy recent sets in logs → load-up → small weight bump.',
  coachRationaleHoldInput: 'Recent logged sets are still settling at this load.',
  coachRationaleHoldRule: 'Hold load — quality over ego until reps feel solid.',
  coachRationaleHoldEffect: 'Same working weight; focus on crisp reps and full sets.',
  coachRationaleHoldCompact:
    'Logs say consolidate → hold load → same weight, better quality.',
  coachRationaleGenerateInput:
    '{{count}} workout(s) in your log · {{days}} training days · {{gear}}.',
  coachRationaleGenerateInputFresh:
    '{{days}} training days · {{gear}} — week shaped from your schedule and gear (clean start).',
  coachRationaleGenerateRule:
    'Weekly generate — split and sessions from logs and gear, not a wearable.',
  coachRationaleGenerateEffect:
    '{{sessions}} sessions on the calendar — miss or crush a day and the plan flexes.',
  coachRationaleGenerateCompact:
    '{{count}} logged workouts → weekly generate → {{sessions}} sessions this week.',
  coachRationaleGenerateCompactFresh:
    '{{days}} days · {{gear}} → weekly generate → {{sessions}} sessions this week.',
  coachSessionRationaleSwapInput:
    'Readiness / strain from your recent logs flagged today for a lighter day.',
  coachSessionRationaleSwapRule:
    'Recovery session — mobility and activation instead of a heavy strength day.',
  coachSessionRationaleSwapEffect:
    'Keep quality high and strain low — earn tomorrow’s strength work.',
  coachSessionRationaleSwapCompact:
    'Readiness from logs → recovery session → lighter day, same mission.',
  coachSessionRationaleDeloadInput:
    'Recent sets in your logs called for recovery (hard RPE / stall).',
  coachSessionRationaleDeloadRule: 'Deload session — lighter load, same movement patterns.',
  coachSessionRationaleDeloadEffect:
    'Working sets stay patterned but lighter so you rebuild cleanly.',
  coachSessionRationaleDeloadCompact:
    'Logs showed recovery need → deload session → lighter load, same patterns.',
  coachSessionRationalePlateauInput: 'No new best in roughly a month across your logged sets.',
  coachSessionRationalePlateauRule: 'Plateau deload session — step back to rebuild.',
  coachSessionRationalePlateauEffect:
    'Lighter work today so progress can restart from quality reps.',
  coachSessionRationalePlateauCompact:
    'No recent best in logs → plateau deload → lighter rebuild session.',
  coachSessionRationaleSteadyInput:
    'Your last week of logs is heavier than your month (load band).',
  coachSessionRationaleSteadyRule:
    'Load guard — hold the rise this session; never auto-deload from the band alone.',
  coachSessionRationaleSteadyEffect: 'Intensity held steady — clean reps over chasing fatigue.',
  coachSessionRationaleSteadyCompact:
    'Heavy recent week in logs → hold rise → intensity stays put today.',
  coachSessionRationaleLoadUpInput:
    'Last logged session felt manageable — room for a small load bump.',
  coachSessionRationaleLoadUpRule: 'Load progression — small bump from easy recent sets.',
  coachSessionRationaleLoadUpEffect:
    'Working weight steps up slightly on the main lifts this session.',
  coachSessionRationaleLoadUpCompact:
    'Easy recent sets in logs → load-up → small weight bump today.',
  coachSessionRationaleRepInput:
    'Recent logged sets left room to build reps before adding weight.',
  coachSessionRationaleRepRule: 'Rep progression — earn the next weight with solid reps.',
  coachSessionRationaleRepEffect: 'More reps at the same load until the set challenges you.',
  coachSessionRationaleRepCompact:
    'Easy recent sets in logs → rep progress → build reps before load.',
  coachSessionRationaleBwInput:
    'Bodyweight work in your logs still has room to grow via reps.',
  coachSessionRationaleBwRule: 'Rep progression — add reps until the set feels challenging.',
  coachSessionRationaleBwEffect:
    'More quality reps today; load stays bodyweight until reps earn it.',
  coachSessionRationaleBwCompact:
    'Bodyweight logs → rep progress → more reps, same pattern.',
  coachSessionRationaleConservativeInput:
    'You asked to avoid a movement — this session stays conservative.',
  coachSessionRationaleConservativeRule: 'Adjust-today conservative load — quality over ego.',
  coachSessionRationaleConservativeEffect:
    'Safer loads and patterns so you can still train without the avoided work.',
  coachSessionRationaleConservativeCompact:
    'Avoid adjustment → conservative session → quality over ego.',
  coachSessionRationaleHoldInput: 'Recent logged sets are still settling at this load.',
  coachSessionRationaleHoldRule: 'Hold load — quality over ego until reps feel solid.',
  coachSessionRationaleHoldEffect:
    'Same working weight this session; focus on crisp reps and full sets.',
  coachSessionRationaleHoldCompact:
    'Logs say consolidate → hold load → same weight, better quality.',
  coachSessionRationaleRecoveryInput:
    'Your plan put recovery / mobility here from schedule and logs.',
  coachSessionRationaleRecoveryRule:
    'Recovery session — mobility and activation for better training.',
  coachSessionRationaleRecoveryEffect:
    'Move well today; keep strain low so strength days stay productive.',
  coachSessionRationaleRecoveryCompact:
    'Schedule + logs → recovery session → mobility, low strain.',
  coachSessionRationaleFocusInput:
    '{{count}} workout(s) in your log · next up: {{focus}} ({{kind}}).',
  coachSessionRationaleFocusRule:
    'Session pick — focus and kind from your week split and logged history.',
  coachSessionRationaleFocusEffect:
    'Train {{focus}} as planned — miss or crush it and the week flexes.',
  coachSessionRationaleFocusCompact:
    '{{count}} logged → {{kind}} session ({{focus}}) → next work from your plan.',
  coachSessionRationaleEmptyInput:
    'No sets logged yet — this session is the week’s starting pick, not a wearable.',
  coachSessionRationaleEmptyRule:
    'Session pick — week split and gear until a logged set can cite the next one.',
  coachSessionRationaleEmptyEffect: 'Log a set and the next why-line will quote it.',
  coachSessionRationaleEmptyCompact:
    'No sets logged yet — week split starting pick. Log one and Coach cites it.',
  coachAdaptKeepVersion: 'Adjust or keep my version of today',
  coachWeekDose:
    'This week’s dose: {{count}} sessions · {{intent}} · ~{{minutes}} min',
  coachWeekDoseStrength: 'mostly strength',
  coachWeekDoseConditioning: 'conditioning focus',
  coachWeekDoseRecovery: 'recovery-heavy',
  coachWeekDoseMixed: 'mixed strength & recovery',
  coachChangeTitle: 'What changed and why',
  coachChangeRebuild: 'Latest rebuild',
  coachChangeAdapt: 'Latest adjustment',
  coachChangeScheduleList: 'Schedule changes',
  coachChangeMoved: 'Moved {{name}} from {{from}} to {{day}}.',
  coachChangeAdded: 'Added {{name}} on {{day}}.',
  coachChangeCompleted: 'Marked {{name}} on {{day}} complete.',
  coachChangeMissed: 'Dropped {{name}} from {{day}} after a missed session.',
  coachChangeDropped: 'Dropped {{name}} from {{day}}.',
  coachChangePrescriptions: 'Prescription changes',
  coachChangeBefore: 'Before',
  coachChangeAfter: 'After',
  coachChangeTarget: '{{sets}} sets × {{reps}} reps · {{load}}',
  coachChangeUnset: 'weight not set',
  coachChangeSavedSet: 'First working set from your {{date}} log: {{reps}} reps at {{load}}.',
  coachAdaptReentryLead: 'Ready to train again?',
  coachAdaptJustGo: 'Just Go — log one set',
  coachAdaptLighterWeek: 'Open Today',
  plannedMissLine: 'A planned session is still here.',
  plannedMissDoNow: 'Do it now',
  plannedMissSkip: 'Skip',
  plannedMissSlide: 'Slide',
  coachNoSessionToday: 'Rest or recovery day — light movement still counts.',
  coachRestDay: 'Rest day',
  coachDaysPerWeek: 'How many days a week?',
  coachVoiceTitle: "Commander's intent",
  coachVoiceLoading: 'Briefing your week…',
  coachVoiceError: 'Could not load briefing',
  coachVoiceOffline: 'You appear offline — try again when connected.',
  coachVoiceErrorDesc: 'Tap retry to load commander intent.',
  coachVoiceListen: 'Listen',
  coachVoiceListenAria: 'Read the weekly briefing aloud',
  coachVoiceStop: 'Stop',
  coachVoiceStopAria: 'Stop reading the weekly briefing',
  coachTasterLocked: 'Your free week is complete',
  coachTasterLockedDesc:
    'You got one free Coach week. Super Bundle unlocks a new plan every Monday, on-demand regeneration, and Commander\'s intent tuned to readiness.',
  coachTasterFatigueNote:
    'Premium also watches strain: when load runs high (≥70), future sessions auto-shift lighter so you recover without quitting the week.',
  coachTasterDesc: 'Unlock Mission Coach to regenerate and adapt your plan every week.',
  coachCompareBundle: 'Compare Super Bundle',
  coachUnlockBundle: 'Unlock Super Bundle',
  coachViewLockedPlan: 'View last week & unlock',
  coachLockedWeekSummary: '{{done}}/{{total}} sessions logged last week',
  coachLockedBenefit1: 'Unlimited week regeneration and Monday rollover',
  coachLockedBenefit2: 'Fatigue-aware plans that adapt when strain is elevated',
  coachLockedBenefit3: "Commander's intent briefings every week",
  coachLockedBenefit4: 'All six premium pillars — Train, Fuel, Move, Mind, Track, Learn',
  coachFreeCoreNote: 'Workout logger, library, and Today stay free — premium funds the mission.',
  coachWhyLoadUp: 'Last session felt easy — small load bump.',
  coachWhyRepProgress: 'Building reps before adding weight.',
  coachWhyHold: 'Hold this load until reps feel solid.',
  coachWhyHoldHard: 'Hard sets — hold load and consolidate.',
  coachWhySteadyWeek: 'Big week against your own recent average — holding here.',
  coachWhyPlateauDeload: 'No new best in a month — lighter week to rebuild from.',
  coachPlateauSwapOneTap: 'Swap {{from}} → {{to}}',
  coachPlateauSwapUndo: 'Undo last swap',
  coachWhyDeload: 'Recovery week — lighter load, same patterns.',
  coachWhyRecovery: 'Mobility and activation for better training.',
  coachWhyBodyweightReps: 'Add reps until the set feels challenging.',
  coachFindWorkingWeight: 'Find a weight you could do for 2 more reps.',
  coachSessionDone: 'Done',
  coachSessionMissed: 'Missed',
  coachSessionSwapped: 'Adapted',
  coachEstMinutes: '{{minutes}} min',
  coachVoiceDefault:
    'This week balances progressive overload with recovery. Hit each session with intent and log your sets.',
  coachVoiceDeload:
    'Strain is elevated — treat this as a consolidation week. Same movements, slightly lighter loads.',
  coachVoiceRecovery:
    'Readiness is lower — prioritize mobility and quality reps. Strength returns when you recover.',
  coachVoiceHighVolume:
    'A full training week ahead. Fuel well, sleep consistently, and trust the progression.',
  coachWhyConservative: 'Conservative load after an avoid adjustment — quality over ego.',
  coachAdjustTitle: 'Adjust today’s session',
  coachAdjustToday: 'Adjust today',
  coachAdjust20: '20 min',
  coachAdjust30: '30 min',
  coachAdjustBodyweight: 'No equipment today',
  coachAdjustHurts: 'Something hurts',
  coachAdjustNoteTime: 'Shortened for time — same intent, fewer sets.',
  coachAdjustNoteEquipment: 'Bodyweight-only version of today’s focus.',
  coachAdjustNoteAvoid: 'Stepped around a sore group — conservative loads.',
  coachAdjustClose: 'Done',
  coachChatTitle: 'Ask your coach',
  coachChatPlaceholder: 'Ask about today’s session, form, or recovery…',
  coachChatSend: 'Send',
  coachChatLockedTitle: 'Coach chat is Super Bundle',
  coachChatLockedDesc:
    'Chat with your coach about form, fuel, and recovery. Free core keeps the plan and offline adjustments.',
  coachChatOffline: 'Coach voice offline — your plan and adjustments still work.',
  coachChatOpen: 'Ask your coach',
  coachManageWeek: 'Manage this week',
  coachMoreDepth: 'Voice, load & chat',
  coachChangeSchedule: 'Change schedule',
  coachAskCoach: 'Ask coach',
  coachScheduleRemapNote:
    'Changing days updates the next generate. Remap this week now so today’s strip matches — it replaces the current plan.',
  coachRemapThisWeek: 'Remap this week',
  coachRegenerateWeekPlan: 'Regenerate week plan',
  coachPreferredDays: 'Which days suit you?',
  coachPreferredDaysUsed: 'Your coach week will use these days.',
  coachPreferredDaysSpread:
    'Pick at least {{count}} to choose your own days — otherwise sessions spread evenly.',
  coachGenerateEmptyTitle: 'No plan this week',
  coachNoSessionsLeftThisWeek: 'No sessions left this week',
  coachFreeBetaNextWeek: "From last week's logs.",
  coachGenerateEmptyDesc: 'From your logs. No wearable.',
  coachManageCancel: 'Cancel',
  coachManageBack: 'Back',
  coachAdjustAppliedTime: 'Trimmed to about {{minutes}} minutes',
  coachAdjustAppliedEquipment: 'Rebuilt with bodyweight movements only',
  coachAdjustAppliedAvoid: 'Working around {{group}}',
  coachAdjustAppliedReadiness: 'Scaled to how recovered you are',
  coachAdjustAppliedTitle: 'Applied',
  coachAdjustGroupTime: 'Less time today',
  coachAdjustGroupGear: 'Different gear',
  coachAdjustGroupHurt: 'Something hurts',
  coachAdjustMinutes: '{{minutes}} min',
  coachAdjustPickArea: 'Pick the area',
  coachFreeFormTitle: 'Form cues — {{name}}',
  coachFreeFormFallback: 'Open Form guide on the logger for setup and execute tips.',
  coachFreeFormChatHintFree: 'Your weekly plan and Adjust today stay free. Live chat opens later in beta.',
  coachFreeFormChatHint: 'Live Q&A chat is Super Bundle — your weekly plan and Adjust today stay free.',
  coachChatSoftTip: 'Want to ask the coach anything? Chat is Super Bundle.',
  coachChatAskFormPrefill: 'How should I perform {{name}} with good form?',
  coachChatRateLimited: 'Too many messages — wait a moment and try again.',
  coachChatUnauthorized: 'Sign in again to keep chatting with your coach.',
  coachChatPremium: 'Coach chat needs an active Super Bundle.',
  coachChatError: 'Could not reach the coach. Try again.',
  coachChatBrowserOffline: 'You appear offline — reconnect and try again.',
  coachChatQuota: "Today's chat limit reached — resets tomorrow. Your plan and logger are unaffected.",
  coachChatStopped: 'Stopped.',
  coachChatStop: 'Stop',
  coachChatMic: 'Mic',
  coachChatMicAria: 'Speak to your coach',
  coachChatMicListening: 'Listening',
  coachChatMicStopAria: 'Stop listening',
  coachChatListenReply: 'Listen',
  coachChatListenReplyAria: 'Read the coach reply aloud',
  coachChatStopReplyAria: 'Stop reading the coach reply',
  coachLiveTitle: 'Talk to your coach',
  coachLiveLead: 'Signed in and online — speak, then hear the answer. Same coach as chat.',
  coachLiveReady: 'Tap to talk. I’ll answer out loud.',
  coachLiveListening: 'Listening…',
  coachLiveThinking: 'Thinking…',
  coachLiveSpeaking: 'Speaking…',
  coachLiveTalk: 'Talk',
  coachLiveEnd: 'End',
  coachLiveOffline: 'You’re offline — reconnect to talk. Your week still works.',
  coachLiveTalkAria: 'Start talking to your coach',
  coachLiveListeningAria: 'Stop listening',
  coachLiveEndAria: 'End the voice conversation',
  coachLiveNoMic: 'This browser cannot hear you — type in chat below.',
  coachTodayBandHigh: 'Your last week is running heavier than your month.',
  coachTodayBandLight: 'Last week is lighter than your month.',
  coachTodayBandSteady: 'Your week is tracking with your month.',
  coachTodayMoreExercises: '+{{count}} more',
  coachSessionMobility: 'Mobility',
  coachWeekRest: 'Rest',
  coachWeekLift: 'Lift',
  coachWeekCondition: 'Condition',
  coachAiBadge: 'Live',
  coachLoading: 'Looking at your week…',
  coachWeekDiffHeadlineOne: '1 session → {{after}}',
  coachWeekDiffHeadlineMany: '{{before}} sessions → {{after}}',
  coachMuscleBalanceTitle: 'Muscle balance',
  coachMuscleBalanceLead:
    'Front and back from completed sessions in the last {{days}} days. Darker is more sessions.',
  coachMuscleBalanceEmpty: 'No completed sessions in this window. The map fills from your logs.',
  coachMuscleBalanceSessions: '{{count}} sessions',
  sessionTrainerKicker: 'Personal trainer',
  sessionTrainerNoSet: 'No set in front of you yet.',
  sessionTrainerLineCue: 'Next: {{name}}, {{load}}. {{cue}}',
  sessionTrainerLine: 'Next: {{name}}, {{load}}. Log it when the rep is yours.',
  sessionTrainerLineName: 'Next: {{name}}. Log it when the rep is yours.',
  sessionTrainerNext: 'Next set',
  sessionTrainerForm: 'Form',
  sessionTrainerNoCue: 'No library cue for this lift.',
  sessionTrainerPlan: 'Plan',
  sessionTrainerNoPlan: 'No week plan yet. Log sets and Coach writes the week from your logs.',
  sessionTrainerLibrary: 'Library',
};

const es: CoachStrings = {
  ...en,
  coachPageTitle: 'Coach de misión',
  coachWeekEyebrow: 'MISIÓN DE ESTA SEMANA',
  coachGenerateWeek: 'Generar esta semana',
  coachStartSession: 'Iniciar sesión',
  coachPlanHeroTitle: '{{name}}',
  coachPlanHeroDesc:
    'Sesión planificada de hoy de Mission Coach — no es Just Go libre.',
  coachDaysPerWeek: '¿Cuántos días a la semana?',
  coachTasterLocked: 'Tu semana gratis terminó',
  coachTasterLockedDesc:
    'Tuviste una semana gratis de Coach. Super Bundle desbloquea un plan nuevo cada lunes, regeneración bajo demanda e intención del comandante según tu preparación.',
  coachTasterFatigueNote:
    'Premium también vigila la carga: si el strain es alto (≥70), las sesiones futuras se aligeran para que recuperes sin abandonar la semana.',
  coachUnlockBundle: 'Desbloquear Super Bundle',
  coachViewLockedPlan: 'Ver la semana pasada y desbloquear',
  coachWhyConservative: 'Carga conservadora tras evitar un grupo — calidad sobre ego.',
  coachAdjustTitle: 'Ajustar la sesión de hoy',
  coachAdjustToday: 'Ajustar hoy',
  coachAdjust20: '20 min',
  coachAdjust30: '30 min',
  coachAdjustBodyweight: 'Sin equipo hoy',
  coachAdjustHurts: 'Algo me duele',
  coachAdjustNoteTime: 'Acortada por tiempo — misma intención, menos series.',
  coachAdjustNoteEquipment: 'Versión solo peso corporal del enfoque de hoy.',
  coachAdjustNoteAvoid: 'Evitamos un grupo dolorido — cargas conservadoras.',
  coachAdjustClose: 'Listo',
  coachChatTitle: 'Pregunta a tu coach',
  coachChatPlaceholder: 'Pregunta por la sesión, la técnica o la recuperación…',
  coachChatSend: 'Enviar',
  coachChatLockedTitle: 'El chat del coach es Super Bundle',
  coachChatLockedDesc:
    'Habla con tu coach sobre técnica, nutrición y recuperación. El núcleo gratis mantiene el plan y los ajustes offline.',
  coachChatOffline: 'Coach offline — tu plan y ajustes siguen funcionando.',
  coachChatOpen: 'Pregunta a tu coach',
  coachMuscleBalanceTitle: 'Equilibrio muscular',
  coachMuscleBalanceLead:
    'Frente y espalda de las sesiones completadas en los últimos {{days}} días. Más oscuro, más sesiones.',
  coachMuscleBalanceEmpty:
    'No hay sesiones completadas en esta ventana. El mapa se llena con tus registros.',
  coachMuscleBalanceSessions: '{{count}} sesiones',
  sessionTrainerKicker: 'Entrenador personal',
  sessionTrainerNoSet: 'Aún no hay ninguna serie delante de ti.',
  sessionTrainerLineCue: 'A continuación: {{name}}, {{load}}. {{cue}}',
  sessionTrainerLine: 'A continuación: {{name}}, {{load}}. Regístrala cuando la repetición sea tuya.',
  sessionTrainerLineName: 'A continuación: {{name}}. Regístrala cuando la repetición sea tuya.',
  sessionTrainerNext: 'Próxima serie',
  sessionTrainerForm: 'Técnica',
  sessionTrainerNoCue: 'Sin indicación de la biblioteca para este ejercicio.',
  sessionTrainerPlan: 'Plan',
  sessionTrainerNoPlan: 'Aún no hay plan semanal. Registra series y Coach escribe la semana con tus registros.',
  sessionTrainerLibrary: 'Biblioteca',
};


const de: CoachStrings = {
  ...en,
  coachPageTitle: 'Mission Coach',
  coachWeekEyebrow: 'MISSION DIESER WOCHE',
  coachGenerateWeek: 'Diese Woche generieren',
  coachRegenerate: 'Woche neu generieren',
  coachRegenerateConfirm: 'Nochmal tippen zum Bestätigen',
  coachStartSession: 'Diese Einheit starten',
  coachPlanHeroTitle: '{{name}}',
  coachPlanHeroDesc:
    'Heutige geplante Einheit von Mission Coach — kein freies Just Go.',
  coachViewPlan: 'Ganze Woche ansehen',
  coachTodayMission: 'Mission des Tages',
  coachNoSessionToday: 'Ruhe- oder Erholungstag — leichte Bewegung zählt trotzdem.',
  coachRestDay: 'Ruhetag',
  coachDaysPerWeek: 'Wie viele Tage pro Woche?',
  coachVoiceTitle: 'Absicht des Kommandanten',
  coachVoiceLoading: 'Briefing deiner Woche…',
  coachTasterLocked: 'Deine kostenlose Woche ist vorbei',
  coachTasterLockedDesc:
    'Du hattest eine kostenlose Coach-Woche. Super Bundle schaltet jeden Montag einen neuen Plan frei, Regeneration auf Abruf und Absicht des Kommandanten nach deiner Bereitschaft.',
  coachTasterFatigueNote:
    'Premium überwacht auch die Belastung: Wenn der Strain hoch ist (≥70), werden kommende Einheiten leichter, damit du dich erholst, ohne die Woche abzubrechen.',
  coachTasterDesc: 'Schalte Mission Coach frei, um deinen Plan jede Woche neu zu generieren und anzupassen.',
  coachCompareBundle: 'Super Bundle vergleichen',
  coachUnlockBundle: 'Super Bundle freischalten',
  coachViewLockedPlan: 'Letzte Woche ansehen und freischalten',
  coachLockedWeekSummary: '{{done}}/{{total}} Einheiten letzte Woche protokolliert',
  coachLockedBenefit1: 'Unbegrenzte Wochen-Regeneration und Montags-Rollover',
  coachLockedBenefit2: 'Ermüdungssensible Pläne, die sich bei hohem Strain anpassen',
  coachLockedBenefit3: 'Briefings zur Absicht des Kommandanten jede Woche',
  coachLockedBenefit4: 'Alle sechs Premium-Säulen — Train, Fuel, Move, Mind, Track, Learn',
  coachFreeCoreNote:
    'Trainingsjournal, Bibliothek und Heute bleiben kostenlos — Premium finanziert die Mission.',
  coachSessionDone: 'Erledigt',
  coachSessionMissed: 'Verpasst',
  coachSessionSwapped: 'Angepasst',
  coachEstMinutes: '{{minutes}} Min',
  coachVoiceDefault:
    'Diese Woche balanciert progressive Überlastung und Erholung. Geh jede Einheit mit Absicht an und protokolliere deine Sätze.',
  coachVoiceDeload:
    'Die Belastung ist hoch — behandle das als Konsolidierungswoche. Gleiche Bewegungen, etwas leichtere Lasten.',
  coachVoiceRecovery:
    'Die Bereitschaft ist niedriger — priorisiere Mobilität und saubere Reps. Kraft kommt mit der Erholung zurück.',
  coachVoiceHighVolume:
    'Eine volle Trainingswoche liegt vor dir. Ernähre dich gut, schlaf regelmäßig und vertrau der Progression.',
  coachMuscleBalanceTitle: 'Muskelbalance',
  coachMuscleBalanceLead:
    'Vorne und hinten aus abgeschlossenen Einheiten der letzten {{days}} Tage. Dunkler heißt mehr Einheiten.',
  coachMuscleBalanceEmpty:
    'Keine abgeschlossenen Einheiten in diesem Fenster. Die Karte füllt sich aus deinen Logs.',
  coachMuscleBalanceSessions: '{{count}} Einheiten',
  sessionTrainerKicker: 'Persönlicher Trainer',
  sessionTrainerNoSet: 'Noch keine Wiederholung vor dir.',
  sessionTrainerLineCue: 'Als Nächstes: {{name}}, {{load}}. {{cue}}',
  sessionTrainerLine: 'Als Nächstes: {{name}}, {{load}}. Logge sie, wenn der Satz dir gehört.',
  sessionTrainerLineName: 'Als Nächstes: {{name}}. Logge sie, wenn der Satz dir gehört.',
  sessionTrainerNext: 'Nächster Satz',
  sessionTrainerForm: 'Form',
  sessionTrainerNoCue: 'Kein Bibliothekshinweis für diese Übung.',
  sessionTrainerPlan: 'Plan',
  sessionTrainerNoPlan: 'Noch kein Wochenplan. Logge Sätze, dann schreibt Coach die Woche aus deinen Logs.',
  sessionTrainerLibrary: 'Bibliothek',
};

const LOCALES: Partial<Record<string, CoachStrings>> = { en, es, de };

export function coachStringsFor(lang: string): CoachStrings {
  const code = lang.split('-')[0];
  return { ...en, ...(LOCALES[code] ?? {}) };
}

export function mergeCoachStrings(target: Record<string, string>, lang: string): void {
  Object.assign(target, coachStringsFor(lang));
}
