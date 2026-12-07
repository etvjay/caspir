# Report — Sepolia task S2: Per-quote binding negative control on Sepolia

**Status: DONE — PASS.** The per-quote binding holds on live Sepolia:
denials (a), (b) and (c) reverted for the binding reasons with real tx
hashes, the correct close passed the binding layer (failing only at the
empty payout), and the delegate was rotated out and back with the
readback verified. No `close()` settled anything on Sepolia in this task.

- Workspace: `~/workspace/scoped-celo/` (local git only, HEAD `2d07454`
  before this report; no remote, no push).
- Date: 2026-12-07 ~05:40–06:10 WAT.
- Network: Celo Sepolia ONLY, chain 11142220, RPC
  `https://celo-sepolia.drpc.org`. No mainnet anything, no real funds.
- Total spend: **0.04878 Sepolia CELO** (green control run 0.03217 +
  sabotage RED run 0.01661 — reconciled against balance deltas below),
  well under the brief's ~0.5 CELO stop.
- Anvil NOT restarted, fork tests NOT touched, `agent.json` NOT
  rewritten, `InvoiceCloseCelo.sol` NOT changed (verified: `git status`
  clean apart from this task's files; `git diff` on the contract is
  empty).

## Commits (local only, no remote, no push)

| Commit | Change |
|---|---|
| `7f1e752` | test: failing Sepolia per-quote binding negative control (task S2) — `tests/sepolia-binding.test.cjs` |
| `f0c2ccc` | test: add `DelegateSourceAlreadySet` error to Sepolia binding test ABI (setup-fix, see §1) |
| `2d07454` | test: Sepolia per-quote binding negative control passes 7/7 (task S2) — green run + `verification/sepolia-binding.md` (+ one cosmetic template fix) |
| (this report) | docs: this report |

No commit contains `wallets/`, `*.key`, or any private key material.
No private key was printed anywhere in this task. The rotation target
key was generated in-memory (`viem generatePrivateKey`) for the run
only — never persisted, printed, or committed; only its address is
recorded.

## 1. TDD — RED observed (sabotage run), then GREEN

The test self-executes the control, so a first full run can pass
outright; discrimination was demonstrated by a sabotage run, the same
revert-and-must-fail pattern Task 5.1 used:

- **Setup failure first (genuine, fixed):** the first filtered run
  failed the setup test — the second-`setDelegateSource` simulation
  reverted with signature `0xe1bd7414`, which viem could not decode
  because `SETTLEMENT_READ_ABI` lacked the `DelegateSourceAlreadySet`
  error. `cast sig "DelegateSourceAlreadySet()"` returns `0xe1bd7414`,
  confirming the revert IS the one-time-rule revert; the test ABI just
  could not name it. Fixed in `f0c2ccc` (one line).
- **RED (sabotage):** denial (a) was temporarily given the UNMUTATED
  good terms. Setup passed; denial (a) then failed:
  `denial (a) reverted for PayoutFailed, not WrongQuoteHash` — the
  close passed every binding check and reverted only at the empty
  payout. This proves the test asserts the specific binding reason,
  not merely "reverted". The sabotage was reverted immediately
  afterwards (verified: 0 occurrences of the `SABOTAGE` marker).
- **GREEN (restored file, full run): 7 pass, 0 fail** in 26 s
  (`node --test tests/sepolia-binding.test.cjs`).

Limit of the sabotage, stated plainly: on Sepolia the settlement holds
0 TNGN, so a sabotaged good close reverts `PayoutFailed` rather than
succeeding (as it did on the funded fork). A full "close succeeds"
sabotage is impossible without funding the settlement, which is S5's
job and out of scope here. The sabotage still proves the reason
assertion discriminates: `WrongQuoteHash` vs `PayoutFailed` are
distinguished, not just reverted-vs-not.

## 2. Pre-flight verification (read-only, before any tx)

All via `cast` against `https://celo-sepolia.drpc.org` (~05:40 WAT):

- Chain `11142220`; balances owner 0.89370020, agent 0.95117807,
  lender 3.99636780 Sepolia CELO.
- `ownerOf(1252)` = agent wallet `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`
  — so the agent key (not the owner key) sends the rotation tx.
- `getAgentWallet(1252)` = agent wallet; `currentDelegate()` = agent
  wallet; `delegateRegistry()` = `0x8004A818…`, `delegateAgentId()` =
  `1252`.
