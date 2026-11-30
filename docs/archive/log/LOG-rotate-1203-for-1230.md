# LOG rotation for `.1230`

## 2026-11-27 — Delete the retired Expo prototype (`apps/mobile/`) (`.1203`)

Split 1 of 5 from #1129 (Merge Steward asked for one concern per PR). `apps/mobile/` was the retired Expo flow reference, never the Play product, and its lockfile no longer resolved. The folder is deleted, along with the root `mobile` / `mobile:typecheck` scripts, the `.vercelignore` note, the Expo rows in `INDEX.md` and `AGENTS.md`, and the Expo references in `docs/ANDROID_NATIVE.md`, `docs/IOS_PLAYBOOK.md`, `docs/MOBILE_PLAYBOOK.md`, `docs/NATIVE_MOBILE.md` and `packages/mw-core/INDEX.md`. All changes are #1129's own diff for this concern. The Android app (`apps/android`), mobile APIs and `packages/mw-core` are untouched. Rotates `.1188` to `docs/archive/log/LOG-rotate-1188-for-1203.md`. Label `2026.07-unified.1203`. PRIVATE_MODE stays.
