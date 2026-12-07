# Brief — Sepolia task S6: evidence + docs + mainnet-flip checklist

## Where this fits

Scoped-on-Celo, Sepolia completion — FINAL task. S1 (PARTIAL: verifier live, settlement blocked by constructor), S1b (DONE: settlement + TNGN stand-in live), S2 (COMPLETE: binding proven, review PASS), S3 (COMPLETE DONE-BLOCKED: Altana relay nonce refusal, review PASS), S4 (DONE: all Sepolia suites PASS, full suite 53/70 fork-dead, review in flight), S5 (DONE PASS: recorded Sepolia run settled, review in flight). This task assembles the evidence and docs and writes the mainnet-flip checklist. It is DOCS-ONLY: no transactions, no signing, no spending, no test re-runs that broadcast. Filing hard stop is 08:00 WAT Mon 7 Dec — be efficient.

## Sources (read them; do not re-do their work)

- S1–S5 reports: `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S{1,1b,2,3,4,5}-report.md` (S1b report filename is `sepolia-task-S1b-report.md`; S1 review is `sepolia-task-S1-review.md`)
- S1–S3 reviews: `sepolia-task-S{1,1b,2,3}-review.md` (S1b review is `sepolia-task-S1b-review.md`; S2/S3 reviews PASS, no fix loop). S4/S5 reviews are IN FLIGHT — do not wait for them; mark their review status as "pending at time of writing" in the assembled doc if they have not landed, and do NOT claim a review verdict you have not seen.
- Verification records: `verification/sepolia-registration.md`, `verification/sepolia-funding.md`, `verification/sepolia-binding.md`, `verification/sepolia-altana.md`, `verification/sepolia-checks.md`, `verification/sepolia-run-trace.md`
- Existing evidence: `evidence/LEDGER.md`, `evidence/SUBMISSION.md`, `evidence/replacement.md` (fork run — do NOT overwrite the fork evidence; the Sepolia record is separate)
- Plan: `docs/superpowers/plans/2026-12-06-scoped-celo-unified.md` (Phase 2–5 exit criteria to update)
- README: `README.md` (per-leg table to update)
- Ledger: `.superpowers/sdd/2026-12-06-scoped-celo-unified/progress.md` (Rulings 18/19/20 and the per-task record)

## Exact values (use verbatim — cross-check each against its source report before writing it)

