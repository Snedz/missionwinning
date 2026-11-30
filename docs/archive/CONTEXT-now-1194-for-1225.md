# CONTEXT rotation for `.1225`

Superseded by the current [CONTEXT](../../CONTEXT.md).

- **`.1194`:** (`2026.07-unified.1194`) **Honest /beta copy and manifest name**: the PWA manifest `name` drops "Offline." ("Mission Winning — Log a set."). `/beta` step 1 no longer prints the internal note "Query ?access= is off in production". The es/ko/vi/th packs no longer tell testers to append `?access=`. The offline-sync line stays because it is true (persisted outbox in `src/lib/sync/outbox.ts`, drained on `online` by `useOutboxDrain`). The nav links Beta Field flagged as icon-only are text CTAs inside a collapsed `<details>`, so they were left unchanged.
