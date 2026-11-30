# LOG rotation for `.1224`

## 2026-11-04 — Remove the unused `landingHeroTitle2` string (`.1196`)

`landingHeroTitle2` (EN "Offline.") had no reader: nothing in `src/`, `app/`, tests, scripts or `sites/` called `t('landingHeroTitle2')`, and no type declared it. It is removed from `landingLocales.ts`, from `firstClassLocales.ts` (both the `FIRST_CLASS_KEYS` list and every value table) and from every `public/locales/*/landing.json`, edited by hand rather than by a full export. The key leaves every locale at once, so parity holds. The LOG "Older entries" line also gets its labels fixed: the `.1195` rotation had replaced the `.1177` link with the `.1179` file but kept the `.1177` label. Each link now carries its own label and the `.1177` link is back.