- Sepolia chain 11142220; agentId **1252** (NOT the orphan 1253 — Ruling 20: leave it, never name it as the run's agentId); registry `0x8004A818BFB912233c491871b3d84c89A494BD9e`; agent wallet `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`.
- Sepolia verifier `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` (block 43333399; fixture-only zkey); settlement `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` (block 43333939); TNGN stand-in `0x3D9B49d4730eB8882c793d7750187B74eE26fb88` ("Sepolia Test Naira", 6 decimals, 100,000 minted to lender, 98,536,537,491 raw left after S5).
- Real Sepolia USDT `0xd077A400968890Eacc75cdc901F0356c943e4fDb` (name "Tether USD", symbol "USD₮", 6 decimals).
- Recorded run (S5): funding `0x32da1af9…` block 43336157; close `0x9b7511b4…` block 43336158, status 1, gas 413,973, sender lender EOA (fallback, NOT session-key); payout exactly 1,463,462,509 raw TNGN to RECIPIENT-DEV `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` (TEST/DEV only); settlement ends 0 TNGN / 0 USDT; tag + nonce consumed; face 1,829,328,137 / advance 1,463,462,509.
- Altana: Sepolia grant BLOCKED — relay `Invalid auth item nonce, expected 6, got 0` (S3; re-run in S4: expected 10, got 0); mainnet grant BLOCKED — relay `insufficient_funds`, needs ~22.76 CELO. Session DESIGNED-ONLY everywhere.
- Textile: NO Celo Sepolia corridor — firm quote + swap NOT RUNNABLE on Sepolia (mainnet-only); only indicative previews verified (latest: 1 USDT → 1,463.462509 cNGN, fee 0.000199 USDT).
- Full suite: 53 pass / 16 fail / 1 skip; all 16 fork-dead (ECONNREFUSED:8545), no-regression verified vs pre-Sepolia `a74b06a`. NOT green; do not present as green.
- Total Sepolia spend in the job: S1 0.02530095 + S1b 0.08358105 + S2 0.04878 + S3 0 + S4 0.11232119 + S5 0.03989010 ≈ 0.30987 CELO (re-arithmetic-check from the reports before writing it).
- Balances after S5 (Sepolia test CELO): owner ~0.8937, agent ~0.88808, lender ~3.85847. Nonces: lender 17, agent 10.

## Requirements

1. **Write `verification/sepolia-run.md`**: deployments (addresses, tx hashes, blocks, gas, costs), checks + tests per suite (pass/fail per suite, with the full-suite classification), the recorded run (per-leg table from `verification/sepolia-run-trace.md`), and a per-leg LANDED / PARTIAL / BLOCKED table covering: ERC-8004 registration, verifier, settlement, per-quote binding, Altana session, Textile conversion, recorded payout. Every claim cites its source report/record (file + section) — do not re-assert anything you cannot trace to a cited source. State the S4/S5 review status honestly (pending at time of writing, unless a review has landed before you write — check the `.superpowers/sdd/` directory first).
2. **Update the README per-leg table** (`README.md`): replace/augment the existing per-leg table with the Sepolia outcomes (same LANDED / PARTIAL / BLOCKED language, same addresses/hashes for the headline legs). Keep the tagline, problem, solution, and "what is not shown" sections intact — only the per-leg table and any directly-stale status lines change. Do NOT rename the project (name stays "Scoped-on-Celo" placeholder).
3. **Update the plan's Phase 2–5 exit criteria** (`docs/superpowers/plans/2026-12-06-scoped-celo-unified.md`): for each Phase 2–5 exit criterion, record the Sepolia outcome (met / partially met / not met) with the evidence pointer. Do not rewrite the plan's design or add new phases.
4. **Write the mainnet-flip checklist** as `verification/mainnet-flip-checklist.md` — CHECKLIST ONLY, do NOT execute anything on mainnet, do NOT broadcast, sign, or spend. It must contain, as checkable items with the exact values: (a) funding — ~30 CELO to lender `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` + 1 USDT to taker `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd` (run size 1 USDT: advance ≈1,463.46 cNGN, face ≈1,829.33 cNGN); (b) independent recipient named + consented (outside the team, not funded by Jason, non-family — RECIPIENT-DEV does NOT count); (c) Self linked-mode re-init + passport scan (DO-NOT-SCAN-YET until then); (d) mainnet ERC-8004 registration (new agentId; the Sepolia 1252 does not carry over; the fork 10310 is stale); (e) Altana mainnet grant (needs ~22.76 CELO in the wallet; relay quote first); (f) firm Textile quote + ~12h proof-of-control signature at run time (60s firm-quote TTL); (g) Loops tag code — provisional `celo_6da5a2dee2e2` re-derives from the renamed repo; a Loops-assigned code at registration must be in the suffix or txs will not be credited; (h) public entry repo; (i) demo video + Loops form; (j) filing hard stop **08:00 WAT Mon 7 Dec**, Loops closes **10:00 WAT**; (k) pre-flight re-checks (delegate, balances, tag/nonce freshness) before any mainnet close. Mark each item with its owner (Jason-only vs build) and its current state (done / open / blocked).
5. **Verify the assembled docs with read-only checks only** (spot-check the headline addresses/hashes against live Sepolia RPC where cheap — e.g. settlement code present, recipient TNGN balance, tag consumed — and record that you did). Then **commit** (one commit per document group, clear messages).

## Global constraints

- **DOCS-ONLY. Celo Sepolia read-only + local files.** No mainnet broadcast, deployment, spending, signing, or relay use. No submission, no messages to organisers/recipients.
- Do NOT re-run any test that broadcasts. Do NOT run `tests/sepolia-run.test.cjs` (a re-run is a NEW funded run). Do NOT restart Anvil. Do NOT rewrite `agent.json`. Do NOT change any contract or test. Do NOT touch `evidence/LEDGER.md`, `evidence/SUBMISSION.md`, or `evidence/replacement.md` (fork evidence — separate).
- Never print secrets. Do NOT present the Sepolia run as a closed loop, a Textile conversion, real cNGN, a session-key close, or a counted/independent payout — the honest limits go in `verification/sepolia-run.md`, the README table, and the checklist.
- Every claim in your report cites its source (report file + section, or command output for the read-only spot checks). Unverified = UNVERIFIED.
- You do NOT dispatch subagents — no helpers, no reviewer. Review arrives from the coordinator after your report.

## Report

Write your full report to `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S6-report.md` (repo-relative path from `~/workspace/scoped-celo/`) and return only status, commits, a one-line summary per document, and concerns. The report must contain: per-requirement status with evidence (source citations + read-only spot-check outputs), the paths of the four documents produced/updated, what is BLOCKED/UNVERIFIED with exact reasons, and the next step (coordinator's final report; Jason-only items remain).
