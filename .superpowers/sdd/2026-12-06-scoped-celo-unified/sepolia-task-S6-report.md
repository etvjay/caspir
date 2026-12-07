# Report — Sepolia task S6: evidence + docs + mainnet-flip checklist

**Status: DONE.** All four required documents produced/updated, each
committed locally. DOCS-ONLY throughout: no transactions, no signing,
no spending, no test re-runs that broadcast. No subagents used. No
secrets printed. No `evidence/` file touched; no contract/test change;
no Anvil restart; no `agent.json` rewrite.

- Workspace: `~/workspace/scoped-celo/` (local git only, no remote,
  no push).
- Date: 2026-12-07 ~06:20–06:40 WAT.
- Network for spot checks: Celo Sepolia ONLY, chain 11142220, RPC
  `https://celo-sepolia.drpc.org` (read-only `cast` calls).

## Per-requirement status

### Req 1 — `verification/sepolia-run.md` — DONE

Assembled evidence record: deployments (addresses, tx hashes, blocks,
gas, costs), checks + tests per suite (identity 2/2, proof 1/1, binding
7/7 + Altana 3/3, payout 4/4, recorded run 5/5, full suite 53/70
fork-dead), the recorded run per-leg table (from
`verification/sepolia-run-trace.md`), a per-leg LANDED / PARTIAL /
BLOCKED table (registration, verifier, settlement, binding, Altana,
Textile, recorded payout), spend reconciliation, and a review-status
table. Every claim cites its source report/record (file + section).

Headline values cross-checked against source reports before writing:
agentId 1252 (orphan 1253 named only as the orphan, never as the run's
agentId, per Ruling 20); verifier `0xe1b0A5055…` block 43333399
(fixture-only zkey); settlement `0x3C870b25…` block 43333939; TNGN
`0x3D9B49d4730eB8882c793d7750187B74eE26fb88` (98,536,537,491 raw left
after S5); funding `0x32da1af9…` block 43336157 + close `0x9b7511b4…`
block 43336158 status 1 gas 413,973, sender lender EOA (fallback, NOT
session-key); payout exactly 1,463,462,509 raw TNGN to RECIPIENT-DEV
`0xC933D26230F9D2124b315b037c71d7DC7271EFBF` (TEST/DEV only); Altana
BLOCKED both chains (Sepolia relay nonce refusal, mainnet
insufficient_funds ~22.76 CELO); Textile NOT RUNNABLE on Sepolia; full
suite 53/70 fork-dead, NOT green.

Total Sepolia job spend re-arithmetic-checked in S6 from the reports:
0.02530095 (S1) + 0.08358105 (S1b) + 0.04878 (S2) + 0 (S3) +
0.11232119 (S4) + 0.03989010 (S5) = **0.30987329 ≈ 0.30987 CELO**. ✓

**Review status — changed while S6 was running, recorded honestly:**
when S6 started, no S4/S5 review file existed, so the first draft of
`sepolia-run.md` marked both "pending at time of writing" (checked
~06:20 WAT). During S6, the S4 review landed (commit `71414ca`:
Spec PASS, Quality PASS, docs-only fix loop I-1/M-1/M-3) and its fix
loop was applied (commit `7af93e4`: precise no-regression wording —
clean-checkout run first failed 18 tests, not 16 — and 1253 tokenURI
wording). S6 updated `sepolia-run.md` to record the S4 verdict and
adopted the corrected wording. Then the S5 review landed (commit
`4d2a388`: Spec PASS, Quality PASS, no fix loop; two Minors M-1/M-2,
both already honestly recorded in `sepolia-run.md` §8). S6 updated
the record again. **All six reviews are now in: S1 Spec FAIL (PARTIAL)
/ Quality PASS; S1b PASS/PASS; S2 PASS/PASS; S3 PASS/PASS; S4
PASS/PASS (fix loop applied); S5 PASS/PASS (no fix loop).** No review
is pending.

**Read-only spot checks (S6, `cast` vs drpc Sepolia, ~06:20 WAT):**
chain 11142220; settlement code present; verifier code present;
recipient TNGN 1,463,462,509; lender TNGN 98,536,537,491; settlement
TNGN 0; `financed(run tag)` true; `usedQuote(run nonce)` true;
`currentDelegate()` = agent wallet `0xfae2217e…`; close receipt
`0x9b7511b4…` block 43336158, gas 413,973, status 1, logs = TNGN
Transfer settlement → RECIPIENT-DEV 1,463,462,509 + `Financed` with
quote digest `0x4a0f5359…`; funding receipt `0x32da1af9…` block
43336157, gas 51,627, status 1. All match the S5 report. Full output
is in `verification/sepolia-run.md` §6.

