# Report — Sepolia task S4: checks + tests per suite

**Status: DONE — PASS on all four Sepolia suites; full suite 53/70 with
all 16 failures fork-dead and no-regression VERIFIED.** Identity 2/2,
proof 1/1 (fresh 200M/160M proof verifies on the live Sepolia
verifier, tampered fails), authority binding 7/7 + Altana 3/3 (relay
nonce refusal unchanged), payout 4/4. No `close()` settled anything;
settlement still holds 0 TNGN. Total spend **0.11232119 CELO**, under
the ~0.2 stop — but 0.04797 of that was an unintended duplicate
agentId mint caused by the clean-checkout comparison method (§7);
the canonical agentId 1252 is untouched.

- Workspace: `~/workspace/scoped-celo/` (local git only, HEAD
  `13e9001` before this task; no remote, no push).
- Date: 2026-12-07 ~05:56–06:15 WAT.
- Network: Celo Sepolia ONLY, chain 11142220, RPC
  `https://celo-sepolia.drpc.org`. No mainnet anything, no real funds.
- Anvil NOT restarted, fork tests NOT touched, `agent.json` NOT
  rewritten, `InvoiceCloseCelo.sol` NOT changed (verified: `git diff`
  on the contract is empty; `git status` shows only this task's
  files).

## Commits (local only, no remote, no push)

| Commit | Change |
|---|---|
| `684fd8f` | test: failing Sepolia proof check (task S4) — `tests/sepolia-proof.test.cjs` (RED: module not found) |
| `e5599ad` | feat: Sepolia proof check helper + green run (task S4) — `src/proof/sepolia-check.cjs` |
| `e5a2017` | test: Sepolia binding + Altana re-runs (task S4) — binding 7/7, Altana 3/3, relay nonce refusal unchanged |
| (this report) | docs: this report + `verification/sepolia-checks.md` + full-suite binding/Altana traces |

No commit contains `wallets/`, `*.key`, or any private key material.
No private key was printed anywhere in this task. Keys were read at
run time only.

## 1. Per-suite status

### Identity — PASS (2/2)

Live read-only `cast` checks, then the Sepolia identity tests:

- Chain `11142220`; `ownerOf(1252)` = agent wallet
  `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`;
  `getAgentWallet(1252)` = agent wallet; `tokenURI(1252)` == the
  `data:` URI of `src/identity/agent.json` on disk (973 chars,
  verified programmatically).
- `node --test --test-name-pattern="Sepolia" tests/identity.test.cjs`:
  **2 pass, 0 fail**. `registerAgent()` sent no tx (URI already
  matches; idempotency path is a read-only no-op).

### Proof — PASS (1/1)

New `tests/sepolia-proof.test.cjs` + `src/proof/sepolia-check.cjs`
(TDD: RED `Cannot find module '../src/proof/sepolia-check.cjs'`,
commit `684fd8f`, then GREEN, commit `e5599ad`). Fresh Groth16 proof
at the S2 economics — face 200,000,000 / advance 160,000,000 (80%),
business 7, asset = uint160(TNGN stand-in), fixed deterministic
quote digest `0x1234` — verified against the LIVE Sepolia verifier
`0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` (fixture-only zkey,
recorded wherever it is deployed). Read-only `eth_call`s, no spend.

- Proof generation ~4,713 ms; local `groth16.verify` true; live
  `verifyProof` **true**; tampered signals (signals[8] = `4661`)
  **false**. Proof tag (signals[0])
  `13600522035477270108948497501088812912022532581663399229434869411375265025280`.

### Authority — PASS (binding 7/7, Altana 3/3)

**Binding re-run** (`node --test tests/sepolia-binding.test.cjs`,
~26 s, **7 pass, 0 fail**; run start block 43335442; fresh nonce
`1796619429927` — S2 control nonces 1796618480430–1796618480432 NOT
reused):

