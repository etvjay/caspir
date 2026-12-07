# Brief — Fix loop for Sepolia task S4 review (docs-only)

## What to fix

Review: `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S4-review.md` (§6 findings).
Spec PASS, quality PASS, no code change, no test re-run, no on-chain action, no coordinator decision outstanding. Fix exactly the two wording corrections below, plus the evidence preservation in M-3. One commit.

## I-1 (Important) — precise no-regression wording

Files (both):
- `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S4-report.md` line ~139
- `verification/sepolia-checks.md` lines ~240-241

Current (wrong): the clean-checkout failure list is "IDENTICAL … the same 16 tests".
Evidence (review §6, I-1): `/tmp/s4-clean-fails.txt` lists 18 unique failures; `/tmp/s4-clean-fork.log` (36 tests, 18 fail) shows the two extra failures are the Sepolia identity tests failing with `Error: ENOENT: no such file or directory, open '/tmp/s4-clean/wallets/agent.key'` (fresh worktree initially lacked the gitignored key files). `/tmp/s4-current-fails.txt` has exactly the 16 fork failures.

Replacement wording (both files): the clean-checkout run first failed 18 tests — the same 16 fork-dead failures plus the 2 Sepolia identity tests failing on missing gitignored keys (`ENOENT /tmp/s4-clean/wallets/agent.key`); after the keys were copied, the Sepolia identity tests passed 2/2 on the pre-Sepolia code; the 16 fork-dependent failures are identical, so the no-regression conclusion stands.

Do not change the conclusion (it stands); only the claim about the failure lists. Check the surrounding sentences in each file so the corrected paragraph reads coherently and no other "IDENTICAL" claim about the lists survives (search both files for "IDENTICAL" / "identical" and fix every occurrence that refers to the full failure lists).

## M-1 (Minor) — tokenURI(1253) wording

Files (both):
- S4 report §7 table (line ~221)
- `verification/sepolia-checks.md` line ~288

Current (wrong): `tokenURI(1253)` is "the same data: URI as 1252".
Replacement: "tokenURI(1253) = the same document as 1252 except the Sepolia registration entry names agentId 1253". (Evidence: both URIs are 973 chars, identical except at character 744.)

## M-3 (Minor) — preserve the no-regression evidence

Copy the four trace files from /tmp into `verification/` (same filenames) so the evidence survives a VM restart:
- `/tmp/s4-full-suite.log`
- `/tmp/s4-clean-fork.log`
- `/tmp/s4-clean-fails.txt`
- `/tmp/s4-current-fails.txt`

If any file is missing from /tmp, record exactly which one is missing in your report and do NOT invent its contents. Add one line in `verification/sepolia-checks.md` noting the copies (filenames + that they are the raw traces behind the 53/16/1 classification and the clean-checkout comparison).

## Constraints

- DOCS-ONLY. Do NOT re-run any test, do NOT sign, spend, or broadcast anything, do NOT touch any contract, test, or `agent.json`. Do NOT touch S6's in-flight files (`verification/sepolia-run.md`, `verification/mainnet-flip-checklist.md`, `README.md`, the plan) — S6 is assembling them in parallel; your files are the S4 report, `verification/sepolia-checks.md`, and the four trace copies only.
- Never print secrets.
- One commit, message e.g. `docs: S4 review fix loop (I-1, M-1) — precise no-regression wording, 1253 URI wording; preserve /tmp traces`.

## Report

No separate report file is needed. Return only: status, the commit, and confirmation of each fix (I-1, M-1, M-3) with the exact lines/files changed. You do NOT dispatch subagents.