### Req 2 — README per-leg table — DONE

`README.md` updated: LANDED definition extended to Sepolia; verifier
row now LANDED (fork + Sepolia); settlement row added (LANDED, Sepolia);
per-quote binding row added (LANDED, Sepolia); Altana row now records
both refusals (mainnet `insufficient_funds`, Sepolia nonce refusal);
Textile row adds the Sepolia corridor block + latest 1 USDT preview;
recorded Sepolia run row added (LANDED, stand-in, TEST/DEV only, with
all honest limits). Tagline, problem, solution kept intact; project
NOT renamed (still "Scoped-on-Celo" placeholder). Directly-stale
status lines updated: the "every tx hash is Anvil-fork except the two
Sepolia txs" intro, the "No live Altana session" / "No mainnet
transaction" bullets, the "No Sepolia leg except identity" bullet
(now "Sepolia is not a closed loop"), and roadmap item 3.

### Req 3 — Plan Phase 2–5 exit criteria — DONE

`docs/superpowers/plans/2026-12-06-scoped-celo-unified.md`: each
Phase 2–5 exit criterion now carries a Sepolia outcome (met /
partially met / not met / no Sepolia evidence) with evidence pointers,
as amendments — design untouched, no phases added:
- Phase 2: (3) MET, re-confirmed (identity 2/2); (1)–(2) STALE (fork
  dead); (4) open (Self scan DO-NOT-SCAN-YET); orphan 1253 per Ruling 20.
