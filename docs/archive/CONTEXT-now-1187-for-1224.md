# CONTEXT rotation for `.1224`

Superseded by the current [CONTEXT](../../CONTEXT.md).

- **`.1187`:** (`2026.07-unified.1186`) **Nutrition log: the retention window follows the day being merged** — The 90-day prune ran against `new Date()`, so `mergeTodayIntoNutritionLog`'s `today` argument was a lie for any merge that was not today: a log merged for a past day lost rows that were still inside its own window. The window is now anchored on the day being merged, the same day the caller names, and the test no longer pins the clock to stop a July fixture ageing out. Two regression tests lock it. `[skip vercel]`. PRIVATE_MODE stays.
