# src/lib/workout/

> One concern: active logger, history merge, set kinds, rest timer, victory, Just Go targets.

Root-level `@/lib/{name}` paths re-export from here for compatibility — prefer `@/lib/workout/...` for new code.

## Read order

1. `setKind.ts` — normal/warmup/drop/failure; volume + PR eligibility; optional row tags W / D / F (`toggleSetTag`, `.966`); History edit can retag a finished set (`.1039`)  
1b. `dropSet.ts` — start a drop of the last working set (−20% load, skip rest) (`.754`); log/tag a drop zeros a running timer (`.986`)  
1c. `unilateral.ts` — optional L/R/Alt on a unilateral set (not a SetKind, not a pair) (`.755`); History edit can correct a logged side (`.1042`)  
1d. `bodyweightLoad.ts` — BW + added load on one row (`.758`); `weight` is belt/vest; completed kg cell empty load is BW (`.1025`)  
1d2. `openEmptyLoad.ts` — open set-row empty load is blank, not 0 (`.1048`). Store stays 0. Display only. Never write BW as a stored kilogram. Open cell keeps a local draft (`displayOpenLoadDraft`) so `0.` / `2.5` stay typeable.  
1e. `setRowType.ts` — open row speaks weight · bodyweight reps · duration · assisted (`.994`). Empty / custom stays weight×reps. Vest is extra only. Live Next/Last cites reuse this grammar (`.1009` BW, `.1014` hold `0:45`, `.1015` assisted 0 → BW not `0 kg`, `.1017` weight-type empty load → BW not `8 × 0`). Open empty load cell is blank, not 0 (`.1048`).  
2. `restTimer.ts` — rest seconds, clock format, defaults, last-rest per exercise (`.745`) with warmup vs work lanes (`.995`)  
2b. `workClock.ts` — optional EMOM interval / AMRAP countdown on the live set row (`.987`). Not rest. Empty invents nothing.  
2b2. `sessionClock.ts` — pause / resume the SESSION elapsed clock (`.1001`). Not rest. Not EMOM. Empty invents nothing.  
2c. `customExercise.ts` — named custom on the live picker (`.990`). Local notebook. Unlimited. Empty invents nothing.  
3. `superset.ts` — group of two or more (`groupWithNext` / `unpair` / `pairMark` A1/A2/A3), advance after log, rest gate, rest identity on first peer (`.749` / `.980` / concern `.979`); History edit can pair / unpair a finished log (`.1047`)  
4. `nextSetTargets.ts` — set-table-style next set suggestions  
4b. `midSessionLoadRecalc.ts` — coach mid-session load swap → equivalent rep targets (`.1207`); `midSessionLoadRecalcCue.ts` formats inline cue  
5. `percentLoad.ts` — a team-training app-style % of e1RM → absolute weight (`loadPct`)
5b. `setRowPercent.ts` — optional % of a **known** 1-rep max on the live set row (`.981`). History edit can correct a logged `loadPct` (`.1044`). Empty invents nothing. Not Epley.  
6. `workoutTemplate.ts` — template → logged sets  
7. `workoutPr.ts` — personal record detection  
8. `workoutMerge.ts` — local/cloud history fingerprint merge  
9. `workoutVictory.ts` — post-workout summary; early/no-plan → Mission Coach; freestyle progression skipped when prescribed (`.410`); one-exit secondary Today helper (`.422`); vs-last `receipt` from `victoryReceipt.ts` (`.713` / merge-all); `workingReps` for BW volume (`.886`)
9b. `victoryReceipt.ts` — vs-last session totals by **shape** (sorted unique lift ids, `.944`) + per-lift rows (`.713`). Close receipt ready-gate + private text keep (`.956`). Session notes ride the keep when present (`.982`)
9c. `completedLogSets.ts` — one set-count for a completed log (Today highlights + Victory) (`.930`)
9d. `sessionNote.ts` — optional private session diary; empty invents nothing; cloud upsert omits it (`.982`); History detail can patch a finished log (`.1046`)  
10. `activeWorkoutHelpers.ts` — barrel (`.1106`). Bodies: `activeSessionView.ts` (next-set, open-idx, progress, post-session path), `activeDial.ts` (last-session / prev / dial / next-target / logged-line), `activeConsole.ts` (`buildConsoleSet` / dock / form-guide / swap rank), `activeMenuGates.ts` (`shouldShow*` / skip / volume-trim). Import paths stay on the barrel. `getLastSessionSets` reads `lastLiveSessionForExercise` (`.939`); Prev matches working-set index and stays quiet on warmup (`.966`)  
10c. `inSetCues.ts` — short written setup on the open live lift (`.973`). Cap 3. Optional still from media we already have. Empty invents nothing. Cue list may link to Quiet Learn (`.978`).
10a. `repeatLastSession.ts` — last completed log → startWorkout template (`.717`); wraps `historyRetrain.templateFromCompletedLog` (working sets only — warmup omitted, `.966`)
10a0. `resumeLastOffer.ts` — Train chip when history has a finished log and today has no logged set (`.1114`). Copies that log through `templateFromCompletedLog`. Not `sessionResume.ts` (open session, `.963`). Prefill keeps last weights editable. Tone is Session 2 — lock the habit. Logged work is not replaced.
10a0b. `victoryVsLastLifts.ts` — top lifts vs the previous session of the same template name (`.1114`). Up is green, even or down is amber, first time has no status color. `vsLastHeadline()` gives the session line ("N of M up vs last time", or honest first time) (`.1145`).
10a0c. `victoryDiaryLine.ts` — optional one-line Victory note (`.1114`). Empty is valid. Never blocks save.  
10c2. `sessionCoachLine.ts` — one sentence for the open set (`.1114`). Index, name, kind, and the dialed load. Blank name is silence. Empty barbell is not bodyweight. Tank line only on a work set after `activeCoachTipKind` is high. Not a model. Not a paywall. Ask under the line (`.1115`) posts to `/api/coach/trainer`; the rules sentence is the dark-seat answer.
10a2. `honorSavedRoutine.ts` — saved notebook over Wednesday / Just Go (`.960`). `pickHonoredStart` / `honorCiteStart` / confirm-gated `decideSavedWrite`. Empty invents nothing.  
10a2b. `writeTodayComposeSession.ts` — Start writes today's session before Train opens. Honor saved → last → Coach peek → Just Go with last loads. `/active` writes this in `useLayoutEffect` (hydrate does not own the canvas). `composeNextSet` paints Log set from the compose when the store is empty — persist does not own first paint. `composeSidecarWorkout` paints the sidecar the same way. `composeFormGuideSheet` opens Form guide from the painted compose. Overlay portals when open — no mount wait. Persist merge keeps that compose over a null rehydrate. Empty active sessions are replaced.  
10a4. `startAgain.ts` — session-out Start this again from a finished log (`.991`). Wraps `templateFromCompletedLog` + `protectLiveStart`. Empty invents nothing. Not a shop.  
10a4b. `repeatThisSession.ts` — History detail copies the sets they logged into the one live Start (`.1026`). Honest fields. Warmup stays. Empty invents nothing. Not a shop.  
10a4c. `moveSessionDay.ts` — re-date a finished History log (`.1027`). Same id. Vacated day drops that row. Empty / tomb / future invents nothing. Not a new backfill.  
10a4d. `copySessionDay.ts` — copy a finished History log onto another day (`.1030`). New id. Original stays. Empty / tomb / same-day / future invents nothing. Not Move. Not Repeat.  
10a5. `movementHistory.ts` — prior sessions of the open lift (`.993`). Newest first. Empty invents nothing. Short list stays a notebook. Not a chart. Untitled title is the date; a private name is the title (`.1012`). Template stays subtitle.  
10a6. `editFinishedSession.ts` — edit the sets on a finished History log (`.997`). Confirm-gated. Empty invents nothing. Never wipes. Not Resume. `sameEvidence` includes loadPct (`.1044`) / tempo (`.1043`) / side (`.1042`) / RIR (`.1041`) / RPE (`.1040`) / kind (`.1039`). `draftsEqual` includes the lift note (`.1045`) and `supersetGroup` (`.1047`). `stripDraft` omits a blank group and runs `stripOrphanGroups`.  
10a6b. `reorderFinishedExercises.ts` — reorder lifts on that finished History draft (`.1034`). Wraps `reorderSessionExercises`. Empty invents nothing. Save still `decideEditSave`.  
10a6c. `replaceFinishedExercise.ts` — replace a lift on that finished History draft (`.1036`). Sets ride unchanged. Empty invents nothing. Save still `decideEditSave`.  
10a6d. `appendFinishedExercise.ts` — add a lift to that finished History draft (`.1037`). Empty 0/0. Duplicate ids allowed. Empty invents nothing. Save still `decideEditSave`.  
10a6e. `removeFinishedExercise.ts` — remove a lift from that finished History draft (`.1038`). Last remaining is noop. Empty invents nothing. Save still `decideEditSave`. Does not delete the session.  
10a6f. `patchFinishedSetKind.ts` — set kind on a finished History set (`.1039`). Same W/D/F as live. Empty invents nothing. Save still `decideEditSave`.  
10a6g. `patchFinishedSetRpe10.ts` — optional 1–10 RPE on a finished History set (`.1040`). Empty is valid (clear). Empty invents nothing. Save still `decideEditSave`.  
10a6h. `patchFinishedSetRir.ts` — optional 0–5 RIR on a finished History set (`.1041`). Empty is valid (clear). Empty invents nothing. Never replaces RPE. Save still `decideEditSave`.  
10a6i. `patchFinishedSetSide.ts` — optional L / R / Alt on a finished History set (`.1042`). Empty is valid (clear). Bilateral invents nothing. Never a SetKind. Save still `decideEditSave`.  
10a6j. `patchFinishedSetTempo.ts` — optional e-p-c tempo on a finished History set (`.1043`). Empty is valid (clear). Empty invents nothing. Never clamps. Does not call `rememberLastTempo`. Save still `decideEditSave`.  
10a6k. `patchFinishedSetLoadPct.ts` — optional % of a known 1-rep max on a finished History set (`.1044`). Empty is valid (clear). Empty invents nothing. Never clamps. Does not invent % from kg. Does not rewrite kg from %. Save still `decideEditSave`.  
10a6l. `patchFinishedExerciseNote.ts` — optional per-lift diary on a finished History exercise (`.1045`). Empty is valid (clear). Over-cap truncates at 200. Does not rewrite sets / sessionNote / pin. Save still `decideEditSave`.  
10a6m. `patchFinishedSuperset.ts` — optional exercise group on a finished History session (`.1047`). Pair with next. Unpair then `stripOrphanGroups`. One lift / junk empty. Already sharing with next is noop. Does not rewrite sets / notes / duration / name. Save still `decideEditSave`.  
10a7. `backfillSession.ts` — mint one completed log they already did (`.1000`). Honest date. Empty-day month door may prefill that dateKey (`.1028`). Empty invents nothing. Not Resume. Not Edit.  
10a8. `mergeExercises.ts` — confirm-gated merge of two exercise ids (`.1002`). Empty / same / missing invents nothing.  
10a9. `deleteFinishedSession.ts` — confirm-gated delete of one finished History log (`.1003`) and restore of that tombstone (`.1006`). Empty / live / missing / not-deleted invents nothing.  
10a12. `nameFinishedSession.ts` — private title on a finished History log (`.1007`). Empty is the date. Does not rename the template.  
10a13. `editSessionDuration.ts` — edit the logged session clock on a finished History log (`.1035`). Same id. Same sets. Same date. `0` clears. Empty invents nothing. Never invents elapsed from `startedAt`.  
10a14. `patchFinishedSessionNote.ts` — optional private session note on a finished History log (`.1046`). Empty is valid (clear). Over-cap truncates at 500. Own Save. Does not smash `decideEditSave`. Does not rewrite sets / duration / name / lift notes.  
10a10. `hideExercise.ts` — hide / unhide a library name (`.1004`). History stays. Empty / missing / already-hidden invents nothing.  
10a11. `startHistoryFrom.ts` — fold older diary days out of week strip / Coach / streak (`.1005`). Data stays. Empty / missing / future invents nothing. Confirm if it hides a lot.  
10a3. `thinHistory.ts` — 1–2 live sessions are a notebook (`.971`). Wednesday and the week strip both read `isThinHistory`. Empty invents nothing.  
10b. `openSessionContinuity.ts` — desk → gym decide for the *open* session (`.958`); `reconcileOpenSession.ts` pulls/applies. `sessionNote` stays on device
10b2. `sessionResume.ts` — this-device leave/return + Finish-partial (`.963`). Live Start is keep. Empty leftovers invent no volume
11. `activeWorkoutPulse.ts` — nav pulse flag without store
12. `workoutPersistLite.ts` — history/streak from localStorage (cold path)
13. `sessionCheckInOffer.ts` — pure W1 gate: never Mind-sheet the first mission (`.293`)
14. `loggerSpeed.ts` — Enter/Use-next helpers (`.288`)
15. `activeSessionFinish.ts` — log-set payload/PR/rest/haptic + Victory + empty-finish toast (`.405`/`.409`)
16. `activeSessionCheckIn.ts` — check-in dismiss + volume-trim toast kind (`.406`)
17. `activeSetInputPatches.ts` — Use next / plate / apply-targets field patches (`.407`)
18. `activeTableSetControls.ts` — desktop table set dial + kind projection (`.408`)
19. `activeWorkoutHelpers.ts` — barrel still re-exports `resolveExerciseNextTarget` + loadPct/menu gates (`.418`); `formatPrevSetLabels` + footer peel (`.425`). Split files named in row 10.
20. `exerciseNote.ts` — this-session diary on the lift (unset vs clear). Appearance drops a leaked note; last History is not a pin (`.748` / `.996`). History edit can correct a logged lift note via `normalizeExerciseNote` (`.1045`)
20b. `exercisePin.ts` — pinned reminder per lift id. Returns next session. Not History (`.996`)
21. `garageSwap.ts` — 1–2 bodyweight/garage stand-ins on a logger or Coach plan line (`.752`); not a generate rewrite
21b. `sessionExerciseOnce.ts` — skip or swap this exercise **this session** (`.959`); does not write Wednesday / saved / plan
21c. `sessionReorder.ts` — drag the live list **this session** (`.998`); does not write Wednesday / saved / plan
22. `rir.ts` — optional integer 0–5 reps in reserve; empty valid; never replaces RPE (`.756`)
22b. `rpe10.ts` — optional integer 1–10 RPE; empty valid; never required to log (`.967`)
22c. `workSetIntensity.ts` — last work set RPE/RIR cite token; empty stays empty (`.967`)
23. `tempo.ts` — optional ecc/pause/con parse + last-tempo recall (`.757`); History edit can correct a logged tempo (`.1043`)
24. `lastSetGhost.ts` — last **working** set ghost (not warmup W); one-tap accept (`.759`). Dial prefill reuses the same reader via `lastWorkingForDial` (`.946` / F-013)
25. `vsLastSet.ts` — after-save vs-last delta on the set row (`.760`); working-set index; not ghost prefill
25c. `inSetPr.ts` — quiet diary PR on the live set (`.999`). Heaviest / most reps / best logged 5. No prior invents nothing. Not Epley.
25b. `setRowAdjacency.ts` — next-set target + log cite; `resolveAfterCompleteCite` after a completed working set (`.939`)
26. `sessionE1rm.ts` — educational Epley e1RM from this session's working sets (`.761`); hide pref `mw_show_session_e1rm`
27. `homeGymKit.ts` — local Home gym kit (barbell/rack/plates/dumbbells/pull-up-bar/floor). Logger + Just Go + Coach filter; never rank; Train empty Start stays repeat-last (`.763`)
28. `warmupRamp.ts` — free warmup batch from the working weight (½ / ⅔ / ¾, concern `.984` / stamp `.985`); set-column `W` ordinals (`.764`); plate line is `src/lib/plateCalculator.ts` `setRowPlateBreakdown` (`.948`); nearest loadable bar is `nearestBarLoad` (`.1127`)
29. `importCsv.ts` + `importCsvRestore.ts` — workout CSV in/out. Strong session export is `workoutsToSetTableBCsv` / `buildWorkoutCsvDownload('set-table-b')`. Hevy set export is `set-table-a`. MW native export is `workoutsToMwCsv` / `buildWorkoutCsvDownload('mw')` (`.953`). Empty history is header-only (`.943`). Import preview + confirm stays `.940`. English Hevy workout CSV is `set-table-a` (`.947`) — same Account path, no new dialect. Names match the library loosely (exact, then a unique singular/plural) without editing the seed list. History uses that parser via `src/lib/history/importSessionCsv.ts` (`.1112`).
29b. `importHevyMeasurements.ts` — Hevy official wide `measurement_data.csv` → `bodyMetrics`. Header-only detect. Existing native fields win (`.951`)

