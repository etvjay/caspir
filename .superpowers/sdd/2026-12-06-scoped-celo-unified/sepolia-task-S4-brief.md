# Brief — Sepolia task S4: checks + tests per suite

## Where this fits

Scoped-on-Celo, Sepolia completion. S1/S1b delivered live Sepolia deployments (verifier `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486`, settlement `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` bound to agentId 1252, TNGN stand-in `0x3D9B49d4730eB8882c793d7750187B74eE26fb88`). S2 proved per-quote binding on Sepolia (7/7, negative control PASS). S3 attempted the Altana Sepolia grant and is BLOCKED on a deterministic relay nonce refusal (0 CELO spent; session DESIGNED-ONLY). This task runs the checks + tests per suite against Sepolia and records pass/fail per suite. Anvil is DEAD — do NOT restart it. S5 (recorded Sepolia run) and S6 (evidence + mainnet-flip checklist) follow; S4 must be efficient — filing hard stop is 08:00 WAT Mon 7 Dec, and S4 does no new feature work.

## Exact values (use verbatim)

- Sepolia RPC: `https://celo-sepolia.drpc.org`, chain ID `11142220`.
- Sepolia agentId **1252**, registry `0x8004A818BFB912233c491871b3d84c89A494BD9e`, agent wallet `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`.
- Sepolia verifier `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` (block 43333399; fixture-only zkey — record that wherever it is deployed).
- Sepolia settlement `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` (block 43333939; delegate bound to agentId 1252).
- TNGN stand-in `0x3D9B49d4730eB8882c793d7750187B74eE26fb88` ("Sepolia Test Naira", 6 decimals; NOT real cNGN — label it so everywhere).
- Real Sepolia USDT `0xd077A400968890Eacc75cdc901F0356c943e4fDb` (name "Tether USD", symbol "USD₮", 6 decimals).
- Balances (Sepolia test CELO, after S3 — 0 spent in S3): owner ~0.8937, agent ~0.94614, lender ~3.9526.
- S2 control nonces 1796618480430–1796618480432 are unconsumed (do NOT reuse them; S5 needs fresh ones).

## Requirements (TDD — failing test first where new tests are written; re-runs of existing suites do not need a new RED)

1. **Identity suite (Sepolia):** live read-only checks — `ownerOf(1252)` = agent wallet, `getAgentWallet(1252)` = agent wallet, `tokenURI(1252)` matches disk `src/identity/agent.json`. Record command output. If a check fails, that is a finding, not a reason to edit the registry.
2. **Proof suite (Sepolia):** generate a fresh Groth16 proof (face 200,000,000 / advance 160,000,000 — the S2 economics, NOT the 100/80 fixture) and verify it against the LIVE Sepolia verifier (`verifyProof` true), plus a tampered proof (`verifyProof` false). These are read-only `eth_call`s — no spend. Record the proof generation timing and the call results.
3. **Authority suite (Sepolia):** re-run `tests/sepolia-binding.test.cjs` live (it broadcasts denial txs with fresh tags/nonces — record every new tx hash/block/gas; expected spend ~0.05 CELO) and `tests/sepolia-altana.test.cjs` (0-spend: quote + deterministic relay refusal — record that the refusal is unchanged). Confirm the delegate is still the agent wallet afterwards (`currentDelegate()` + `getAgentWallet(1252)`).
4. **Payout suite (Sepolia):** re-run `tests/sepolia-deploy.test.cjs` (read-only; needs the `SEPOLIA_*_ADDRESS` env vars set — S3 noted a first run failed 3/3 on unset env, which is a missing-env failure, not a regression). Record the settlement's TNGN balance (expect 0 — S5 funds it) and confirm `close()` has settled nothing on Sepolia yet.
5. **Full `npm test` classification:** run the full suite once. It WILL show fork-dependent failures (dead Anvil, ECONNREFUSED:8545). Classify every failure: fork-dead (connection error) vs REAL. For any failure that is NOT a connection error, investigate it as a possible regression before reporting. Do NOT present the full suite as green. If you claim no-regression for the fork-dead failures, verify they are identical on pre-change code (e.g. `git stash` the S1–S4 changes is NOT acceptable — instead run the fork-dependent suites against a clean checkout of the pre-Sepolia commit in /tmp and compare the failure lists; if that is impractical in the time available, record the fork failures as UNVERIFIED-for-no-regression rather than claiming it).
6. **Record everything** in a new file `verification/sepolia-checks.md`: one per-suite section (identity / proof / authority / payout / full-suite classification) with pass/fail, command output, tx hashes, blocks, gas, and spend. Then **commit** (one commit per step-group, clear messages).

## Global constraints

- **Celo Sepolia ONLY.** No mainnet broadcast, deployment, or spending. No real funds (test CELO only). No submission, no messages to organisers/recipients.
- Do NOT attempt the Celo Sepolia faucet agent-key flow; do not sign any challenge for any agentId other than Sepolia agentId 1252, never agentId-2.
- Do NOT attempt the Self passport scan.
- Never print secrets. Keys in `wallets/*.key`, chmod 600, gitignored — run time only.
- Do NOT restart Anvil. Do NOT rewrite `agent.json`. Do NOT change `InvoiceCloseCelo.sol` or any fork test. Do NOT deploy anything new (no new contracts, no new tokens).
- Do NOT execute a `close()` that settles anything — S5 owns the recorded run. (The S2-style denial txs in req 3 are reverted by design and settle nothing; that is fine.)
- If total spend in this task exceeds ~0.2 CELO, STOP and report (expected: ~0.05 for the binding re-run, 0 elsewhere).
- Every claim in your report cites command output. Unverified = UNVERIFIED, failed = FAILED/BLOCKED with the exact error.
- You do NOT dispatch subagents — no helpers, no reviewer. Review arrives from the coordinator after your report.

## Report

Write your full report to `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S4-report.md` (repo-relative path from `~/workspace/scoped-celo/`) and return only status, commits, a one-line test summary per suite, and concerns. The report must contain: per-suite status with evidence (commands + outputs / tx hashes / blocks / gas / spend), the full-suite failure classification table, what is BLOCKED/UNVERIFIED with exact reasons, and the next step (S5).
