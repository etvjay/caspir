# Report — Sepolia task S5: recorded Sepolia run

**Status: DONE — PASS.** The recorded Sepolia run settled on live
Sepolia: proof verified against the live Sepolia verifier,
lender-signed quote + agent Accept, settlement funded with exactly
the advance in stand-in TNGN, `close()` executed by the lender EOA
(documented Altana fallback) and succeeded, RECIPIENT-DEV received
exactly 1,463,462,509 raw TNGN, the settlement ends 0 TNGN / 0 USDT,
and the run tag and nonce are consumed.

- Workspace: `~/workspace/scoped-celo/` (local git only, HEAD
  `a45256d` before this task; no remote, no push).
- Date: 2026-12-07 ~06:07–06:20 WAT.
- Network: Celo Sepolia ONLY, chain 11142220, RPC
  `https://celo-sepolia.drpc.org`. No mainnet anything, no real funds.
- Total spend: **0.03989010 Sepolia CELO** (green run 0.02328047 +
  TDD RED sabotage run 0.01660963 — reconciled exactly against the
  lender balance delta below), well under the brief's ~0.1 CELO stop.
- Anvil NOT restarted, fork tests NOT touched, `agent.json` NOT
  rewritten, `InvoiceCloseCelo.sol` NOT changed (verified: `git
  status` clean apart from this task's files; `git diff` empty).

## Honest limits (read first — stated in every doc this task wrote)

- **Not a closed loop.** Textile has NO Celo Sepolia corridor
  (mainnet-only), so there is no USDT -> cNGN conversion on Sepolia.
  The close settles in the stand-in TNGN ("Sepolia Test Naira"),
  NOT real cNGN.
- **Not a counted or independent payout.** The payout goes to
  RECIPIENT-DEV `0xC933D26230F9D2124b315b037c71d7DC7271EFBF`
  (TEST/DEV only). The independent recipient is still TBD.
- **Not a session-key close.** The close was executed by the lender
  EOA (documented fallback). The Altana session is BLOCKED (S3/S4
  deterministic relay nonce refusal), so no session key exists.
- **Fixture-only verifier.** The Groth16 verifier
  `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` is built from a
  fixture-only zkey (single-operator setup), not a trusted setup —
  never use it for real financing.
- What this run proves on Sepolia is the per-quote binding (S2/S4)
  plus the exact-advance payout mechanics.

## Commits (local only, no remote, no push)

| Commit | Change |
|---|---|
| `5b5dba3` | test: failing Sepolia recorded run (task S5) — `tests/sepolia-run.test.cjs` (TDD RED, see §1) |
| `982e5e0` | test: Sepolia recorded run passes 5/5 (task S5) — `verification/sepolia-run-trace.md` (green run) |
| (this report) | docs: this report |

No commit contains `wallets/`, `*.key`, or any private key material.
No private key was printed anywhere in this task. Keys were read at
run time only.

## 1. TDD — RED observed (sabotage run), then GREEN

The test self-executes the run, so a first full run can pass
outright; discrimination was demonstrated by a sabotage run, the same
revert-and-must-fail pattern Task S2 used — with the sabotage chosen
so it cannot pollute the green run:

- **RED (sabotage, `S5_SKIP_FUNDING=1`): 1 pass, 4 fail.** The
  funding leg was skipped, so the settlement stayed empty and the
  close reverted `PayoutFailed`; the funding, close, verify, and
  record tests all failed while pre-flight passed. This proves the
  test asserts the settled state, not merely "close did not revert".
  A funding-amount sabotage was deliberately NOT used: mis-funded
  TNGN cannot be withdrawn from the settlement and would have
  polluted the green run's exact-balance assertions.
- **RED close (recovered from chain, independently verified):**

| Field | Value |
|---|---|
| Close tx | `0x0cc65729ef438ef5c955fd1d8bf629e2fc535fe5360c9a546497f8b5620908ec` |
| Block / gas / gas price | 43336097 / 332,186 / 50.001 gwei |
| Status | 0 (failed); cost 0.01660963 CELO |
| Revert reason | `PayoutFailed` — revert signature `0x3b1ab104`, confirmed by `cast sig "PayoutFailed()"` = `0x3b1ab104` and by post-hoc simulation with the decoded calldata |
| Terms (decoded from calldata) | amountIn `1,000,000`, advance `1,463,462,509`, recipient RECIPIENT-DEV, deadline `1796706476`, nonce `1796620076910` (fresh, not an S2/S4 nonce) |
| Tag (signals[0], decoded) | `2565252874447415924722933676548014092972820420525141684697603913520181771692` |
| After | settlement TNGN still `0`; `financed(redTag)` = false; `usedQuote(1796620076910)` = false — the revert consumed nothing |

- **GREEN (full run, no sabotage): 5 pass, 0 fail** in 15.7 s
  (`node --test tests/sepolia-run.test.cjs`).

## 2. Pre-flight verification (read-only, before any tx)

All via `cast` against `https://celo-sepolia.drpc.org` (~06:07 WAT,
block 43336031), matching the brief exactly:

- Chain `11142220`; balances owner 0.89370020, agent 0.88808306,
  lender 3.89836354 Sepolia CELO; nonces lender 14, agent 10.
- `currentDelegate()` = agent wallet
  `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`;
  `getAgentWallet(1252)` = agent wallet.
- Settlement TNGN balance = `0`, settlement USDT balance = `0`.
- Lender TNGN balance = `100,000,000,000` raw (100,000 TNGN).
- Recipient (RECIPIENT-DEV) TNGN balance before = `0`.
- Gas price 50.001 gwei (base fee 50 gwei, pinned, as in S1–S4).
- The in-test pre-flight re-checked all of the above plus the fresh
  tag/nonce unconsumed before the run.

## 3. Per-requirement status

### Req 1 — Failing test first (`tests/sepolia-run.test.cjs`) — DONE

See §1. RED 1 pass / 4 fail (sabotage), then GREEN 5/5.

### Req 2 — Pre-flight (read-only) — DONE

See §2. Delegate was the agent wallet, so no stop was triggered
and nothing was re-pointed.

### Req 3 — Fresh proof, verified against the LIVE Sepolia verifier before use — DONE

| Field | Value |
|---|---|
| Face / advance | `1,829,328,137` / `1,463,462,509` raw (80% of face = 1,463,462,509.6 ≥ advance; face 1,829,328,136 was NOT used) |
| amountIn / business / asset | `1,000,000` raw (1 USDT) / `7` / uint160(TNGN stand-in) |
| Quote digest | `0x4a0f5359b9493d5e3cf1ae29eeff306d03fb8c013763952a6fedf83b4c43ae2a` (settlement-computed, `quoteDigest`) |
| Proof generation | 7,120 ms |
| Local + live verifier | `true` (verified in-test via `verifyProof` on `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` before any broadcast) |
| Tag (fresh) | `3653462144775029696539141870670799995472323142835448910185303990296268158485` |
| Nonce (fresh) | `1796620133634` (Date.now()-based; not 1796618480430–1796618480432 or 1796619429927) |

### Req 4 — Lender-signed quote + agent Accept — DONE

Off-chain EIP-712, same shape as S2: the lender signed the Quote
(domain `InvoiceClose`/`1`/11142220/settlement), the agent wallet
(the current delegate) signed the Accept
(`acceptanceDigest(quote, tag)`). No Accept tx exists — the flow is
off-chain, exactly as S2 recorded it. Quote digest
`0x4a0f5359b9493d5e3cf1ae29eeff306d03fb8c013763952a6fedf83b4c43ae2a`;
the `Financed` event log on the close receipt carries the same
quote digest as a topic, confirming the on-chain quote matches the
signed one.

### Req 5 — Fund the settlement with EXACTLY the advance — DONE

| Field | Value |
|---|---|
| Funding tx | `0x32da1af9e93f81cd2452b19cd207582ec52fd5c5b3b2c0fff4a000bbfe93fdce` |
| Block / gas / gas price | 43336157 / 51,627 / 50.001 gwei |
| Cost | 0.00258140 CELO |
| Transfer | lender -> settlement, exactly `1,463,462,509` raw TNGN (Transfer log: data `0x…0573aaa6d` = 1,463,462,509) |
| Settlement TNGN after funding | exactly `1,463,462,509` (asserted in-test); lender TNGN fell by exactly the advance |

No USDT was funded: the settlement holds 0 USDT and the excess leg
returns 0 — the honest Sepolia shape, not a gap to fill.

### Req 6 — Execute `close()` via the LENDER EOA — DONE

| Field | Value |
|---|---|
| Close tx | `0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701` |
| Block / gas / gas price | 43336158 / 413,973 / 50.001 gwei |
| Cost | 0.02069906 CELO |
| Sender | lender EOA `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` (the governed caller) |
| Receipt status | 1 (success) — no revert, no retry |

This is the documented fallback, NOT a session-key close: the
Altana session is blocked (S3/S4 deterministic relay nonce
refusal), so no session key exists. Labelled so in the test, the
trace, and this report.

### Req 7 — Verify on-chain with independent read calls — DONE

All via `cast` against drpc Sepolia after the run (block 43336178),
plus receipt inspection:

- Recipient TNGN after = `1,463,462,509` raw (before `0`; delta
  exactly the advance).
- Settlement TNGN after = `0`; settlement USDT after = `0`.
- Lender TNGN after = `98,536,537,491` raw (= 100,000,000,000 −
  1,463,462,509 exactly).
- `financed(3653462144775029696539141870670799995472323142835448910185303990296268158485)`
  = `true`; `usedQuote(1796620133634)` = `true`.
- `currentDelegate()` still = agent wallet.
- Close receipt logs: (1) TNGN Transfer settlement ->
  RECIPIENT-DEV, amount `0x…0573aaa6d` = 1,463,462,509; (2)
  `Financed` from the settlement, topics tag / quote
  `0x4a0f5359…` / recipient, data advance 1,463,462,509. No USDT
  Transfer log exists — the excess leg returned 0, as expected.
- Funding receipt log: TNGN Transfer lender -> settlement, amount
  1,463,462,509.

### Req 8 — Record the run trace + test passes + commit — DONE

`verification/sepolia-run-trace.md` was written by the passing test
(commit `982e5e0`); the per-leg table is reproduced in §4 below.
One commit per step-group (see the commit table above).

## 4. Per-leg table (green run)

| Leg | Tx | Block | Gas used | Cost | Outcome |
|---|---|---|---|---|---|
| Proof | off-chain (fresh for these economics; verified against the live Sepolia verifier before use, 7,120 ms) | — | — | 0 | verifies on live verifier |
| Quote + Accept | off-chain EIP-712 (lender-signed Quote, agent Accept by the current delegate; quote `0x4a0f5359b9493d5e3cf1ae29eeff306d03fb8c013763952a6fedf83b4c43ae2a`) | — | — | 0 | signed by lender + agent wallet |
| Funding | `0x32da1af9e93f81cd2452b19cd207582ec52fd5c5b3b2c0fff4a000bbfe93fdce` | 43336157 | 51,627 | 0.00258140 CELO | lender -> settlement, exactly `1,463,462,509` raw TNGN |
| Close (lender EOA fallback) | `0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701` | 43336158 | 413,973 | 0.02069906 CELO | status `success` — settled |
| Payout | (in the close tx) | 43336158 | — | — | recipient +exactly `1,463,462,509` raw TNGN; settlement 0 TNGN / 0 USDT after |

## 5. Spend reconciliation

| Leg | Spend (CELO) |
|---|---|
| TDD RED sabotage close (reverted `PayoutFailed`) | 0.01660963 |
| Green funding transfer | 0.00258140 |
| Green close (success) | 0.02069906 |
| Green run subtotal | 0.02328047 |
| **Task total** | **0.03989010** |

Under the brief's ~0.1 CELO stop. Reconciliation: lender CELO
3,898,363,539,953,927,356 → 3,858,473,442,167,927,356, delta
exactly 39,890,097,786,000,000 wei = 0.03989010 CELO — matches the
receipt gas figures to the wei (332,186 + 51,627 + 413,973 gas, all
at 50.001 gwei). Lender nonce 14 → 17 (one tx per leg, as expected).
Agent CELO unchanged (0.88808306), agent nonce unchanged (10),
owner unchanged — no agent or owner tx in this task.

## 6. What is BLOCKED / UNVERIFIED

- **Nothing in this task is blocked.** Every requirement
  completed; the close succeeded on the first (and only) green
  attempt, so the brief's "if close() reverts, STOP" rule never
  fired.
- **RED-run pass/fail count — stated from the test structure, not
  from a saved log.** The sabotage run's tail output showed the
  funding, close, verify, and record tests failing with pre-flight
  passing; the exact "1 pass, 4 fail" summary line scrolled out of
  the captured tail. The RED close tx, its `PayoutFailed` reason,
  and its unconsumed tag/nonce were all recovered independently
  from chain data (§1), so the RED claim does not rest on the lost
  summary line.
- **Revert reason for the RED close — surfaced by post-hoc
  simulation, not from the receipt.** Receipts carry no reason
  string; the reason comes from `simulateContract` with the
  calldata decoded from the broadcast tx (same method as S2),
  cross-checked by receipt status 0 and by the
  `cast sig "PayoutFailed()"` = `0x3b1ab104` match.
- **Not attempted (per the brief):** Self passport scan; faucet
  agent-key flow; signing any challenge for any agentId other than
  Sepolia 1252 (1253 untouched — Ruling 20); Anvil restart;
  `agent.json` rewrite; mainnet anything; any new deployment.
- **The run tag/nonce are now consumed.** A re-run of
  `tests/sepolia-run.test.cjs` is a NEW run with a NEW nonce/tag
  (Date.now()-based), not a replay — the test cannot re-settle the
  same run, by design.

## 7. Concerns for the coordinator / reviewer

1. **The lender's TNGN supply is now 98,536,537,491 raw.**
   One more 1 USDT run at these economics is affordable from the
   minted 100,000 TNGN, but the supply is finite and there is no
   mint path in scope — S6 (or any re-run) should note the
   remaining balance before assuming another funded run.
2. **The green close cost 413,973 gas (~0.021 CELO), not the
   ~332k of the reverting probes.** A successful close pays the
   full Groth16 verification plus both token movements and the
   event. Future funded-run budgets should use ~0.025 CELO per
   run, not the probe figure.
3. **The RED run's summary line was not captured.** Minor record
   gap only (see §6); the RED evidence that matters — tx hash,
   revert reason, unconsumed tag/nonce — was recovered from chain.

## 8. Next step

Task S6 (evidence + mainnet-flip checklist) can now proceed: the
Sepolia run is recorded with tx hashes, blocks, gas, and
independent readback verification in
`verification/sepolia-run-trace.md`. S6 must keep the honest
limits from this report — stand-in TNGN not real cNGN,
RECIPIENT-DEV test-only, lender-EOA close not session-key, no
Textile Sepolia corridor, fixture-only verifier — and must not
present this run as a closed loop, a Textile conversion, or a
counted/independent payout. Still Jason-only / still open: the
independent recipient, the Altana session (blocked), a trusted
setup for the verifier, and the mainnet flip itself.
