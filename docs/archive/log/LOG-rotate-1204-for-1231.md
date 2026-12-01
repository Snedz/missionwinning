# LOG rotation for `.1231`

## 2026-11-27 — Delete unused cinematic landing, the design-variant board and the `/forge-preview` page (`.1204`)

Split 2 of 5 from #1129 (Merge Steward asked for one concern per PR). `CinematicWww`, `CinematicLogger` and `cinematic.css` had been unmounted since `.957`; they are deleted with their 15 `cine*` strings in `gateEn.ts` and the tests that only pinned them. The generated eight-variant board (`docs/design/variants/`, `scripts/build-design-variants.mts`, `scripts/design-variants/`) is deleted, and the comments in `sites/www` and `PLAN.md` that pointed at it are trimmed. `app/forge-preview/page.tsx` is gone; `/forge-preview` now permanently redirects to `/` in `next.config.js`, so old links still land, with an `@gate` e2e check. All changes are #1129's own diff for this concern. Rotates `.1189` to `docs/archive/log/LOG-rotate-1189-for-1204.md`. Label `2026.07-unified.1204`. PRIVATE_MODE stays.
