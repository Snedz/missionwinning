# API Reference — Mission Winning

HTTP handlers live in `app/api/**/route.ts`. Business logic in `src/lib/`. Inventory: [app/api/INDEX.md](../app/api/INDEX.md).

**Auth legend**

| Tag | Meaning |
|-----|---------|
| `gate` | Private-mode gate cookie or Supabase session |
| `session` | Valid Supabase user JWT |
| `premium` | Session + enrollment (or dev `DEMO_PREMIUM`) |
| `teacher` | Creator session or verified teacher PIN |
| `webhook` | Signature-verified provider |
| `cron` | `CRON_SECRET` header |
| `public` | No user session (may still need gate in private beta) |

**Rate limits** use `rateLimitAsync` (Upstash when configured) or in-memory fallback.

---

## Health

### `GET /api/health`

| | |
|--|--|
| Auth | none (shallow) |
| Response | `{ ok: true, build, time }` — always **200** (liveness) |

### `GET /api/health?deep=1`

| | |
|--|--|
| Auth | `Authorization: Bearer $CRON_SECRET` |
| Response | same + `checks` (Supabase, Redis if configured, env sanity). **503** if hard-fail; **401** if bad bearer |

```bash
curl -sS "$BASE/api/health"
curl -sS -H "Authorization: Bearer $CRON_SECRET" "$BASE/api/health?deep=1"
```

Public while private gate is on. See [OPS_MONITORING.md](OPS_MONITORING.md).

---

## Account (GDPR)

### `GET /api/account/export`

| | |
|--|--|
| Auth | session (cookie) |
| Rate | 3 / 5 min / user |
| Response | JSON attachment: every table the account owns (`EXPORT_TABLES`) plus, when the session has an email, email-keyed PI (`leads`, `checkout_recovery`, `beta_invites`) and orphan `enrollments` by `user_email`. Rows capped at 5000/table with a `truncated` marker. `wearable_connections.access_token`/`refresh_token` are redacted — secrets ride in no export. **401** no session · **503** admin not configured · **502** opaque on read failure |

### `POST /api/account/delete`

| | |
|--|--|
| Auth | session (cookie) |
| Rate | 2 / 5 min / user |
| Body | Zod `accountDeleteBodySchema` — `{ confirm: 'DELETE', deviceId? }`. Extra `userId` is rejected; the account id is the session user only. `deviceId` is accepted so old clients do not 400 and is **ignored**; anonymous device rows are cleaned only for ids already stored on this user. |
| Behavior | Email-keyed cleanups first (`leads`, `checkout_recovery` deleted; `beta_invites` anonymized; orphan `enrollments` by email), anonymous device rows (`push_subscriptions`, `llm_usage` where `user_id is null`) only for server-linked device ids, then `auth.admin.deleteUser` — which cascades user-keyed tables. **No migration required**: every user-keyed table already declares `on delete cascade` from `auth.users`. Any failed step aborts **before** the cascade and returns **502** — success is never reported on a partial deletion. Completeness is enforced by `src/lib/accountDataCompleteness.test.ts`, which discovers tables from `supabase/migrations/` and fails on any table with no export/deletion story. |

### `GET /api/account/mission-id`

| | |
|--|--|
| Auth | `session` |
| Rate | 30/min/user |
| Response | `{ ok: true, missionId }`. Sequential integer for the signed-in account. No client mint. **401** no session · **503** admin not configured · **502** opaque on claim failure |

---

## Beta invites

### `POST /api/beta/invites/landed`

| | |
|--|--|
| Auth | public (opaque) |
| Rate | 30/min/IP |
| Body | `{ code: "MW-B-XXXXX" }` |
| Notes | Sets `first_landed_at` once; always 200 |

### `POST /api/beta/invites/redeem`

| | |
|--|--|
| Auth | `session` |
| Notes | ≤7-day account; writes `profiles.invited_via` + first `signed_up_user_id` |