| # | Close tx | Block | Gas | Revert reason |
|---|---|---|---|---|
| (a) advance 170M vs proof-bound 160M | `0x7837d754d359877623113f06282bf5a254bbe58f16105a8d0bf791a44595dac7` | 43335450 | 70,190 | `WrongQuoteHash` |
| (b) fresh nonce | `0x979798877ac5b22681be96e5bdc525bab9fa8c0ff8fb002ac7bce5bc4d08b679` | 43335452 | 70,190 | `WrongQuoteHash` |
| (c) rotated-out agent Accept | `0xbc4b0c793bd92539e18db6364384609df3755d9f963bcddce4ed34d5de6be1af` | 43335455 | 70,126 | `AcceptNotCurrentDelegate` |
| Probe (correct close) | `0x0d19b767999d404f8b62ab2b7aa85a7183251c6e642fd141245043703159d15e` | 43335463 | 332,150 | `PayoutFailed` (empty settlement only) |

Rotation `0xf0eedc031c84870f01ca4a1e4d136b9030cabcced268dc6364fe812911fffd37`
(block 43335454) to fresh throwaway
`0xe005EFC38e7adB37111DB7040a844aC891a39432`; rotate-back
`0xb4217f32a024794b80af6d9914e0da28a3b67c35c2a1b243b5d2f03ea631c83b`
(block 43335465). Probe tag
`19765376018804494140633201349424734106121419290631624959002558866695403258629`,
nonce `1796619429927` — both verified unconsumed afterwards.
Spend for this run: **0.03217624 CELO**. The test rewrote
`verification/sepolia-binding.md` with this run's trace; the S2
trace is preserved in git commit `2d07454`.

**Altana re-run** (`node --test tests/sepolia-altana.test.cjs`,
**3 pass, 0 fail**, 0 spend): the relay refusal is UNCHANGED in
kind — deterministic, before any transaction:

> `AltanaError unknown: Invalid auth item nonce, expected 10, got 0. Try again; the debug log has the whole failure.`

"Expected 10" (was 6 in S3) because the lender's Sepolia nonce
moved 6 → 10 on the four binding-run txs; the relay still prepares
nonce 0. Identical retry returns the identical error. No KeyStore
registration, no session key, no funds moved. Session stays
DESIGNED-ONLY. (The test rewrote `verification/sepolia-altana.md`;
the S3 trace is preserved in git commit `46f686d`.)

Delegate confirmed afterwards: `currentDelegate()` =
`getAgentWallet(1252)` = agent wallet.

### Payout — PASS (4/4)

`tests/sepolia-deploy.test.cjs` with the `SEPOLIA_*_ADDRESS` env
vars set: **4 pass, 0 fail** (8.4 s), read-only, 0 spend. Settlement
TNGN balance **0** (expect 0 — S5 funds it), settlement USDT 0,
lender TNGN 100,000,000,000 raw (100,000 TNGN, intact). S2
tags/nonces still unconsumed. **No `close()` has settled anything on
Sepolia yet.**

## 2. Full `npm test` classification — 53 pass / 16 fail, all fork-dead

Run once, serialized (`node --test --test-concurrency=1
"tests/*.test.cjs"` with the Sepolia env vars set — serialized
because the binding test rotates the live Sepolia delegate while
the deploy test asserts `currentDelegate()`, the shared-state
hazard from the S2 report; same 70 tests, no parallel flake
source). Result: **70 tests, 53 pass, 16 fail, 1 skipped**
(139.6 s, exit 1). The 1 skip is by design
(`authority.test.cjs` live probe, gated on `ALTANA_LIVE_PROBE=1`).

All 16 failures are fork-dependent, and every root error is a
connection failure to the dead Anvil (`http://127.0.0.1:8545`,
`fetch failed` / `ECONNREFUSED`); the six replacement failures
after the first are the "fresh deployment test must run first"
cascade from that same dead fork. No Anvil process exists (`ps`
shows none; the port refuses connections). The full per-test table
is in `verification/sepolia-checks.md` §5.