- Phase 3: (1) NOT MET anywhere (no session granted); (2) no Sepolia
  evidence; (3) PARTIALLY MET (wrong-hash + rotated-out denials MET,
  expired quote untested on Sepolia); (4) PARTIAL (binding proven by
  denials; the landing close is S5's run, not a negative control);
  (5) MET as a document.
- Phase 4: (1) PARTIALLY MET (exact advance paid, stand-in TNGN,
  excess leg 0); (2) NOT MET (firm quote BLOCKED, no Sepolia corridor);
  (3) NOT MET as written on Sepolia (close settled, no Textile swap,
  no session key); (4) no Sepolia evidence (tag PROVISIONAL);
  (5) no Sepolia change.
- Phase 5: (1) PARTIALLY MET (fork run done; Sepolia run settled but
  not end-to-end); (2) NOT MET as written (`evidence/LEDGER.md` not
  updated — Sepolia table lives in `verification/sepolia-run.md` §4);
  (3) unchanged; (4) NOT MET (recipient still TBD); (5) OPEN (nothing
  filed; hard stop 08:00 WAT Mon 7 Dec).

### Req 4 — `verification/mainnet-flip-checklist.md` — DONE

CHECKLIST ONLY, nothing executed. Contains all required items with
exact values: (a) funding ~30 CELO to lender
`0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` + 1 USDT to taker
`0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd` (run size 1 USDT: advance
≈1,463.46 cNGN, face ≈1,829.33 cNGN); (b) independent recipient named
+ consented (outside the team, not funded by Jason, non-family;
RECIPIENT-DEV does NOT count); (c) Self linked-mode re-init + scan
(DO-NOT-SCAN-YET until then); (d) mainnet ERC-8004 registration (new
agentId; Sepolia 1252 does not carry over; fork 10310 stale);
(e) Altana mainnet grant (needs ~22.76 CELO; relay quote first);
(f) firm Textile quote + ~12h proof-of-control at run time (60s
firm-quote TTL); (g) Loops tag code (provisional `celo_6da5a2dee2e2`
re-derives from the renamed repo; Loops-assigned code must be in the
suffix or txs will not be credited); (h) public entry repo; (i) demo
video + Loops form; (j) filing hard stop 08:00 WAT Mon 7 Dec, Loops
closes 10:00 WAT; (k) pre-flight re-checks (delegate, balances,
tag/nonce freshness) before any mainnet close. Every item is marked
with owner (Jason-only vs build) and current state (done / open /
blocked); a summary table closes the file. Current state: everything
open or blocked — nothing on the checklist is done.

### Req 5 — Verify + commit — DONE

Read-only spot checks as in Req 1 (§6 of `sepolia-run.md`). Commits
(local only, no push):

| Commit | Change |
|---|---|
| `5068f43` | docs: Sepolia task S4 full-suite logs + clean-checkout failure lists (leftover uncommitted S4 artifacts) |
| `e9c3e5e` | docs: Sepolia evidence record — deployments, suites, recorded run, per-leg table (task S6) |
| `3a0f3fd` | docs: Sepolia evidence record — record S4 review PASS/PASS + fix-loop wording (task S6) |
| `e145292` | docs: README per-leg table — Sepolia outcomes (task S6) |
| `e8809f9` | docs: plan Phase 2–5 exit criteria — Sepolia outcomes + evidence pointers (task S6) |
| `3d65fb4` | docs: mainnet-flip checklist (task S6) |
| (this report) | docs: this report + final S5-review update to `sepolia-run.md` |

## Documents produced / updated

- `verification/sepolia-run.md` (new) — assembled Sepolia evidence record.
- `README.md` (updated) — per-leg table with Sepolia outcomes.
- `docs/superpowers/plans/2026-12-06-scoped-celo-unified.md` (updated) — Phase 2–5 exit criteria with Sepolia outcomes + evidence pointers.
- `verification/mainnet-flip-checklist.md` (new) — mainnet-flip checklist only.
- `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S6-report.md` (this report).

## What is BLOCKED / UNVERIFIED

- **Altana session (both chains) — BLOCKED.** Sepolia: deterministic
  relay nonce refusal; mainnet: `insufficient_funds`, ~22.76 CELO
  needed. The wrong-chain-nonce diagnosis is INFERRED, not proven
  (S3 report §7). A fresh nonce-0 admin EOA grant is UNTESTED and
  out of bounds (needs Jason's decision as a new task).
- **Textile conversion on Sepolia — BLOCKED (by design).** No Celo
  Sepolia corridor; firm quote + swap are mainnet-only.
- **Full suite — NOT green.** 53/70, all 16 failures fork-dead,
  no-regression verified (S4 report §2, as corrected by the S4 review
  fix loop: clean-checkout run first failed 18, then 16 identical
  after keys copied).
- **S2 sabotage RED-run tx hash — NOT RECORDED** (S2 report §7).
- **S5 RED-run "1 pass, 4 fail" summary line — NOT CAPTURED** (S5
  report §6; S5 review finding M-1).
- **Revert reasons in S2/S5 — surfaced by post-hoc simulation, not
  from receipts** (S2 report §7; S5 report §6; S5 review finding M-2).
- **Not attempted anywhere in S1–S5:** Self passport scan; faucet
  agent-key flow; signing any challenge for any agentId other than
  Sepolia 1252; Anvil restart; `agent.json` rewrite; mainnet anything.

## Concerns for the coordinator

1. **The S4/S5 reviews landed mid-task.** The S6 record was written
   against "review pending" and updated twice as the reviews arrived.
   Both are now recorded (S4 PASS/PASS + docs-only fix loop applied;
   S5 PASS/PASS, no fix loop). No review is pending; nothing in the
   S6 docs rests on an unseen verdict.
2. **An S6 commit swept in uncommitted S4 files.** The first
   `sepolia-run.md` commit (`6e44393`, since reset) also contained
   four uncommitted S4 artifacts (`verification/s4-*.log` /
   `s4-*.txt`). I reset it and recommitted them separately as
   `5068f43` with an S4-labelled message, then `sepolia-run.md`
   alone as `e9c3e5e`. The S4 fix loop later referenced those traces
   in `verification/sepolia-checks.md` §5, so committing them was
   correct; the split keeps each commit's message true.
3. **Parallel commits moved HEAD during S6** (S4 review `71414ca`,
   S4 fix loop `7af93e4`, S5 review `4d2a388`). S6's edits were all
   to files no other agent was editing, and the final `git status`
   is clean apart from this report — but the coordinator should
   confirm no other in-flight work was in the tree when S6 committed.
4. **Phase 5 criterion (2) is deliberately NOT MET as written.**
   `evidence/LEDGER.md` was not updated with the Sepolia legs
   because S6 is forbidden to touch `evidence/`; the Sepolia
   per-leg table lives in `verification/sepolia-run.md` §4. If the
   coordinator wants the fork ledger to carry the Sepolia legs, that
   is a separate, explicitly-scoped decision.
5. **The checklist is entirely open.** Every mainnet-flip item is
   open or blocked, and the filing hard stop is 08:00 WAT Mon 7 Dec
   — under 1.5 hours from this report. The Jason-only items
   (funding, recipient, Self scan, video, form) are the critical path.

## Next step

Coordinator's final report; Jason-only items remain (independent
recipient, Altana session, trusted setup for the verifier, funding,
Self scan, video + form, mainnet flip itself). S6 is the final Sepolia
task — no further Sepolia work is scoped.