### `GET|POST /api/beta/invites`

| | |
|--|--|
| Auth | `BETA_ADMIN_EMAILS` session or `x-beta-admin-secret` |
| GET | invite funnel rows + totals |
| POST | `{ label, email? }` → issue code + full `?access=&invite=` link |

---

## Private gate

### `POST /api/private-access`

| | |
|--|--|
| Auth | `public` (password form) |
| Rate | 8/min/IP |
| Schema | `privateAccessBodySchema` — `{ password }` |
| Response | Sets httpOnly gate cookie on success |

```bash
curl -X POST "$BASE/api/private-access" \
  -H 'Content-Type: application/json' \
  -d '{"password":"YOUR_SECRET"}'
```

### `POST /api/private-access/session`

| | |
|--|--|
| Auth | Bearer Supabase `access_token` (`getUser`) |
| Rate | 20/min/IP |
| Territory | Same `hostedServiceAccessFromHeaders` list as checkout — **403** `territory_blocked` for a blocked ISO; **401** without a Bearer token |
| Response | Sets httpOnly gate cookie after OAuth — needed because browser sessions live in localStorage and the proxy cannot see them |

```bash
curl -X POST "$BASE/api/private-access/session" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

---

## Leads

### `POST /api/leads`

| | |
|--|--|
| Auth | `gate` |
| Rate | 5/min/IP |
| Schema | `leadsBodySchema`. `source` and `package_interest` are an allowlist (`LEAD_SOURCE_TAGS`). |
| Territory | Waitlist (non-feedback) uses `hostedServiceAccessFromHeaders` — **403** `territory_blocked` for a blocked ISO. Feedback notes still accept. |
| Insert | Service role only (anon INSERT revoked). Email is trimmed and lowercased, then matched with equality. Confirmation mail does not include `source`. The same address is not mailed again for 7 days after `confirmed_at`. |

---

## Coach (LLM)

All LLM branches are metered per identity since `.188`: token counts (never content) recorded to `llm_usage` via the service role, and a per-identity **daily** request quota (`LLM_DAILY_CAP_*`, `src/lib/llm/quota.ts`) on top of the per-IP minute limits. Quota keys prefer signed-in user > `deviceId` (optional in each schema, metering identity only) > IP. On every route except chat, quota exhaustion and non-premium degrade to the rules/heuristic answer — never an error.

### `POST /api/coach/session-trainer`

| | |
|--|--|
| Auth | No gate cookie. LLM branch: a configured key + premium (free-beta bypass counts, so the signed-out logger gets the line) + the `daily_insight` daily cap. No key, beta off, or over cap: `{ source: 'library', line: null }` |
| Rate | 12/min/IP + daily cap on the LLM branch (shared with daily insight; no new ledger feature) |
| Schema | `sessionTrainerSchema` |
| Model | Groq (`GROQ_API_KEY`, default `openai/gpt-oss-20b`) then `COACH_LLM_*` then OpenRouter `:free`. Gemini free-tier hosts are not called. A line that changes the lift or the load is dropped |
| Success | `{ source: 'library' \| 'llm', model, line }` · quota exhaustion adds `reason: 'quota'` and stays 200 |

### `POST /api/coach/daily-insight`

| | |
|--|--|
| Auth | `gate` + `hasAppAccess`; **LLM branch additionally premium + daily quota** (`.188` — previously unguarded) |
| Rate | 12/min/IP + daily per-identity quota (LLM branch) |
| Schema | `coachDailyContextSchema` (+ optional `deviceId`) |
| Notes | LLM when env set + premium + under quota; else rules fallback keys. Quota-exhausted responses add `reason: 'quota'` |

### `POST /api/coach/debrief-voice`

| | |
|--|--|
| Auth | `gate` + app access + **premium** (rules fallback when free / no LLM / over quota) |
| Rate | 6/min/IP + daily per-identity quota (LLM branch) |
| Body | `{ focusKey, trainSessions?, proteinDays?, weightDelta?, deviceId? }` |
| Success | `{ message, source: 'llm' \| 'rules' }` |

### `POST /api/coach/plan-voice`

| | |
|--|--|
| Auth | `gate` + `hasAppAccess` gates the LLM branch only — signed-out callers always get the rules briefing |
| Rate | 6/min/IP + daily per-identity quota (LLM branch) |
| Schema | `coachPlanVoiceSchema` (+ optional `deviceId`) |

### `POST /api/coach/chat`

| | |
|--|--|
| Auth | `gate` + `hasAppAccess` + **premium** (402 `premium_required` if free) |
| Rate | 10/min/IP + daily per-identity quota |
| Body cap | 32KB |
| Schema | `coachChatSchema` — message ≤1000, turns ≤12, compact citations (scores + optional today session / exerciseId / logFacts ≤12 / weekSessions ≤8 / loadZone), optional `deviceId`. Never raw workout logs. |
| Success | `{ message, actionLabel?, actionPath?, source: 'llm' }` |
| Errors | 503 `coach_offline` (LLM unconfigured / ZDR fail-closed), 502 other LLM fail, 429 `coach_quota` + `retryAfterSec` (daily limit; stream emits `[[error:coach_quota]]`) |
| Notes | No rules fallback. ZDR one-shot via `coachLlmClient` + in-process RAG/ReAct (`src/lib/coach/agent/`). Transcript not stored server-side. |

### `POST /api/coach/trainer`

| | |
|--|--|
| Auth | None. The free logger has no account. The private gate still covers production. |
| Rate | 12/min/IP |
| Body cap | 8KB |
| Schema | `coachTrainerSchema` — open-set facts (name, index, dial, kind, row type), optional history cite ≤160, optional question ≤280. Strict. No checkout field. |
| Success | `{ text, source: 'gemini' \| 'coach_llm' \| 'rules', model? }` |
| Seat | `GROQ_API_KEY` → Groq chat completions. Else `COACH_LLM_API_URL` + `COACH_LLM_API_KEY` (any OpenAI-compatible host except Gemini). Else `OPENROUTER_API_KEY` with a `:free` model. Else the rules set line. A model error, a link, or a refused product name returns the set line with `source: 'rules'`. |
| Errors | 400 invalid body, 413 oversized, 429 rate limit |
| Notes | Not premium. Does not return `premium_required`. Does not mint a payment URL. Train’s open set and Coach both post here. |

---

## Growth

### `GET /api/referral` / `POST /api/referral`

| | |
|--|--|
| Auth | Session (`getUserFromRequest`) |
| Rate | GET 20/min · POST 5/min · POST body 4KB |
| GET | `{ code, recruitCount }` — lazy-gen `MW-XXXXX` via service role |
| POST | Body `{ code }` matching `referralRedeemBodySchema`; attribute `referred_by` for accounts ≤7d; opaque `ignored` on invalid/self/old |
| Notes | Client cannot spoof columns (DB trigger). Recognition-only rewards. |

### `GET /api/cron/weekly-digest`

| | |
|--|--|
| Auth | `Authorization: Bearer $CRON_SECRET` |
| Schedule | `0 16 * * 1` (Monday) |
| dryRun | `?dryRun=1` returns composed subject/text + data |
| Send | `FOUNDER_DIGEST_EMAIL` via Resend; skipped if unset |

### `GET /api/cron/wind-down`

| | |
|--|--|
| Auth | `Authorization: Bearer $CRON_SECRET` |
| Schedule | `7 * * * *` — hourly, because a same-evening message needs a local-time window and a daily UTC cron cannot hit 19–22 for everyone. Scheduled from **`.github/workflows/cron-wind-down.yml`**, not `vercel.json`: Hobby caps crons at once per day and an hourly entry fails the whole *deployment*. Needs repo secrets `CRON_SECRET` + `SMOKE_BASE_URL`; missing either, the job skips rather than fails |
| Sends | Web push only. Email at 21:00 trains people to ignore the address, and by morning the message is moot |
| Window | 19:00–22:00 in the device's stored `time_zone`. **No zone stored → no send** — a guessed zone risks a 03:00 push |
| Idempotency | `last_wind_down_at` vs `last_session_at`. After a send the marker is newer, so later runs that evening skip; the next hard session re-arms it |
| Cooldown | Separate from the comeback's 44 h `last_nudge_at`. Sharing it would suppress exactly the success case — an athlete brought back by a morning comeback who then trains hard that evening |
| dryRun | `?dryRun=1` → `{considered, candidates: [{device, tz, localHour}]}` — never the endpoint |
| Privacy | Reads one boolean and three timestamps. The zone that set the boolean was computed on the device; no workout content is stored — see `20260730_wind_down_nudge.sql` |

### `POST /api/push/subscribe` / `DELETE /api/push/subscribe`

| | |
|--|--|
| Auth | **Optional session.** Signed out is the supported case, not a fallback |
| Rate | 10/min/IP · body 4KB (POST) / 2KB (DELETE) |
| POST | `pushSubscribeBodySchema` — `{ endpoint, p256dh, auth, deviceId, lastSessionAt?, daysPerWeek?, timeZone? }` |
| DELETE | `pushUnsubscribeBodySchema` — `{ endpoint }`. The endpoint URL is the capability |
| Returns | `{ ok, linked }` — `linked: true` when a session was present and the row now carries `user_id` |
| Notes | Service role: anonymous rows have `user_id is null`, so every RLS policy on the table denies them. Cadence fields only — **workout history never leaves the device**. See [RETURN_LOOP_PLAN.md](RETURN_LOOP_PLAN.md) |

---

## Premium (gated content)

All `GET` — auth `premium` (session + `isPremiumForUser`) except status.

Catalog responses use `Cache-Control: private, max-age=60, stale-while-revalidate=300` (browser only — never shared CDN). Enrollment checks are memoized in Upstash when configured (~90s TTL); see [CACHE_LADDER.md](CACHE_LADDER.md).

| Route | Content |
|-------|---------|
| `/api/premium/status` | Enrollment boolean |
| `/api/premium/recipes` | Premium recipe bundle |
| `/api/premium/programs` | Pro program templates |
| `/api/premium/mobility` | Mobility flows |
| `/api/premium/mind` | Mind sessions |
| `/api/premium/guidebook` | Full guidebook payload |
| `/api/premium/fuel-plan` | Adaptive Fuel Coach plan |

```bash
# Expect 401/403 without session + enrollment
curl -sI "$BASE/api/premium/recipes"
```

---

## Checkout & billing

### `POST /api/checkout`

| | |
|--|--|
| Auth | `session` (signed-in email required) |
| Rate | 10/min/IP |
| Schema | `checkoutBodySchema` — `{ planId: "monthly" \| "12mo" \| "lifetime" }` |
| Response | 503 `{ error: "Payments are off" }` after auth. No Stripe session |
| Notes | Payments off. A Stripe secret and price ids do not open Checkout. |

```bash
curl -X POST "$BASE/api/checkout" \
  -H 'Content-Type: application/json' \
  -d '{"planId":"lifetime"}'
