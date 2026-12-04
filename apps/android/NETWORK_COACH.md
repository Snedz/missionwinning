# Network coach (private gate) — Android

Room is always the source of truth. Network coach is **optional** while `PRIVATE_MODE` gates www.

Full API table: [docs/API_MOBILE.md](../../docs/API_MOBILE.md) · OpenAPI: [docs/openapi-mobile.yaml](../../docs/openapi-mobile.yaml)

## Modes

| Mode | Behavior |
|------|----------|
| **Offline (default)** | `LocalCoachSeed` + Room plan cache. No cookie needed. |
| **Network** | `MobileApiClient` → `GET/POST /api/mobile/coach/*`, workout outbox flush, `GET /api/mobile/premium/status` |
| **Auth** | Optional email OTP via Supabase; Bearer on mobile APIs when signed in (`AuthRepository`) |

On any API failure (403/network), repository falls back to Room seed/cache.

Opening Coach uses the signed-in account's saved training timezone. The first online open initializes it with the device's IANA timezone; travel does not change it. Apply the web `20261130_coach_account_week.sql` migration before shipping this client so authenticated Coach opens can resolve the shared week.

Guests use the device-local Monday. A signed-in offline open keeps the cached week; reopen or refresh Coach after reconnecting to reconcile. A new week is built from Room workout history, and the prior plan (including completed sessions and loads) is retained in Room. Workout history and draft storage are unchanged.

## Offline parity baseline

`:core:data:testDebugUnitTest` runs `CoachParityTest` against the same cold-start and mixed-unit histories used for the web comparison. The fixture is generated here from `buildCoachContextFromInputs` and `generateWeek` in this repository, not from v2. The generator converts fixture units at the input boundary; it does not change how the web app reads its own history.

To check or regenerate the fixture from the repository root with Node 22:

```sh
node --import tsx apps/android/scripts/generate-coach-parity.ts
```

Review the output against `core/data/src/test/resources/coach-parity.json` before replacing it. The JVM test decodes each web plan using the Android DTO, calls the real offline seed, and requires exactly the documented differences. It does not exercise the network seed, Room cache, or Compose rendering. A fixed fixture clock makes web output reproducible; Android's generation instant and local Monday are checked against its actual clock.

## Enable network coach on emulator/device

1. Sign in to the private gate in a browser on www (or local Next).
2. DevTools → Application → Cookies → copy **value** of `mw_private_access` (token only).
3. In `apps/android/local.properties` (gitignored):

```properties
mw.apiBaseUrl=https://www.missionwinning.com
mw.privateAccessCookie=<token>
```

Local Next from emulator:

```properties
mw.apiBaseUrl=http://10.0.2.2:3000
mw.privateAccessCookie=<token>
```

4. Rebuild and install the **debug** build. Only the debug build type reads `local.properties` into `BuildConfig`. A release APK keeps `https://www.missionwinning.com` and an empty cookie:

```bash
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
cd apps/android
./gradlew :app:installDebug
```

5. Open **Coach** after reconnecting to reconcile the signed-in training week. **Today** reads the cached plan.
6. Finish a workout → outbox flushes when online + cookie valid.

## Smoke without Android

```bash
export COOKIE='mw_private_access=…'
curl -sS -H "Cookie: $COOKIE" \
  'https://www.missionwinning.com/api/mobile/coach/plan?equipment=bodyweight' | head -c 300
```

## Production flip

When the private gate opens for public mobile:

1. Clear or omit `mw.privateAccessCookie` for release builds (do not bake secrets into Play AAB).
2. Prefer signed-in Supabase Bearer (`AuthRepository` + OTP on Account) for multi-device sync — **auth is live**, not a stub. **Production / Play builds must not bake `PRIVATE_ACCESS_COOKIE`** — proxy accepts verified Bearer under PRIVATE_MODE (web `.539`).
3. Anonymous coach seed may use public `/api/mobile/coach/*` when `PRIVATE_MODE` is false; otherwise cookie or Bearer.
4. `local.properties` cookie is **dev emergency only** (emulator against gated prod). Never commit real cookies; never ship them in release `BuildConfig`.
5. Keep offline Room path forever — free train without account.

## Security

- Never commit `local.properties` or real cookies.
- Release Internal AAB must **not** embed founder private cookies; use offline + future auth.
