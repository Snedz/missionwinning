# Mission Coach

Mission Coach is your **weekly training plan** — deterministic rules plus optional AI voice briefing. It lives at `/coach` and on the Today dashboard.

## Who gets Coach?

- **Premium / Super Bundle** subscribers get full weekly plans and adaptation.
- **Taster:** New users may see a limited preview before subscribing (device-local).

If Coach shows a lock icon, see [premium-and-billing.md](premium-and-billing.md).

## How the plan works

1. **Context** — Coach reads your equipment, days per week, goals, workout history, and readiness scores from Today.
2. **Generate** — Each week you get sessions (strength, conditioning, recovery) with specific exercises from the library.
3. **Why this week** — The plan cites **inputs · rule · effect** from your logs (not a chatbot).
4. **Why this session** — The current or next session on Coach cites why from your logs, or says there are none yet. Coach is optional — Train stays free without it. The why-line is never locked.
4a. **Next day from your logs** — If you already have a diary (Push then Pull, and so on), Coach names the next day from that rotation. It stays the same until you log it. A live weekly plan still owns its next planned day. Empty history invents nothing. Today still has one Start. When that next concept is known (Legs, Push, Pull, Recovery), Today can show it as one chip before Start — not a feed.
5. **Adapt** — Miss a session, change equipment, or report low readiness — the plan adjusts (swap to recovery, reschedule focus). If you skip a planned day, Today and Coach offer **Do it now**, **Skip**, or **Slide**. Skip is not a fail and does not break a streak.
6. **Voice briefing** (optional) — A short weekly summary via AI when configured; falls back to rule-based messages if AI is unavailable.

Choose **Dumbbells** for a plan that uses dumbbells or bodyweight moves that don't need additional exercise equipment. Coach won't ask you for bands, kettlebells, a bench, or a pull-up bar. When equipment changes, Coach replaces exercises where it can without moving the workouts to different days.

Chat on `/coach` is Super Bundle chrome. It does not replace the week.

On the web, Coach starts a new training week on Monday. The first time you open Coach online while signed in, it saves your device's timezone to your account. Coach and Today use that timezone to pick your planned workout when you travel. Guests use their device's timezone.

If you're signed in and offline, Coach keeps the week already on your device until it can check the account again. Past weeks and workouts are kept. You can finish an older workout draft and save it to History, but it won't mark an assignment in the new week done.

## Personal trainer

Today, Train, and Coach show a personal trainer card for the set in front of you:

- **Next set** — the lift and the load you are about to log (or the first lift of today’s plan).
- **Form** — a cue from the exercise library. Open Library on that card when you want the full page.
- **Plan** — the name of the session, or a plain line when there is no week yet.

The sentence is written from those facts on this device. When a live model is configured it may rewrite the sentence; it does not change the lift or the load. Logging stays free. The card is not a checkout.

The free **AI personal trainer** ask sits on Coach and on the open set in Train. Ask posts to the free trainer route. With no model key the set line comes back. Train on that door opens the logger. There is no checkout on that ask.

## Daily insight vs weekly plan

| Feature | Where | What |
|---------|-------|------|
| **Daily insight** | Today card | One-line nudge for *today* (strain, protein, mobility) |
| **Weekly plan** | `/coach` | Full week of sessions with exercises |

Both respect your pillar balance; daily insight does not replace the weekly schedule.

## Using your plan

1. Open **Coach** → review the week strip. A muscle balance view shows front and back from completed sessions in the last two weeks. It does not change the plan.
2. Tap today's session → start exercises in **Train**.
3. On a session line, **Swap** offers one or two floor or garage stand-ins when the machine is not there. It changes that line only — it does not rebuild the week.
4. Log sets as usual — history feeds next week's plan. If Coach suggests a deload (an easier target for recovery), it won't increase the load or reps from your latest working sets. For assisted moves, Coach keeps the last logged assistance and lowers reps where it can.
5. Change preferences in Profile (days per week, equipment, goals).

## Privacy

Plans are computed on your device from local history. Cloud sync (when signed in) backs up plan state — not shared with other users. School leaderboards never expose raw user IDs to teachers.

## Troubleshooting

- Plan looks empty → complete I-Day and log at least one workout.
- Same exercises repeating → normal for familiarity; variety increases over weeks.
- Locked features → confirm premium status in Profile.

More: [faq.md](faq.md), [troubleshooting.md](troubleshooting.md).
