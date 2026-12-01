# LOG rotation for `.1232`

## 2026-11-27 — `AGENTS.md` is the single shared agent contract; `CLAUDE.md` points to it (`.1205`)

Split 3 of 5 (concern 4) from #1129 (Merge Steward asked for one concern per PR). Two files carried overlapping agent rules, and `gateDocParity.test.ts` pinned the gate list to `CLAUDE.md`. The 22-step `npm run gate` list and the enforced-engineering-rules table move into `AGENTS.md`, the cloud-VM notes are tightened, `CLAUDE.md` becomes a three-line pointer to `CONTEXT.md` / `AGENTS.md` / `INDEX.md`, and `gateDocParity.test.ts` now reads `AGENTS.md`. All changes are #1129's own diff for this concern. No enforced check is disabled. Rotates `.1190` to `docs/archive/log/LOG-rotate-1190-for-1205.md`. Label `2026.07-unified.1205`. PRIVATE_MODE stays.