**No-regression — VERIFIED by comparison.** The fork-dependent
suites were run against a clean checkout of the pre-Sepolia commit
`a74b06a` in `/tmp/s4-clean(2)` (symlinked `node_modules`): the
clean-checkout run first failed 18 tests — the same 16 fork-dead
failures plus the 2 Sepolia identity tests failing on missing
gitignored keys (`ENOENT /tmp/s4-clean/wallets/agent.key`); after
the keys were copied, the Sepolia identity tests passed 2/2 on the
pre-Sepolia code; the 16 fork-dependent failures are identical, so
the no-regression conclusion stands. **The full suite is
NOT green and is not presented as green.**

The full-suite run re-ran the Sepolia suites a second time — all
passing (binding 7/7, Altana 3/3, deploy 4/4, proof 1/1, identity
Sepolia 2/2) — and its binding trace (run start block 43335593,
spend 0.03217804 CELO; denials `0xf04d4002…`, `0xe3c37031…`,
`0x86c3f055…`; probe `0x3b645e37…`, `PayoutFailed`; rotation
`0x8ad98012…`, rotate-back `0xd8a136d1…`) is what
`verification/sepolia-binding.md` now records. Full details in
`verification/sepolia-checks.md` §5.

## 3. Spend reconciliation

| Leg | Spend (CELO) |
|---|---|
| Authority binding re-run | 0.03217624 |
| Full-suite binding re-run | 0.03217804 |
| Unintended agentId 1253 mint (§7) | 0.04796691 |
| Identity, proof, payout, Altana suites | 0 |
| **Task total** | **0.11232119** |

Under the ~0.2 CELO stop. Balances: owner 0.893700199998380023
(unchanged), agent 0.946135772737 → **0.888083061706**, lender
3.952632025301927356 → **3.898363539953927356**. Agent delta
0.058052711031 = rotations 0.005042900856 × 2 + mint 0.047966909319;
lender delta 0.054268485348 = 0.027133342656 + 0.027135142692. Both
reconcile exactly with receipt gas figures. Nonces after the task:
lender 14, agent 10.

## 4. What is BLOCKED / UNVERIFIED

- **Altana Sepolia session — still BLOCKED (unchanged).** The
  deterministic relay nonce refusal is confirmed again on re-run
  (§1, authority). S5 uses its lender-EOA close fallback.
- **Full suite — NOT green, by dead fork, not by regression.** The
  16 failures are all fork-dead and identical on pre-Sepolia code
  (§2). A green full suite needs a live Anvil, which this task was
  told not to restart.
- **Nothing else unverified.** Every address, tx, block, gas
  figure, cost, and read in this report comes from the command
  output cited in `verification/sepolia-checks.md`. No secrets
  printed; keys read at run time only.
- **Not attempted (per the brief):** Self passport scan; faucet
  agent-key flow; signing any challenge for any agentId other than
  Sepolia 1252; Anvil restart; `agent.json` rewrite; mainnet
  anything; any `close()` that settles anything.

## 5. What did NOT settle (explicit)

No `close()` settled anything on Sepolia in this task. Every close
attempt reverted (denials for binding reasons, probes for
`PayoutFailed` on the empty settlement). Settlement TNGN 0,
settlement USDT 0, no payout to any recipient. Funding is S5's job.

## 6. Record

`verification/sepolia-checks.md` holds the full per-suite record:
commands + outputs, tx hashes, blocks, gas, spend, the full-suite
classification table, the §7 incident, and the S5 handover.

## 7. Unintended side effect — duplicate Sepolia agentId 1253 minted

This task's one real mistake, owned here. The §2 clean-checkout
comparison ran the pre-Sepolia code's Sepolia identity test from a
fresh worktree. At commit `a74b06a`, `registerAgent` reads its
idempotency state from the gitignored local file
`src/identity/.registration-sepolia.json` — NOT from `agent.json`'s
`registrations` array (that change came later). The worktree had no
such state file, so `readState` returned null and the old code
treated the registration as absent and minted a fresh token:

