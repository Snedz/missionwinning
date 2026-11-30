# LOG rotation for `.1229`

## 2026-11-23 — react and react-dom 19.3.1 paired (`.1202`)

Dependabot #1125 bumps `react` to 19.3.1 but leaves `react-dom` on 19.3.0, so four unit tests fail with React's incompatible-version guard (`useSafetyTrainDecision.test.ts` 47–49, `yearHeatmapSurface.test.ts`). This ship bumps both packages together in root `package.json` and the lockfile. Supersedes #1125. Rotates `.1187` to `docs/archive/log/LOG-rotate-1187-for-1202.md`. Label `2026.07-unified.1202`. PRIVATE_MODE stays.