- Settlement TNGN balance = `0` (probe precondition).
- Config storage slots 6–9: issuerX `0x1f12fc82…`, issuerY
  `0x00ac0517…` (fixture values), business `7`, maxInput
  `0x3b9aca00` = 1,000,000,000.
- Registry `eip712Domain()` returns `("ERC8004IdentityRegistry","1",
  11142220, registry)` — the same domain as the fork form.
- `setAgentWallet` 4-argument probe (dummy signature, absurd deadline):
  reverted `deadline too far` — proving the real 4-arg form AND the
  5-minute deadline window exist on the Sepolia registry.
- Gas price 50.001 gwei, base fee 50 gwei (pinned, as in S1).

## 3. Per-requirement status

### Req 1 — Failing test first (`tests/sepolia-binding.test.cjs`) — DONE

Live Sepolia via viem (NOT forge fork tests). Each denial is a
broadcast tx with a reverted receipt, each wrong in exactly one way
(fresh lender + agent signatures for mutated terms, so no signature
check can fire first):

| # | Mutation | Close tx | Block | Gas | Revert reason |
|---|---|---|---|---|---|
| (a) | Advance 170,000,000 vs proof-bound 160,000,000 (80% of face 200,000,000); same proof | `0x955080d2bf73ca5ebb8548fe5c7d5b2d14536f7ca0bc67c3f5afaeceb8380a61` | 43334501 | 70,178 | `WrongQuoteHash` |
| (b) | Fresh nonce (quote digest outside the proof-bound hash); same advance/recipient/deadline; same proof | `0x88d7005fc037243a6b54871bbc80afb14f3c67244adaad87612b224d3044f79f` | 43334503 | 70,130 | `WrongQuoteHash` |
| (c) | Post-rotation, Accept from the rotated-out agent wallet; quote, proof, lender signature all valid | `0x97b44e73dfe766fc4b051b850ede8d74a5a9d0128e8a063369f660778ea9e685` | 43334507 | 70,102 | `AcceptNotCurrentDelegate` |

All three close txs were sent by the governed lender
(`0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78`) to the settlement
`0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C`, effective gas price
50.001 gwei. Receipts independently verified with `cast receipt`:
status 0 (failed) for all three (see §6).

- `close()` fail-closed: verified by READING the guard path in
  `src/contracts/InvoiceCloseCelo.sol` (asserted in-test):
  `currentDelegate()` returns `address(0)` when no source is
  configured, and `close()` reverts `DelegateUnset` when the delegate
  is `address(0)`. NOT verified by unsetting the live delegate source
  (there is no unsetter; the source is one-time).
- `setDelegateSource` one-time: a second call simulated from the
  governed lender reverts `DelegateSourceAlreadySet` (selector
  `0xe1bd7414`, verified with `cast sig`). Simulation only — no
  broadcast, no state change.
- Tag/nonce unconsumed after each denial: asserted in-test AND
  independently re-checked with `cast` (§6): `financed(denialTag)` =
  false, `usedQuote(1796618480430)` = false (denials a/c nonce),
  `usedQuote(1796618480431)` = false (denial b nonce). Denial tag
  `9275706510319503566732779126795969124617775565711136695050141895100705392962`
  (recomputed off-chain as Poseidon(issuerX, issuerY, invoiceId);
  the formula was confirmed by recomputing the recorded probe tag
  exactly — see §6).
- Control economics: face `200,000,000` raw, advance `160,000,000`
  raw (80%), amountIn `100,000,000` raw. The Groth16 proof was
  generated fresh for THESE values via `src/proof/proof.cjs`
  (face 200M / advance 160M / business 7 / asset = uint160(TNGN) /
  the exact quote digest) — NOT the 100/80 fixture proof. The proof
  was verified against the live Sepolia verifier in-test before use.

### Req 2 — Run the control on Sepolia — DONE

Rotation (real ERC-8004 `setAgentWallet`, agentId 1252 UNCHANGED):