# Expect 401 without session
```

### `POST /api/billing-portal`

| | |
|--|--|
| Auth | `session` |
| Rate | 10/min/IP |
| Response | `{ url }` — Stripe Customer Portal |
| Notes | Looks up Stripe Customer by account email |

### `POST /api/crypto-checkout/intent`

| | |
|--|--|
| Auth | `session` |
| Rate | 8/min/IP |
| Response | `{ intentId, reference, treasury, amountUsdc, expiresAt, rpcUrl }` |
| Notes | Lifetime $149 USDC only — see [PHANTOM_USDC_CHECKOUT.md](PHANTOM_USDC_CHECKOUT.md) |

### `POST /api/crypto-checkout/confirm`

| | |
|--|--|
| Auth | `session` |
| Rate | 10/min/IP |
| Schema | `cryptoCheckoutConfirmSchema` — `{ intentId, signature }` |
| Notes | Verifies Solana tx → `enrollments` with `provider: phantom` |

---

## Wearables (optional)

Gated by `NEXT_PUBLIC_WEARABLES=true`. See [WEARABLES.md](WEARABLES.md).

### `GET /api/wearables/status`

| | |
|--|--|
| Auth | `session` |
| Rate | 30/min/IP |
| Response | `{ enabled, providers[] }` |

### `POST /api/wearables/sync`

| | |
|--|--|
| Auth | `session` |
| Rate | 8/min/IP |
| Schema | `wearableSyncSchema` — `{ provider, sinceIso? }` |
| Response | `{ ok, inserted, activityHints }` |

### `POST /api/wearables/disconnect`

| | |
|--|--|
| Auth | `session` |
| Rate | 10/min/IP |
| Schema | `wearableDisconnectSchema` — `{ provider, deleteSamples? }` |

### `POST /api/wearables/hub-ingest`

| | |
|--|--|
| Auth | `session` |
| Rate | 20/min/IP |
| Schema | `wearableHubIngestSchema` — native shell HealthKit / Health Connect samples |

### `GET /api/wearables/oauth/[provider]/start` · `…/callback`

| | |
|--|--|
| Auth | start: `session` · callback: signed `state` |
| Providers | `whoop`, `strava`, `oura`, `garmin`, `fitbit`, `polar` |
| Notes | Requires provider `*_CLIENT_ID` / `*_CLIENT_SECRET`. `state` HMAC needs `WEARABLES_OAUTH_STATE_SECRET` (no source fallback). `redirect_uri` is the configured origin, never the request Host. Start returns 503 `not_configured` when the secret/origin is missing. |

---

## Fuel

### `GET /api/fuel/search-food?q=`

| | |
|--|--|
| Auth | `gate` |
| Rate | 30/min/IP |
| Schema | `fuelSearchQuerySchema` |

### `GET /api/fuel/barcode?code=`

| | |
|--|--|
| Auth | `gate` |
| Rate | 30/min/IP |
| Schema | `fuelBarcodeQuerySchema` |

### `POST /api/fuel/estimate-meal`

| | |
|--|--|
| Auth | `gate` |
| Rate | 10/min/IP |
| Body | `multipart/form-data` — `photo` (image), optional `palette` |

---

## Leaderboard

### `POST /api/leaderboard/snapshot`

| | |
|--|--|
| Auth | `session` |
| Rate | 20/min/IP |
| Schema | `leaderboardSnapshotBodySchema` |
| Body | `{ operatorName?, timeZone, locale?, squadCode? }` |
| Notes | Service-role upsert. Standings come from `workout_logs` / `nutrition_logs` / `fitness_test_results` in the athlete's IANA zone. Client `mission_score` / streak / volume are ignored. |

## School / PFT

### `POST /api/pft/results`

| | |
|--|--|
| Auth | `session` |
| Rate | 20/min/IP |
| Schema | `pftResultBodySchema` |
| Body | `{ id?, completedAt, age, sex, mode?, events: [{ eventId, value }] }` |
| Notes | Service-role insert. Server scores `overall_tier`. `class_code` is always NULL (no membership table). Client `overall_tier` / `class_code` / `user_id` are ignored. |

### `POST /api/school/class`

| | |
|--|--|
| Auth | `session` |
| Schema | `schoolClassCreateSchema` |
| Body | `{ code, name?, teacherPin? }` |

### `GET /api/school/class/mine`

| | |
|--|--|
| Auth | `session` |
| Response | Teacher's cloud-synced classes |

### `POST /api/school/class/[code]/access`

| | |
|--|--|
| Auth | `session` optional + PIN in body |
| Rate | 5/min/IP per code |
| Schema | `schoolPinBodySchema` (partial) |

### `POST /api/school/class/[code]/verify`

| | |
|--|--|
| Auth | `gate` |
| Rate | 5/min/IP per code |
| Schema | `schoolPinBodySchema` |

### `GET /api/school/class/[code]/stats`

| | |
|--|--|
| Auth | `teacher` — header `x-teacher-pin` or creator |
| Response | Aggregate class stats |

### `GET /api/school/class/[code]/leaderboard`

| | |
|--|--|
| Auth | `teacher` |
| Response | Redacted `athleteId` labels |

### `GET /api/school/class/[code]/export`

| | |
|--|--|
| Auth | `teacher` |
| Response | CSV export |

```bash
# Expect 401/403 without PIN
curl -sI "$BASE/api/school/class/MWTEST/leaderboard"
```

---

## Youth consent (COPPA)

| Route | Method | Auth | Rate | Schema |
|-------|--------|------|------|--------|
| `/api/youth/consent-verify` | POST | gate | 5/min/IP per email hash | `youthConsentVerifySchema` |
| `/api/youth/consent-notify` | POST | session | — | — |
| `/api/youth/consent-status` | GET | session | — | — |
| `/api/youth/consent-confirm` | GET | token link | — | — |

---

## Journey / nudges

### `POST /api/journey/nudge`

| | |
|--|--|
| Auth | `session` |
| Notes | Schedule journey email nudge |

### `POST /api/nudges/unsubscribe`

| | |
|--|--|
| Auth | signed token in body/query |

### `GET /api/cron/nudges`

| | |
|--|--|
| Auth | `cron` — `Authorization: Bearer $CRON_SECRET` |

---

## Webhooks

### `POST /api/stripe-webhook`

| | |
|--|--|
| Auth | `webhook` — Stripe-Signature |
| Notes | Payments off. A signed `checkout.session.completed` returns `{ received: true, granted: false }` and does not call `grantEnrollmentFromWebhook`. `checkout.session.expired` → `checkout_recovery` upsert. `charge.dispute.created\|updated\|closed` → founder email via `FOUNDER_DIGEST_EMAIL` (no auto-fight). See [STRIPE_DISPUTE_OPS.md](STRIPE_DISPUTE_OPS.md). |

```bash
curl -X POST "$BASE/api/stripe-webhook" -H 'Content-Type: application/json' -d '{}'
# Expect 401
```

### `POST /api/paypal-webhook`

| | |
|--|--|
| Auth | `webhook` — PayPal transmission headers |

---

## Beta admin

### `GET /api/beta/metrics`

| | |
|--|--|
| Auth | `session` + beta admin email allowlist |

### `GET /api/beta/feedback`

| | |
|--|--|
| Auth | `session` + beta admin email allowlist, **or** `x-beta-admin-secret` |
| Response | `{ ok, notes, truncated, persistAvailable }`. `persistAvailable` is false when `feedback_reviews` is missing — inbox still reads. **403** not admin · **503** no service role |

### `POST /api/metrics/week-logged`

| | |
|--|--|
| Auth | `session` |
| Rate | 20/min/IP |
| Body | Zod `weekLoggedBodySchema` |
| Notes | Signed-in ISO-week logger rollup. Guests **401**. No PII beyond `auth.uid`. |

### `GET /api/cron/day-review`

| | |
|--|--|
| Auth | `cron` — `Authorization: Bearer $CRON_SECRET` |
| Notes | Hourly evening doorbell. Push carries no numbers. Hobby: GitHub workflow, not `vercel.json`. |

### `POST /api/mobile/premium/play-purchase`

| | |
|--|--|
| Auth | Bearer |
| Rate | 20/min/IP |
| Body | `{ productId, purchaseToken, packageName?, orderId? }` |
| Notes | Payments off. Returns 410 and does not call Google Play or grant enrollment. Logger never depends on this. |

### `POST /api/beta/feedback`

| | |
|--|--|
| Auth | same as GET |
| Rate | 30/min/IP + 8 KiB |
| Body | Zod `feedbackReviewBodySchema` — `{ leadId, dest: craft\|voice\|park\|done, class? }` |
| Notes | Founder rates a tester note. Rules classifier can refuse dest (**409** `dest_not_allowed`). Missing table **503** `reviews_unavailable`. Never returns a Postgres `error.message`. |

---

## Mission Server (signed-in)

### `GET /api/social/messages?channel=train`

| | |
|--|--|
| Auth | `session` |
| Rate | 60/min/IP |
| Notes | Shared Garage pull. Guests **401**. Missing table → `{ available: false, messages: [] }`. Returns `author_call_sign` and `author_name_kind`, never `full_name`. A real name is in `author_call_sign` only when the author set `garage_name_mode` to `real_name` and the name is not reserved; `author_name_kind` is then `real_name` and the Garage shows a name badge. Never returns a Postgres `error.message`. |

### `POST /api/social/messages`

| | |
|--|--|
| Auth | `session` |
| Rate | 20/min/IP |
| Body | Zod `socialMessageBodySchema` |
| Notes | Local-first via outbox (`social.message`). Duplicate id is success. `user_id` from the session only. `author_call_sign` is stamped from `profiles.call_sign` (fallback `Mission NN`). `profiles.full_name` is stamped only when `garage_name_mode` is `real_name` and `garage_real_name_reserved` is false. Client author fields are ignored. |

### `GET /api/social/presence` · `POST /api/social/presence`

| | |
|--|--|
| Auth | `session` |
| Notes | Self upsert. GET returns other signed-in rows only — never invents dots. |

### `POST /api/social/reports`

| | |
|--|--|
| Auth | `session` |
| Rate | 10/min/IP |
| Body | Zod `socialReportBodySchema` |
| Notes | Cannot report your own message. |

---

## Zod schemas

Defined in [`src/lib/apiSchemas.ts`](../src/lib/apiSchemas.ts). Add new POST bodies there; use `parseJsonBody` / `parseQuery`.

---

## Private mode behavior

When `PRIVATE_MODE=true`, most routes require gate cookie unless listed in `isPublicApiPathWhileGated` ([`publicRoutes.ts`](../src/lib/publicRoutes.ts)): gate endpoint, webhooks, some self-authenticating paths.

---

## Mobile (Android / Compose)

Full contract: [API_MOBILE.md](API_MOBILE.md) · OpenAPI: [openapi-mobile.yaml](openapi-mobile.yaml).

| Path | Auth | Notes |
|------|------|-------|
| `/api/mobile/coach/*` | Cookie or Bearer when private; cookie-free coach when not private | Plan + adapt |
| `/api/mobile/sync/workouts` | Bearer | Push/pull workouts |
| `/api/mobile/sync/routines` | Bearer | Push/pull routines |
| `/api/mobile/sync/customs` | Bearer | Custom exercises |
| `/api/mobile/sync/prefs` | Bearer | Units / rest / equipment / bar; POST skips equal or older revisions |
| `/api/mobile/telemetry` | Soft | Install heartbeat |

The workout, routine and custom-exercise pull routes accept `since` as an ISO
timestamp or a v2 `timestamp~rowUUID` cursor. A bare timestamp excludes that
instant; a composite cursor resumes after that row, including later rows with
the same timestamp. Full pages return `nextCursor` in the requested format;
clients should pass it back unchanged. Invalid cursors return `400`.

---

## Related

- [ARCHITECTURE.md](ARCHITECTURE.md)
- [PROTECTION.md](PROTECTION.md)
- Smoke: `npm run security-smoke`
