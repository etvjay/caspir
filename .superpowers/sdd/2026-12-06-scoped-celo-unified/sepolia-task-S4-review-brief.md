# Brief — Review of Sepolia task S4 (checks + tests per suite)

## What to review

Task S4's implementer report: `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S4-report.md`
Brief it worked from: `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S4-brief.md`
Commits under review (parent `ff5004a`, HEAD `e1a6d80`):
- `684fd8f` — test: failing Sepolia proof check (RED)
- `e5599ad` — feat: Sepolia proof check helper + green run
- `e5a2017` — test: Sepolia binding + Altana re-runs
- `28e849d` — docs: `verification/sepolia-checks.md` + full-suite traces
- `e1a6d80` — docs: S4 report

## Method

1. Read the report, the brief, and `verification/sepolia-checks.md`. Check every claim in the report against (a) the diff of the five commits, and (b) live READ-ONLY RPC checks against `https://celo-sepolia.drpc.org` (chain 11142220). Do NOT re-run any test that broadcasts (the binding re-run broadcasts denial txs — do not re-run it). Do NOT sign, spend, or broadcast anything. Do NOT touch the working tree except writing your review file. Read-only test re-runs (deploy/proof read paths) are permitted only if they cost 0 gas and touch no relay.
2. Verify independently where possible: commits match the report's table; the diff's file list matches; `InvoiceCloseCelo.sol` untouched; `agent.json` untouched; fork tests untouched; no secrets/key material in the diff; no mainnet chain ID / mainnet relay in any write path; the per-suite results (identity 2/2, proof 1/1, binding 7/7, Altana 3/3, deploy 4/4) are consistent with the committed test files and `verification/sepolia-checks.md`; the full-suite classification (53 pass / 16 fail / 1 skip, all 16 fork-dead ECONNREFUSED:8545) is consistent with the committed traces; the spend reconciliation (total 0.11232119 CELO; binding re-runs 0.03217624 + 0.03217804; 1253 mint 0.04796691) re-arithmetics correctly; the balances/nonces quoted (owner 0.8937, agent 0.88808, lender 3.89836; lender nonce 14, agent nonce 10) match live reads; agentId 1252 is untouched (ownerOf/getAgentWallet/tokenURI) and the settlement still points at 1252; agentId 1253 exists as described (register `0x7e11bc06…` block 43335733, setAgentURI `0xf252c4a5…` block 43335735) and is an orphan (nothing points at it).
3. Judge the two verdicts:
   - **Spec verdict (PASS / FAIL / PARTIAL):** did the work meet the brief's 6 requirements? Pay particular attention to req 5 (full-suite classification + no-regression): the brief required the fork failures to be verified identical on pre-change code, and the implementer did a clean-checkout comparison — but that comparison CAUSED the §7 incident (duplicate agentId 1253 mint, 0.04797 CELO). Judge whether the no-regression method was sound and whether the incident is a spec failure, a quality failure, or an honestly-owned accident with a recorded lesson. Also judge req 3/req 4 (binding + Altana re-runs, deploy re-run) and whether the two binding re-runs in one task (0.064 CELO) were justified by the brief.
   - **Quality verdict (PASS / FAIL):** test/code/doc quality (`src/proof/sepolia-check.cjs`, `tests/sepolia-proof.test.cjs`, `verification/sepolia-checks.md`), whether the 1253 incident is owned honestly and completely in the report and the checks file (including the root cause and the lesson for future comparisons), and whether any claim in the report or checks file overstates what was verified (e.g. "Nothing else unverified" — check it).
4. List findings with severity (Critical / Important / Minor), each with the file:line and the evidence. List anything you could NOT verify from the diff + read-only RPC (e.g. the live test runs themselves and their tx hashes — verify the hashes as receipts on-chain where the report cites them; say explicitly which ones you confirmed and which you could not).
5. State clearly whether a fix loop is needed (spec FAIL or any Critical/Important finding) or not. If a fix loop is needed, say exactly what must change. If the 1253 incident needs a coordinator decision (leave vs burn/transfer), say so explicitly — do NOT prescribe a cleanup tx yourself; the coordinator has already ruled (Ruling 20: leave it), so check the report/checks file are consistent with that ruling instead.

## Output

Write your full review to `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S4-review.md` (repo-relative from `~/workspace/scoped-celo/`) and return only: spec verdict, quality verdict, fix loop needed (yes/no + what), and the findings summary. You do NOT dispatch subagents. You do NOT commit — the coordinator commits the review.