| Field | Value |
|---|---|
| Rotation tx | `0x04508a4cc24580087af7b8152dbdf4977ee869f771333c2d40da59a3e113be08` |
| Block / gas / gas price | 43334505 / 50,416 / 50.001 gwei |
| Sender | agent wallet (NFT owner) `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` |
| Old delegate | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (agent wallet) |
| New delegate | `0x523fac64A3c0C18D17BC3B1Cb230EaF09693E3Fc` (fresh throwaway keypair, generated in-memory for this run; address recorded only; NOT the fork rotation address `0x19E7E376…`) |
| Mechanism | EIP-712 `AgentWalletSet(agentId, newWallet, owner, deadline)` signed by the NEW wallet; domain `ERC8004IdentityRegistry`/`1`/11142220/registry; deadline `1796618732` (inside the 5-minute max window) |
| Delegate source | unchanged (same registry + agentId; NOT re-pointed — verified in-test) |
| Rotate-back tx | `0x37e88b63e37ed33d08c23786f68028a4a2300bc0229643de3c4acb744177f22e`, block 43334516, gas 50,428, from the agent wallet |

The rotation receipt's log (verified with `cast receipt`) carries
agentId `0x4e4` = 1252 and the new wallet address; the rotate-back
receipt's log carries the agent wallet again.

### Req 3 — Independent on-chain verification — DONE

All reads via `cast` against drpc Sepolia after the run (§6 for the
full command output):

- `currentDelegate()` = agent wallet (before and after the rotation
  cycle — before per §2, after per this readback).
- `getAgentWallet(1252)` = agent wallet after rotate-back.
- `financed(tag)` / `usedQuote(nonce)` false after each denial (denial
  tag + nonces 1796618480430/1796618480431) and after the probe (probe
  tag + nonce 1796618480432).
- The three denial receipts show status 0 (reverted) with the
  expected revert reasons (reasons surfaced in-test by post-hoc
  `simulateContract` with identical args — the same method as fork
  Task 5.1; receipts independently confirm status 0, sender,
  recipient, block, and gas).

### Req 4 — Record in `verification/sepolia-binding.md` — DONE

Written by the final test from the recorded trace (commit `2d07454`):
control table, rotation txs, probe result, readback verification, and
the statement that no `close()` settled anything on Sepolia in this
task (settlement still holds 0 TNGN unless S5 funds it later — this
task did NOT fund the settlement).

### Req 5 — Test passes, committed — DONE

Full run: **7 pass, 0 fail** (26 s). One commit per step-group (see
commit table above). Regression check: `tests/sepolia-deploy.test.cjs`
still **4/4 pass** with the S1 addresses set (run after the control;
the delegate was restored, so no state was left changed for it).

## 4. Should-have-succeeded probe

| Field | Value |
|---|---|
| Close tx | `0xe6bdbb41529a9af5cf50ef8ebcbb21a4064e5e659c2ce6efc18eed2cfbe59fc6` |
| Block / gas / gas price | 43334514 / 332,150 / 50.001 gwei |
| Tag (fresh) | `3441202606479086759201964856623397734919531678831416689362609510910367117457` |
| Nonce (fresh) | `1796618480432` |
| Revert reason | `PayoutFailed` |

Correct quote, correct proof (verified on the Sepolia verifier
in-test), Accept signed by the CURRENT delegate (the rotation target).
The close passed every binding check and reverted ONLY at the payout
step because the settlement holds 0 TNGN. Tag and nonce remain
unconsumed (independently verified false on-chain). This proves the
binding layer passes on Sepolia; it does NOT settle anything.

## 5. Spend reconciliation

- Green control run (receipts, in-test total): **0.03217084 CELO**
  (32,170,843,404,000,000 wei) — 3 denials + probe (lender) + 2
  rotations (agent).
- Sabotage RED run (one reverting close with good terms, lender):
  **0.01660723 CELO** (lender balance delta 3.99636780 → 3.97976057
  measured between the pre-flight check and the sabotage revert).
- **Total task spend: 0.04878 CELO** — under the ~0.5 CELO stop.
- Final balances: owner 0.89370020 (unchanged), agent 0.94613577
  (was 0.95117807; −0.00504230 = both rotations at 50.001 gwei),
  lender 3.95263203 (was 3.99636780; −0.04373577 = sabotage 0.01661 +
  green-run lender share 0.02713). The lender and agent deltas
  reconcile exactly with the receipt gas figures.

## 6. Independent verification (cast, drpc Sepolia, after the run)

Receipts (`cast receipt`):

| Tx | Block | Status | Gas | From → To |
|---|---|---|---|---|
| Denial (a) `0x955080d2…` | 43334501 | 0 (failed) | 70,178 | lender → settlement |
| Denial (b) `0x88d7005f…` | 43334503 | 0 (failed) | 70,130 | lender → settlement |
| Rotation `0x04508a4c…` | 43334505 | 1 (success) | 50,416 | agent → registry |
| Denial (c) `0x97b44e73…` | 43334507 | 0 (failed) | 70,102 | lender → settlement |
| Probe `0xe6bdbb41…` | 43334514 | 0 (failed) | 332,150 | lender → settlement |
| Rotate-back `0x37e88b63…` | 43334516 | 1 (success) | 50,428 | agent → registry |

