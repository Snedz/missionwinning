# LOG rotation for `.1234`

## 2026-11-29 — Plateau-tip 1-tap exercise swap (`.1207`)

Mission Coach plateau / stall tips offer a one-tap swap to an equipment-legal equivalent across open sessions (`plateauSwap.ts`). Swap skips sessions that already program the target lift, filters muscle fallbacks away from cardio/incompatible log types, and writes per-session restore rows on `plateauSwapLedger` so undo puts prescriptions back instead of recomputing fresh targets. `PlateauSwapCta` uses the ghost secondary style (Craft C2) and keeps **Undo last swap** mounted after apply. UI on session rationale, adapt banner, Today, and debrief. Label `2026.07-unified.1207`. PRIVATE_MODE stays.