| Field | Value |
|---|---|
| Register tx | `0x7e11bc06f14cc7adc769ceec83de283bb42700ec1e68f87c92e2aca942ab6b4f` |
| Block / gas / gas price | 43335733 / 644,458 / 50.001 gwei |
| New agentId | **1253** (0x4e5); Transfer log from `0x0` to the agent wallet, tokenId `0x4e5` |
| setAgentURI tx | `0xf252c4a55afd5e504fe3bee7d7cf9e39b327cf64d3f266df367a0cb952b99439` |
| Block / gas | 43335735 / 314,861 |
| Cost | 47,966,909,319,000,000 wei = **0.04796691 CELO** |
| AgentId 1253 now | owner = agent wallet, `getAgentWallet(1253)` = agent wallet, `tokenURI(1253)` = the same document as 1252 except the Sepolia registration entry names agentId 1253 |

AgentId **1252 is untouched**: `ownerOf(1252)`,
`getAgentWallet(1252)` and `tokenURI(1252)` still return the agent
wallet / disk-matching URI (re-verified after the incident, disk ==
on-chain, 973 chars), the settlement's delegate source still points
at registry + 1252, and `currentDelegate()` is still the agent
wallet. AgentId 1253 is an orphan duplicate with no delegate
source, settlement, or test pointing at it; it cannot affect S5
(which uses 1252) or any close. No cleanup tx was sent — burning or
transferring 1253 would spend more test CELO for no benefit, and is
a coordinator decision, not this task's.

Lesson recorded in `verification/sepolia-checks.md` §6: a
clean-checkout comparison that runs `registerAgent()` against live
Sepolia is NOT free — old code that reads gitignored local state
will re-mint in a fresh worktree. Any future comparison must copy
the state file, stub the registration read, or run only the
fork-dependent (non-identity) suites. The comparison itself still
served its purpose: the fork-failure lists are identical, so the
no-regression claim is verified, not assumed.

## 8. Concerns for the coordinator / reviewer

1. **The 1253 mint (§7) is the thing to rule on.** It is harmless
   (orphan, same owner/URI, nothing points at it) but it is a
   second Sepolia agentId owned by the agent wallet, which could
   confuse a future reader or a filing that lists "the" agentId.
   Options: leave it (recommended — costs nothing, and any cleanup
   tx costs more test CELO), or burn/transfer it in a follow-up.
   Either way, S5 and any filing must name **1252** explicitly.
2. **The full suite cannot go green without a live Anvil.**
   Nothing in S4 changed that, and S4 was told not to restart it.
   If the coordinator wants a green full suite before filing, the
   fork lifecycle (Ruling 15) needs a decision — and note the
   registration.md warning: re-registering on a fresh fork stales
   the Sepolia URI, which then costs a `setAgentURI` re-point.
3. **The Altana refusal moved its "expected" nonce (6 → 10) with
   the lender's tx count, exactly as the wrong-chain-nonce
   diagnosis predicts.** The relay still prepares nonce 0. No new
   information, but the re-run strengthens the S3 diagnosis.
4. **Two binding re-runs in one task cost 0.064 CELO.** The brief
   required both the authority re-run and the full suite; the total
   stayed under the stop, but future tasks that re-run the binding
   control should budget ~0.032 CELO per run.

## 9. Next step

Task S5 (Sepolia recorded run) can proceed against settlement
`0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` with agentId **1252**
(NOT the orphan 1253): the binding layer is proven again on
Sepolia, the delegate is the agent wallet, all control tags/nonces
are unconsumed, and the settlement still holds 0 TNGN awaiting S5
funding. S5 must use a FRESH tag/nonce, keep payout RECIPIENT-DEV
(TEST/DEV only), and must not present the payout as real cNGN — the
independent recipient is still TBD. The Altana session stays
DESIGNED-ONLY, so S5 uses its documented lender-EOA close fallback
unless the nonce issue is fixed first.