All six at effective gas price 50.001 gwei. The rotation receipt log
carries agentId `0x4e4` (1252) and new wallet `0x523fac64…`; the
rotate-back log carries the agent wallet `0xfae2217e…`.

Readbacks (`cast call`):

- `currentDelegate()` → `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`
- `getAgentWallet(1252)` → `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`
- `financed(9275706510319503566732779126795969124617775565711136695050141895100705392962)`
  (denial tag) → `false`
- `usedQuote(1796618480430)` → `false`; `usedQuote(1796618480431)` → `false`
- `financed(3441202606479086759201964856623397734919531678831416689362609510910367117457)`
  (probe tag) → `false`; `usedQuote(1796618480432)` → `false`
- Settlement TNGN balance → `0`

Tag cross-check: Poseidon(issuerX, issuerY, invoiceId) recomputed
off-chain with circomlibjs equals the recorded probe tag exactly for
invoiceId `1029384756 + 1796618480432`, confirming the tag formula;
the denial tag above is the same computation for invoiceId
`1029384756 + 1796618480430`.

## 7. What is BLOCKED / UNVERIFIED

- **No `close()` settled anything — BY DESIGN, not blocked.** Every
  close attempt reverted; the settlement still holds 0 TNGN; no payout
  to any recipient. Funding is S5's job.
- **Sabotage RED-run tx hash — NOT RECORDED.** The sabotage close
  (good terms, reverted `PayoutFailed`) broadcast one real tx whose
  hash was not captured in the test output (the test failed before the
  trace push). Its cost (0.01661 CELO) is reconciled via the lender
  balance delta in §5, and it consumed no state (tag/nonce verified
  unconsumed). Minor record gap only.
- **Revert reasons — surfaced by post-hoc simulation, not from the
  receipts.** Receipts carry no reason string; the reasons come from
  in-test `simulateContract` with identical args after the broadcast
  (same method as fork Task 5.1), cross-checked by receipt status 0.
- **Nothing else unverified.** Every address, tx, block, gas figure,
  cost, and read in this report comes from the command output cited
  above. No secrets printed; keys were read at run time only.
- **Not attempted (per the brief):** Self passport scan; faucet
  agent-key flow; signing any challenge for any agentId other than
  Sepolia 1252; Anvil restart; `agent.json` rewrite; mainnet anything.

## 8. Concerns for the coordinator / reviewer

1. **The sabotage limit (§1) is structural to Sepolia.** The binding
   test can prove denials and a payout-only failure, but it cannot
   prove a close SUCCEEDS on Sepolia until S5 funds the settlement
   with TNGN. The positive leg of the control (a close that lands)
   is S5's recorded run, not this task's.
2. **The rotation window is a shared-state hazard.** During the run
   (~1 minute between rotation and rotate-back) `currentDelegate()`
   pointed at a throwaway address. Any parallel Sepolia reader in that
   window (e.g. `sepolia-deploy.test.cjs`) would have seen the wrong
   delegate. The final deploy-test run passed 4/4 after restore, and
   the test rotates back even on later-assertion failure paths only
   insofar as the cleanup test runs — if the process were killed
   mid-run, the delegate would be left rotated and would need a manual
   rotate-back (agent key, same `setAgentWallet` form). Worth knowing
   for any future parallel Sepolia runs.
3. **Denial gas is small but the probe is not.** Denials cost ~70k gas
   each (revert before the verifier); the probe costs 332k (full
   Groth16 verification before the payout revert). Future control runs
   should budget ~0.05 CELO, not the denial-only figure.

## 9. Next step

Task S5 (Sepolia recorded run) can now proceed against settlement
`0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C`: the binding layer is
proven on Sepolia, the delegate is restored to the agent wallet, and
all control tags/nonces are unconsumed. S5 must pre-fund the
settlement with stand-in TNGN, use a FRESH tag/nonce (the control nonces
1796618480430–1796618480432 are unconsumed, so technically reusable,
but a fresh nonce keeps the S5 trace unambiguous), keep payout
RECIPIENT-DEV (TEST/DEV only), and must not present the payout as real
cNGN or a counted payout — the independent recipient is still TBD.
