# Brief — Sepolia task S5: recorded Sepolia run

## Where this fits

Scoped-on-Celo, Sepolia completion. S1/S1b delivered live Sepolia deployments (verifier `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486`, settlement `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` bound to agentId 1252, TNGN stand-in `0x3D9B49d4730eB8882c793d7750187B74eE26fb88`). S2 proved per-quote binding on Sepolia (7/7, negative control PASS; re-proven in S4). S3 attempted the Altana Sepolia grant — BLOCKED on a deterministic relay nonce refusal; session DESIGNED-ONLY, so this run uses the documented lender-EOA close fallback. S4 confirmed all four Sepolia suites PASS. This task is the recorded Sepolia run: proof → lender quote → scoped close → payout, on Sepolia, with tx hashes and a per-leg table. Anvil is DEAD — do NOT restart it. S6 (evidence + mainnet-flip checklist) follows; be efficient — filing hard stop is 08:00 WAT Mon 7 Dec.

## Exact values (use verbatim)

- Sepolia RPC: `https://celo-sepolia.drpc.org`, chain ID `11142220`.
- Sepolia agentId **1252** (NOT the orphan 1253 — Ruling 20: leave 1253 alone, never name it as the run's agentId), registry `0x8004A818BFB912233c491871b3d84c89A494BD9e`, agent wallet `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`.
- Sepolia verifier `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` (fixture-only zkey — record that wherever it is deployed).
- Sepolia settlement `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` (delegate bound to agentId 1252; `currentDelegate()` = agent wallet — verify before the run).
- TNGN stand-in `0x3D9B49d4730eB8882c793d7750187B74eE26fb88` ("Sepolia Test Naira", 6 decimals; NOT real cNGN — label it so everywhere). Lender holds 100,000 TNGN.
- Real Sepolia USDT `0xd077A400968890Eacc75cdc901F0356c943e4fDb` (name "Tether USD", symbol "USD₮", 6 decimals). The settlement holds 0 USDT; expect the USDT excess leg to return 0.
- Recipient: RECIPIENT-DEV `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` — team-generated TEST/DEV ONLY, NOT independent. Never present this payout as a counted or independent payout.
- Balances (Sepolia test CELO, after S4): owner ~0.8937, agent ~0.88808, lender ~3.89836; nonces lender 14, agent 10.
- Run economics (1 USDT run size, at the recorded preview rate): advance EXACTLY **1,463,462,509** raw TNGN (≈1,463.46 units); face **1,829,328,137** raw — the smallest integer face whose 80% covers the advance (0.8 × 1,829,328,137 = 1,463,462,509.6 ≥ 1,463,462,509). Do NOT use face 1,829,328,136: its 80% is 1,463,462,508.8, which is BELOW the advance and would fail the proof. Verify the proof verifies (locally and against the live Sepolia verifier) BEFORE broadcasting anything that depends on it.
- S2 control nonces 1796618480430–1796618480432 and the S4 run nonce 1796619429927 are unconsumed — do NOT reuse any of them. Generate a FRESH tag and a FRESH nonce for this run.

## Requirements (TDD — failing test first)

1. **Write the failing test first** (`tests/sepolia-run.test.cjs` or equivalent — do not touch fork tests): the recorded Sepolia run end-to-end — fresh proof for the run economics above, lender-signed quote, agent Accept, settlement funded with exactly the advance in TNGN, `close()` executed via the LENDER EOA (documented fallback — the Altana session is blocked, so no session key exists), asserting the recipient receives exactly 1,463,462,509 raw TNGN, the settlement ends with 0 TNGN and 0 USDT, and the tag is consumed. Run it and confirm it FAILS (no run has settled anything on Sepolia yet).
2. **Pre-flight (read-only):** confirm `currentDelegate()` = agent wallet, `getAgentWallet(1252)` = agent wallet, settlement TNGN = 0, settlement USDT = 0, lender TNGN = 100,000,000,000 raw, and the fresh tag/nonce are unconsumed. Record command output. If the delegate is not the agent wallet, STOP and report (do not re-point anything yourself).
3. **Generate the fresh proof** for face 1,829,328,137 / advance 1,463,462,509 and verify it against the LIVE Sepolia verifier before use. Record generation timing and the verify result.
4. **Lender-signed quote + agent Accept:** build the quote for the run terms (same EIP-712 shape as S2), sign with the lender key, Accept with the agent key (current delegate). Record the quote hash, signatures, and any Accept tx (or off-chain Accept if the flow is off-chain — record exactly which it is, as S2 did).
5. **Fund the settlement** with EXACTLY 1,463,462,509 raw TNGN from the lender (one transfer tx; record hash, block, gas). No USDT funding (settlement holds 0 USDT; the excess leg returns 0 — that is the honest Sepolia shape, not a gap to fill).
6. **Execute `close()` via the lender EOA** with the run's fresh tag/nonce/quote/proof. Record the tx hash, block, gas, and receipt status. This is the documented fallback, NOT a session-key close — label it so in every doc. If `close()` reverts, record the exact revert reason and STOP — do NOT retry with different terms; a reverted run is a finding, not a prompt to improvise.
7. **Verify on-chain with independent read calls** (cast/viem against drpc Sepolia): recipient TNGN balance increased by exactly 1,463,462,509 raw; settlement TNGN = 0 and USDT = 0 after; the run tag is consumed (`financed(tag)` true); the run nonce is consumed; `currentDelegate()` still = agent wallet.
8. **Record the run trace** in `verification/sepolia-run-trace.md` (per-leg table: proof / quote / Accept / funding / close / payout, each with tx hash or off-chain marker, block, gas, and outcome) and **run the test to verify it passes**, then **commit** (one commit per step-group, clear messages).

## Global constraints

- **Celo Sepolia ONLY.** No mainnet broadcast, deployment, or spending. No real funds (test CELO only). No submission, no messages to organisers/recipients.
- Do NOT attempt the Celo Sepolia faucet agent-key flow; do not sign any challenge for any agentId other than Sepolia agentId 1252, never agentId-2, never 1253.
- Do NOT attempt the Self passport scan.
- Never print secrets. Keys in `wallets/*.key`, chmod 600, gitignored — run time only.
- Do NOT restart Anvil. Do NOT rewrite `agent.json`. Do NOT change `InvoiceCloseCelo.sol` or any fork test. Do NOT deploy anything new (no new contracts, no new tokens).
- Do NOT present this run as a closed loop, as a Textile conversion, as real cNGN, or as a counted/independent payout. The honest limits, stated in every doc: Textile has NO Celo Sepolia corridor (mainnet-only); the Sepolia close settles in stand-in TNGN, NOT real cNGN; the payout goes to RECIPIENT-DEV (TEST/DEV only); the close was executed by the lender EOA, NOT a session key (Altana session blocked, S3). The per-quote binding (S2/S4) is what this run proves on Sepolia, plus the exact-advance payout mechanics.
- If total spend in this task exceeds ~0.1 CELO, STOP and report (expected: funding transfer + close ≈ 0.02 CELO).
- Every claim in your report cites command output. Unverified = UNVERIFIED, failed = FAILED/BLOCKED with the exact error.
- You do NOT dispatch subagents — no helpers, no reviewer. Review arrives from the coordinator after your report.

## Report

Write your full report to `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S5-report.md` (repo-relative path from `~/workspace/scoped-celo/`) and return only status, commits, a one-line test summary, and concerns. The report must contain: per-requirement status with evidence (commands + outputs / tx hashes / blocks / gas / spend), the per-leg table, what is BLOCKED/UNVERIFIED with exact reasons, the honest-limits statement, and the next step (S6).
