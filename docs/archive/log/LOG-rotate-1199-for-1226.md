# LOG rotation for `.1226`

## 2026-11-16 — i18next 27 typecheck: MwTranslateFn (`.1199`)

Dependabot #1103 bumps i18next to 27.1.1; CI Typecheck failed because i18next 27’s `TFunction` overloads are not assignable to hand-rolled `(key, opts?) => string` helper params. Added `src/i18n/mwTranslateFn.ts` (`MwTranslateFn` = `TFunction | SimpleTranslate`) and wired domain helpers plus a few page/component call sites to it. No runtime i18n init changes. Label `2026.07-unified.1199`. PRIVATE_MODE stays.