## Tests (colocated)

| File | Covers |
|------|--------|
| `setKind.test.ts` | Volume / PR eligibility + `toggleSetTag` (`.966`) |
| `setRowTags.test.ts` | Free W / D / F on the row; warmup is not Prev / vs-last / Wednesday; no paywall / formulas (`.966`) |
| `dropSet.test.ts` | Load rule / start plan / rest compose (`.754`); drop log/tag stay at zero (`.986`) |
| `unilateral.test.ts` | L/R/Alt persist, skip bilateral, suggest next side (`.755`) |
| `bodyweightLoad.test.ts` | BW + belt format + plus-load detect (`.758`) |
| `bodyweightLoadGuard.test.ts` | Free logger; skip-at-0; one formatter (`.758`) |
| `importCsv.ts` | Workout CSV parse + merge. English Strong export is `set-table-b`; English Hevy workout export is `set-table-a` |
| `importCsvRestore.ts` | Preview (dry-run) then confirm write; session/set export (`.940`). Diary door also lands Hevy measurements (`.951`) |
| `importHevyMeasurements.ts` | Hevy measurement header detect + parse + merge. Wide `date`/`weight_kg`/`fat_percent`/`*_in`/`*_cm` |
| `importCsv.test.ts` | Strong + Hevy fixtures: empty, one workout, malformed row; no invented sets; measurements header is not a workout dialect (`.951`) |
| `importCsvRestore.test.ts` | Preview does not write; confirm writes; second file still adds (`.940` / `.947` / `.951`); MW dump no-op (`.953`) |
| `importHevyMeasurements.test.ts` | Empty / one / malformed measurements; merge existing-wins; re-import no-op (`.951`) |
| `importReach.test.ts` | set-table CSV import stays reachable from I-Day + empty logger (`.766`); preview + confirm (`.940`) |
| `restTimer.test.ts` | Clock + defaults + start seconds (`.292`) + last-rest recall / skip (`.745`) + warmup vs work lanes (`.995`) |
| `exerciseRestSurface.test.ts` | Open-lift rest strip; Today stays one Start; global Default stays the dock (`.995`) |
| `workClock.test.ts` | EMOM interval / AMRAP countdown + rest compose + surface refuse (`.987`) |
| `sessionClock.test.ts` | Pause freezes elapsed; resume keeps the total; finish is running time (`.1001`) |
| `sessionClockSurface.test.ts` | Live-bar chrome only; Today one Start; rest / EMOM stay independent (`.1001`) |
| `customExercise.test.ts` | Named custom on live picker; unlimited; catalog miss does not unmount; empty invents nothing (`.990`) |
| `superset.test.ts` | Group persist, A1/A2/A3 marks, advance, rest gate, first-peer rest (`.749` / `.980` / concern `.979`) |
| `nextSetTargets.test.ts` | Progression targets |
| `midSessionLoadRecalc.test.ts` | e1RM/volume equivalency, clamps, revert, logged-set preservation |
| `percentLoad.test.ts` | e1RM max, % → weight, scale |
| `workoutTemplate.test.ts` | Template logging |
| `workoutPr.test.ts` | PR detection |
| `workoutMerge.test.ts` | Conflict / cap / fingerprint |
| `workoutVictory.test.ts` | Victory next action + BW working reps (`.886`) |
| `volumeDisplay.test.ts` | Load vs reps volume label; History session helper (`.1024`) |
| `setTableEmptyLoadCell.test.ts` | Completed kg cell empty load is BW, not 0 (`.1025`) |
| `setTableLogSetHousePress.test.ts` | Log set is house leftover press (`--house-press` / #ffb000), not poster red (`.1059`) |
| `logConsoleLogSetHousePress.test.ts` | LogConsole Log set is house leftover press (`--house-press` / #ffb000), not poster red (`.1059`) |
| `activeLogSetWithoutPersist.test.ts` | `/active` first paint Log set does not wait on persist; `composeNextSet` owns nextSet (`.1058`) |
| `activeSidecarWithoutPersist.test.ts` | `/active` first paint sidecar does not wait on persist; `composeSidecarWorkout` owns the session name (`.1058`) |
| `activeFormSwapSheets.test.ts` | Form / Swap sheets open on click from first paint; overlay has no mount wait (`.1058`) |
| `activeGroupLoading.test.ts` | `/active` client nav is not group Loading; segment loading is house compose leftover (`.1058`) |
| `formGuideSwapPortalHouse.test.ts` | Form guide + Swap portaled overlay root carries `mw-house` (`.1058`) |
| `mergeExercisesDialogHouse.test.ts` | Merge-exercises Radix DialogContent carries `mw-house` (`.1058`) |
| `openEmptyLoad.test.ts` | Open empty load is blank, not 0; store stays 0; focused draft keeps `0.` / `2.5` (`.1048`) |
| `openEmptyLoadSurface.test.ts` | SetLogTable open cell is `SetRowLoadField` draft, not raw `input.weight`; History edit empty string stays; completed BW stays; Today one Start (`.1048`) |
| `victoryReceipt.test.ts` | Vs-last session by shape + per-lift receipt (`.713` / `.944`). Close: empty → no receipt; finished → one keepable text (`.956`) |
| `sessionNote.test.ts` | Optional session diary; empty omit; merge keeps local note; text keep only when present (`.982`) |
| `sessionNoteSurface.test.ts` | Notes stay off Today / `/private`; jot off Active first paint; receipt field is not Start (`.982`) |
| `activeSessionFinish.test.ts` | Log-set rest/PR + Victory assembly including receipt |
| `activeWorkoutHelpers.test.ts` | Next set, last session stats — imports the barrel; bodies in `activeSessionView` / `activeDial` / `activeConsole` / `activeMenuGates` (`.1106`) |
| `repeatLastSession.test.ts` | Last-session copy + empty-history path (`.717`) |
| `resumeLastOffer.test.ts` | Prefill weights stay editable; logged work hides the chip (`.1114`) |
| `resumeLastSurface.test.ts` | Train chip + Victory green/amber + diary does not gate Next (`.1114`) |
| `victoryVsLastLifts.test.ts` | Same-name volume delta; first time has no red class; diary never blocks save (`.1114`) |
| `honorSavedRoutine.test.ts` | Save then Start uses their routine; Wednesday cite does not overwrite a saved PPL; empty invents nothing (`.960`) |
| `startAgain.test.ts` | Finished log → Start; empty / live-keep invent nothing (`.991`) |
| `startAgainSurface.test.ts` | Receipt keeps Start this again; History Repeat is `.1026`; Today stays one Start (`.991`) |
| `repeatThisSession.test.ts` | Finished log → live Start; warmup / empty-load stay; missing invents nothing (`.1026`) |
| `repeatThisSessionSurface.test.ts` | History detail Repeat; Today one Start; receipt `.991` stays (`.1026`) |
| `moveSessionDay.test.ts` | Finished log → another day; vacated day honesty; tomb / future invent nothing (`.1027`) |
| `moveSessionDaySurface.test.ts` | History detail Move; Today one Start; Repeat / edit / backfill stay (`.1027`) |
| `copySessionDay.test.ts` | Finished log → another day as a new row; source stays; tomb / future / same-day invent nothing (`.1030`) |
| `copySessionDaySurface.test.ts` | History detail Copy; Today one Start; Move / Repeat / edit / backfill stay (`.1030`) |
| `movementHistory.test.ts` | Per-lift diary: empty / short invent nothing; warmup / tombstone skipped (`.993`); untitled title is the date, named is sessionTitle (`.1012`) |
| `movementHistorySurface.test.ts` | Tap the open lift; title is `movementHistoryTitle`; Today stays one Start; no chart / paywall / Feed (`.993` / `.1012`) |
| `setRowType.test.ts` | Type resolve + vest volume + duration parse; custom name is not a guess (`.994`) |
| `durationCite.test.ts` | Next / Last / after-complete cite a hold as `0:45`; missing invents nothing (`.1014`) |
| `assistedCite.test.ts` | Assisted 0 prints `8 × BW`, not `8 × 0 kg`; help stays minus (`.1015`) |
| `emptyLoadCite.test.ts` | Weight-type empty load Last/Prev/after-complete print `8 × BW`, not `8 × 0` (`.1017`) |
| `setRowTypeSurface.test.ts` | Open row speaks the type; Today one Start; no Track BW invent / paywall (`.994`) |
| `thinHistory.test.ts` | Two named logs invent no Wednesday; week strip does not score 1–2 sessions; saved notebook still wins (`.964`) |
| `inSetCues.test.ts` | Setup first, cap 3; empty invents nothing; no remote clip URL; Train-only (`.973`) |
| `openSessionContinuity.test.ts` | Desk start → phone finish is one session; guest; no wipe; no Force Sync (`.958`) |
| `sessionResume.test.ts` | Leave Today → back = same session; Finish-partial keeps logged sets; empty invents nothing (`.963`) |
| `vsLastSet.test.ts` | After-save vs-last: +weight / +reps / first-ever (`.760`) |
| `inSetPr.test.ts` | Honest diary PR: empty / warmup / heaviest / most reps / best logged 5 (`.999`) |
| `inSetPrSurface.test.ts` | Live-set chrome only; Today one Start; History Edit stays on History (`.999`) |
| `setRowAdjacency.test.ts` | Honest empty + one-set skippable cite; no all-prescribed bump; not a last-actuals ghost; Train-only (`.939`) |
| `sessionCheckInOffer.test.ts` | First-mission never offers check-in (`.293`) |
| `loggerSpeed.test.ts` | Use-next offer rules (`.288`) |
| `exerciseNote.test.ts` | This-session note + appearance wipe; last History is not a pin (`.748` / `.996`); `normalizeExerciseNote` trims / truncates (`.1045`) |
| `exercisePin.test.ts` | Pin normalize / per-id persist / cap / refuse History seed (`.996`) |
| `exerciseNotePinSurface.test.ts` | Open-lift note + pin; Today one Start; pin off History (`.996`) |
| `editFinishedSession.test.ts` | Finished-session edit: typo applies; empty does not wipe; drop needs confirm (`.997`) |
| `editFinishedSessionSurface.test.ts` | History door; Today one Start; not Resume; no permalink (`.997`) |
| `reorderFinishedExercises.test.ts` | Finished-session lift order: empty / junk / one-lift invent nothing; sets ride (`.1034`) |
| `reorderFinishedExercisesSurface.test.ts` | History edit Up / Down; Today one Start; live `.998` / Copy / Move / Repeat stay (`.1034`) |
| `replaceFinishedExercise.test.ts` | Finished-session lift replace: empty / junk invent nothing; same id / unknown / OOB noop; bench→squat keeps 135×5; clone (`.1036`) |
| `replaceFinishedExerciseSurface.test.ts` | History edit ExercisePicker; Today one Start; reorder / duration / copy / move stay (`.1036`) |
| `appendFinishedExercise.test.ts` | Finished-session add lift: empty / junk invent nothing; unknown noop; squat after bench 135×5 is 0/0; clone; duplicate allowed (`.1037`) |
| `appendFinishedExerciseSurface.test.ts` | History edit add-lift picker; Today one Start; replace / reorder / copy / move stay (`.1037`) |
| `removeFinishedExercise.test.ts` | Finished-session remove lift: empty / junk invent nothing; last remaining / OOB noop; two lifts remove first keeps second; clone (`.1038`) |
| `removeFinishedExerciseSurface.test.ts` | History edit Remove lift; Today one Start; add-lift / replace / reorder / copy / move stay (`.1038`) |
| `patchFinishedSetKind.test.ts` | Finished-session set kind: empty / junk / unknown invent nothing; same kind noop; warmup→normal; drop stays until toggled; clone (`.1039`) |
| `patchFinishedSetKindSurface.test.ts` | History edit kind control; Today one Start; remove-lift / add-lift / replace / reorder stay (`.1039`) |
| `patchFinishedSetRpe10.test.ts` | Finished-session RPE 1–10: empty / junk invent nothing; 99 invents nothing; 8 apply; blank clears; same value noop; no categorical rpe; clone (`.1040`) |
| `patchFinishedSetRpe10Surface.test.ts` | History edit RPE control; Today one Start; set-kind / remove-lift stay; no rainbow RPE (`.1040`) |
| `patchFinishedSetRir.test.ts` | Finished-session RIR 0–5: empty / junk invent nothing; 6 invents nothing; 2 apply; blank clears; same value noop; no rpe10 write; clone (`.1041`) |
| `patchFinishedSetRirSurface.test.ts` | History edit RIR control; Today one Start; RPE / set-kind / remove-lift stay (`.1041`) |
| `patchFinishedSetSide.test.ts` | Finished-session L/R/Alt: empty / junk invent nothing; `left` invents nothing; squat + L invents nothing; L apply on lunge; blank clears; same value noop; no rpe/rir/kind write; clone (`.1042`) |
| `patchFinishedSetSideSurface.test.ts` | History edit side control only when `shouldOfferSetSide`; Today one Start; RIR / RPE / set-kind stay (`.1042`) |
| `patchFinishedSetTempo.test.ts` | Finished-session tempo e-p-c: empty / junk invent nothing; `311` / `10-0-0` invent nothing; `3-1-1` apply; blank clears; same value noop; no rpe/rir/kind/side write; clone; no rememberLastTempo (`.1043`) |
| `patchFinishedSetTempoSurface.test.ts` | History edit tempo field; Today one Start; L/R / RIR / RPE / set-kind stay (`.1043`) |
| `patchFinishedSetLoadPct.test.ts` | Finished-session load %: empty / junk invent nothing; `0` / `101` / `80.12` invent nothing; `80` / `76.5` / `80%` apply; blank clears; same value noop; no weight/rpe/rir/kind/side/tempo write; clone; no Epley / knownMax (`.1044`) |
| `patchFinishedSetLoadPctSurface.test.ts` | History edit load-% field on weight rows only; Today one Start; tempo / L/R / RIR / RPE / set-kind stay (`.1044`) |
| `patchFinishedExerciseNote.test.ts` | Finished-session lift note: empty / junk invent nothing; non-string empty; apply "paused"; blank clears; same text noop; over-cap truncates to 200; no sets/sessionNote write; clone; no lastNotesFor / LLM; Save still decideEditSave (`.1045`) |
| `patchFinishedExerciseNoteSurface.test.ts` | History edit lift-note textarea; Today one Start; load-pct / tempo / L/R / RIR / RPE stay (`.1045`) |
| `patchFinishedSuperset.test.ts` | Finished-session group: empty / junk / one-lift invent nothing; last + next empty; pair two shares id; already paired noop; unpair clears and strips orphan; no sets/notes write; clone; no store; Save still decideEditSave (`.1047`) |
| `patchFinishedSupersetSurface.test.ts` | History edit superset control; Today one Start; session-note / lift-note / load-pct stay (`.1047`) |
| `mergeExercises.test.ts` | Confirm-gated merge; empty / same / missing invent nothing; PRs recompute (`.1002`) |
| `mergeExercisesSurface.test.ts` | History / library door; Today one Start; confirm cannot be undone (`.1002`) |
| `deleteFinishedSession.test.ts` | Confirm-gated delete + restore; empty / live / missing / not-deleted invent nothing; other days stay (`.1003` / `.1006`) |
| `deleteFinishedSessionSurface.test.ts` | History detail + Deleted sessions door; Today one Start (`.1003` / `.1006`) |
| `hideExercise.test.ts` | Hide / unhide; empty / missing / already-hidden invent nothing; history stays (`.1004`) |
| `hideExerciseSurface.test.ts` | Library / overflow door; Today one Start; Add omits hidden (`.1004`) |
| `startHistoryFrom.test.ts` | Fold-from-date; empty / missing / future invent nothing; confirm when hiding a lot (`.1005`) |
| `startHistoryFromSurface.test.ts` | History overflow door; week strip / Coach / streak fold; Today one Start (`.1005`) |
| `nameFinishedSession.test.ts` | Private log title; empty is the date; missing / tomb / live invent nothing (`.1007`) |
| `nameFinishedSessionSurface.test.ts` | History / receipt door; Today one Start (`.1007`) |
| `editSessionDuration.test.ts` | Logged session clock; empty / junk / negative / over-cap invent nothing; 0 clears; 90 minutes apply; startedAt unchanged (`.1035`) |
| `editSessionDurationSurface.test.ts` | History detail door; Today one Start; Name / Reorder / Move / Copy stay (`.1035`) |
| `patchFinishedSessionNote.test.ts` | Finished-session note: empty / junk invent nothing; non-string empty; apply "felt heavy"; blank clears; same text noop; live/tomb noop; over-cap truncates to 500; no sets/duration/name/lift-note write; clone; no store / LLM (`.1046`) |
| `patchFinishedSessionNoteSurface.test.ts` | History detail session-note field; own Save; Today one Start; Duration / Name / lift note stay (`.1046`) |
| `backfillSession.test.ts` | Past-session mint: date + work applies; empty / 0/0/0 / future invent nothing; timing off is duration 0 (`.1000`); empty-day date prefill (`.1028`) |
| `backfillSessionSurface.test.ts` | History + Train overflow door; Today one Start; Edit stays on History (`.1000`) |
| `garageSwap.test.ts` | Garage list ≤2, load clear, plan-line swap, wiring (`.752`) |
| `sessionExerciseOnce.test.ts` | Skip once leaves the rest; swap once does not change Wednesday; empty invents nothing (`.959`) |
| `sessionReorder.test.ts` | Move a card; sets travel; empty / same / OOB invent nothing (`.998`) |
| `sessionReorderSurface.test.ts` | Handle on the name row; Today one Start; later lifts stay hidden until first set (`.998`) |
| `rir.test.ts` | Optional 0–5 parse; empty OK; Log set ungated (`.756`) |
| `rpe10.test.ts` | Optional 1–10 parse; empty OK; Log set ungated (`.967`) |
| `setRowPercent.test.ts` | Known max is a logged single; type 80% + max ⇒ load; no max invents nothing (`.981`) |
| `workSetIntensity.test.ts` | Last work set cite; no invented number; warmup skipped (`.967`) |
| `tempo.test.ts` | Optional tempo parse / last-tempo / not a Log set gate (`.757`) |
| `lastSetGhost.test.ts` | First-ever no ghost; returning last working set not warmup (`.759`) |
| `smartDefaultsF013.test.ts` | Empty history no invented default; one prior working set prefills and is editable; cite/ghost not a second Prev (`.946`) |
| `sessionE1rm.test.ts` | Epley formula + warmup / load-0 exclusion (`.761`) |
| `sessionE1rmCopy.test.ts` | Copy names Epley; does not say "your max" |
| `homeGymKit.test.ts` | Parse, $0 floor, matching, I-Day seed, free-path (`.763`) |
| `warmupRamp.test.ts` | ½ / ⅔ / ¾ batch, ordinals, idempotent insert, no bar gate (`.764` / `.985`) |
| `plateWarmupFree.test.ts` | Plate/warmup path never imports premium (`.764`) |
| `importCsv.test.ts` | Strong / Hevy / set-table / MW parse + header-only empty Strong export (`.943`) |
| `importCsvRestore.test.ts` | Preview vs confirm (`.940` / `.947` / `.951`); persist-layer Strong export round-trip (`.943`); MW dump re-imports as a no-op (`.953`) |
| `importHevyMeasurements.test.ts` | Hevy measurement_data.csv header + merge (`.951`) |
| `csvHistoryFree.test.ts` | Transfer path never consults premium; empty export is not a refuse |

## UI & integration (not in this folder)

| Layer | Path |
|-------|------|
| Store | `src/store/workoutStore.ts` |
| Page | `src/page-components/ActiveWorkoutPage.tsx` |
| Components | `src/components/workout/` |
| Just Go | `src/lib/justGoSession.ts` (uses `nextSetTargets`) |
