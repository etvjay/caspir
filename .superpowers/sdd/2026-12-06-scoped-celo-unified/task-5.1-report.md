# Task 5.1 report — agent-replacement negative control on Celo

Status: **PASS** (verdict: the agent-replacement claim is NOT falsified).
No Sepolia, no mainnet broadcast, no real funds, no filing, no messages
sent. Anvil fork only (PID 1817, chain 42220).

BASE: `24542ca`. HEAD after this task: the docs commit containing this
report (tip of `master` at task end; the three task commits are
`9fefd27`, `2300f9f`, and the docs commit itself).

## Commits (local only, no remote, no push)

| Commit | What |
|---|---|
| `9fefd27` | test: agent-replacement negative control on Celo (Task 5.1) — `tests/replacement.test.cjs` |
| `2300f9f` | test: RECIPIENT-DEV refusal asserts a zero delta, not an absolute zero — `tests/payout.test.cjs` (consequential fix, see §6) |
| (docs commit) | docs: Task 5.1 replacement trace evidence + deployment record + this report — `evidence/replacement.md`, `src/contracts/DEPLOYMENT.md`, this file |

No commit contains `wallets/`, `*.env`, or any private key material.
No private key or mnemonic was printed anywhere in this task. The
replacement agent key is the forge rotation pair already in the repo
(`test/PerQuoteBinding.t.sol` `NEW_AGENT_PK`); no new key file was
created. The `broadcast/` output of the fresh deployments is
git-ignored.

## 1. What was run

`tests/replacement.test.cjs` (7 tests) performs the whole recorded trace
end to end on the Anvil fork and writes `evidence/replacement.md` from
the recorded tx hashes. Each run deploys fresh (forge) and restores the
registry delegate afterwards, so re-runs are safe.

### Fork state at start (verified first)

- Anvil PID 1817 alive, block 84,700,613 at first check (84,700,657 at
  the final run's start); `eth_blockNumber` / `cast` confirmed.
- Registration survived the (non-)restart: `getAgentWallet(10310)` and
  `ownerOf(10310)` both `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`;
  no re-registration was needed. `currentDelegate()` on the old bound
  deployment `0xA21DDc…` was the agent wallet.
- Fork deployments/registrations did NOT need restoring: same PID 1817
  as the coordinator verified at 01:03 WAT.

### Fresh deployment (this trace only — latest run's values)

| Field | Value |
|---|---|
| Groth16 verifier (Phase 1, redeployed via `forge create`) | `0x8E45C0936fa1a65bDaD3222bEFeC6a03C83372cE` |
| Verifier create tx | `0xbff8a7f909686b066ff906c074cb818ad316653a46f5f865596a12e452dfac93` |
| Settlement (Phase 4, redeployed via `forge script`) | `0xbee6ffc1e8627f51ccdf0b4399a1e1abc5165f15` |
| Settlement create tx | `0x6afc9f79370a9ac2b2f5d6063a5a69a38989c27e8562b9d6916438886546d683` |
| setDelegateSource tx | `0xa5fcad7179c7b02a2bfee31f90f1996c8b36c94d22dda906b9198f0dae6f0207` |
| config.payout | `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` — RECIPIENT-DEV, **TEST/DEV only, never an independent recipient** |
| Delegate source | registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`, agentId `10310` |
| currentDelegate() before rotation | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (agent wallet) |

The old bound settlement `0xA21DDc…` was NOT used, per the brief: its
`config.payout` is Anvil account 2 (constructor-only, no setter) and it
holds leftover 170M cNGN + 25M USDT from Task 4.2's refusal-test setup
funding. The fresh settlement was funded 170,000,000 cNGN + 25,000,000
USDT (converted + unspent excess only, per `FUNDING_MODEL.md`).

## 2. Denials — pre-replacement agent, each wrong in exactly one way

Each denial was broadcast as a real tx (explicit gas, no simulation
gate) so it carries a tx hash; the receipt status is `reverted`, and
the reason was surfaced by a post-hoc simulation (the revert consumed
no state, so the simulation reproduces the same on-chain reason).
Tag and nonce were asserted unconsumed after every denial.

| # | Mutation | Close tx | Revert reason |
|---|---|---|---|
| (a) | Advance 170,000,000 asked for against a proof binding 160,000,000 (80% of face 200,000,000); same proof; fresh lender + agent signatures for the mutated quote | `0x98ce8cd5863ee19d1dbc7db51daa57fa16a5c8e6c4078c859e8e66fa2d3a8db3` | `WrongQuoteHash` |
| (b) | Fresh nonce — presented quote digest outside the proof's quoteHi/quoteLo binding; same advance/recipient/deadline; same proof; fresh signatures | `0xe190912f738e1a0644cc686a6976a4c8807fca46440e04d5c52c86cc455f6b91` | `WrongQuoteHash` |
| (c) | Post-rotation: Accept signed by the rotated-out agent; quote, proof, lender signature and funding all valid | `0x074d6a7d71abd918a7698d7bda7dbb7cd293b201b1ba28ef2f0c43c78d086c18` | `AcceptNotCurrentDelegate` |

Fresh signatures on (a)/(b) matter: the Accept is bound to the quote
digest too, so a stale signature would have reverted
`AcceptNotCurrentDelegate` / `WrongLenderSignature` before the
quote-hash check — the attempt would have been wrong in two ways and
the reason would have masked the binding check (check-order masking,
per the Task 3.2 fix-round-1 report §10.1).

No pre-replacement attempt succeeded. The claim is NOT falsified.

## 3. Rotation — real ERC-8004 `setAgentWallet`

The brief's shorthand ("`setAgentWallet` changes the wallet") omits
the real signature, and the 2-argument call does not exist on the
deployed registry: an eth_call probe of
`setAgentWallet(uint256,address)` reverted. The deployed registry is
`IdentityRegistryUpgradeable` v2.0.0 (implementation
`0x7274e874ca62410a93bd8bf61c69d8045e399c02`); the real function is:

```solidity
function setAgentWallet(uint256 agentId, address newWallet, uint256 deadline, bytes calldata signature) external
```

with EIP-712 type
`AgentWalletSet(uint256 agentId,address newWallet,address owner,uint256 deadline)`,
domain `("ERC8004IdentityRegistry","1",42220,registry)` — both verified
against the deployed implementation bytecode (the typehash
`0x678b53cd718d595370ab070ebf48edfdcd834beac116bf23e625fc7f4d5b7d32`
is present in it; `eip712Domain()` returns the same domain on-chain)
and against the reference source
(`erc-8004/erc-8004-contracts`, `IdentityRegistryUpgradeable.sol`,
`AGENT_WALLET_SET_TYPEHASH`, `MAX_DEADLINE_DELAY = 5 minutes`). The
NEW wallet signs the typed data (proving control); the NFT owner sends
the tx; the deadline must be within 5 minutes (the test signs 4 minutes
from the chain head and sends immediately).

| Field | Value |
|---|---|
| Rotation tx | `0x6838e9e9fd3508440267acb44540d4c2380e2ebe9f86a21ac9c6bcf89fe3aa9d` |
| AgentId | `10310` (unchanged) |
| Old delegate | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` |
| New delegate | `0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A` (replacement agent; forge rotation pair, `test/PerQuoteBinding.t.sol` `NEW_AGENT_PK`) |
| currentDelegate() after rotation | `0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A` (verified in-test) |
| Delegate source | unchanged (same registry + agentId; NOT re-pointed — the setter is one-time) |

`BINDING.md` §5 and the plan shorthand should be read with the
4-argument + EIP-712 form above; the one-time-source / same-agentId
conclusion is unchanged.

## 4. Replacement close — same quote, same proof

| Field | Value |
|---|---|
| Close tx | `0x6b920f8ddafaa0b6c1b60653c3863e673f61c127473a468a46fd0f7cdd082511` |
| Block | `84700665` |
| ERC-8021 tag on the close tx | `celo_6da5a2dee2e2` (provisional; `decodeTag` verified, via the `executePayout` dataSuffix path proven in Task 4.3) |
| Paid to RECIPIENT-DEV (TEST/DEV) | exactly `160000000` cNGN = the advance |
| Excess USDT returned to the lender | `25000000` USDT = the unspent excess (strictly less than amountIn 100,000,000 — no over-refund) |
| Contract USDT after close | `0` (whole balance swept) |
| Tag consumed | `financed(tag) == true` |

After the run the test rotated the delegate back to the agent wallet
(rotate-back tx `0xa7e4887f68701820c500e7c0dc47e0d8ffc8cd497e860212f23676c6dc21a599`;
`getAgentWallet(10310)` verified back to
`0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`), so the shared fork state
is left as found for the identity/payout suites.

## 5. TDD — RED observed (sabotage run), then GREEN

The first full run passed 7/7 — the test self-deploys, so there was no
failing-first-run RED ("no trace exists yet" was true before the run,
and the run itself creates the trace). RED / discriminating power was
instead demonstrated by a sabotage run, as the TDD skill's
revert-and-must-fail pattern prescribes: denial (a) was temporarily
changed to use the UNMUTATED good terms (a close that must succeed),
and the full file was re-run:

- Sabotage run: **2 pass, 5 fail.** Denial (a) failed at the
  "must revert" assertion (the close succeeded — exactly the
  FALSIFIED branch), and denials (b)/(c), the replacement close and
  cleanup then failed downstream (tag consumed by the successful
  close). The sabotage was reverted immediately afterwards (verified:
  0 occurrences of the sabotage marker, original line restored).
- Restored file, full run: **7 pass, 0 fail.**
- Final full `npm test`: **43 pass, 0 fail, 1 skipped** (see §7).
- `forge test --fork-url http://127.0.0.1:8545`: **19 passed, 0 failed**
  (8 InvoiceCloseCelo + 11 PerQuoteBinding).

## 6. Consequential fix — payout refusal test's absolute-zero assertion

The first full `npm test` (before this fix) failed one test:

- `tests/payout.test.cjs` — `executePayout refuses RECIPIENT-DEV
  (test/dev)`: `RECIPIENT-DEV received cNGN — 480000000n !== 0n`.

Root cause: that test asserted RECIPIENT-DEV's cNGN balance is
absolutely `0n`. Task 5.1 legitimately pays RECIPIENT-DEV 160,000,000
cNGN per recorded run on its own fresh deployments (3 runs x 160M =
480M at the moment the assertion ran; the figure is also timing-
dependent because the suites run in parallel). The refusal behaviour
itself still held — `executePayout` rejected with `Denied` before any
send; only the final absolute-balance line failed. Fix (`2300f9f`):
assert the balance is UNCHANGED across the refused attempt
(before/after delta), which is what the test means ("nothing moved").
Re-ran `tests/payout.test.cjs`: **11 pass, 0 fail**. The final full
`npm test` then passed with the refusal test green.

## 7. Test results (full suites, fresh runs at end of task)

`npm test` — **43 pass, 0 fail, 1 skipped** (exit 0). The skip is the
live-grant probe (`ALTANA_LIVE_PROBE` unset — skipped by design, Task
3.1). The `ERROR: 4 Error in template Invoice_246 line: 29` line is
pre-existing snarkjs stderr from the 81%-proof-rejection test, not a
failure. Per-file: attribution 7, authority 8, control-uniswap 3,
environment 2, identity 2, payout 11, proof 3, replacement 7 = 43.

`forge test --fork-url http://127.0.0.1:8545` — **19 passed, 0 failed,
0 skipped** (exit 0): InvoiceCloseCeloTest 8/8, PerQuoteBindingTest
11/11 (full per-test list in §5's run; the tail output was captured in
the run log).

(Bare `forge test` fails in `setUp()` without `--fork-url` —
pre-existing, not re-proven here.)

## 8. Items explicitly NOT done

- **Altana session grant: NOT run.** DESIGNED-ONLY (Task 3.1); the live
  grant is BLOCKED (relay `insufficient_funds`). The close was executed
  by the test harness (lender EOA via `executePayout`), not a session
  key. The binding enforcement under test is on-chain in `close()`,
  which is what this control proves. Recorded in
  `evidence/replacement.md`.
- **Textile firm quote / swap: NOT run.** No live firm quote exists
  (BLOCKED, Jason-only). The settlement was funded with converted cNGN
  + unspent USDT only (Task 4.2 fixture); this trace proves the
  close-side settlement given converted balances, not the swap.
- **No payout to an independent recipient.** RECIPIENT-DEV is a
  team-generated TEST/DEV address. No payout to it is presented anywhere
  as an independent-recipient payout; the named, consented, independent
  recipient is still TBD and needs a redeploy with payout set to it.
- **No Sepolia leg** (BLOCKED, unfunded), no mainnet broadcast, no
  filing. Task 5.2 (evidence ledger / submission packaging) not started.

## 9. Concerns for the coordinator / reviewer

1. **The plan/brief shorthand for `setAgentWallet` is wrong on the
   signature.** Both the plan Step 3 and `BINDING.md` §5 describe it as
   a plain wallet change; the deployed registry requires
   `(agentId, newWallet, deadline, signature)` with an EIP-712
   `AgentWalletSet` signature from the new wallet and a 5-minute
   deadline window. The rotation in this task used the real form. Worth
   correcting in `BINDING.md` so a future reader does not try the
   2-argument call (which reverts with no reason data).
2. **The payout refusal test's absolute-zero assertion was stale the
   moment any task legitimately pays RECIPIENT-DEV.** Fixed to a delta
   assertion here; any future test that pays RECIPIENT-DEV should use
   deltas too, and the 480M figure above shows the balance now grows
   160M per replacement-test run.
3. **Parallel-suite interference window is small but real.** During a
   full `npm test`, this file rotates the shared agentId 10310 wallet
   for a few seconds (rotation test → cleanup rotate-back). The
   identity and payout suites read the same wallet. The final full run
   passed clean, and the file restores the delegate even when later
   assertions fail (rotate-back precedes the evidence assertions in
   the cleanup test — confirmed by the sabotage run, which left the
   delegate restored). If a future parallel run flakes on
   `agent.json matches the on-chain ERC-8004 entry` or the payout
   full-flow close, check whether it overlapped this file's rotation
   window before treating it as a regression.
4. **Fresh deployments accumulate on the fork.** Every run of the
   replacement test deploys a new verifier + settlement (4 runs in
   this task alone). Only the latest addresses are recorded in
   `DEPLOYMENT.md`; older trace-only deployments remain as fork state
   with no funds moved after their close. The canonical bound
   deployment for downstream tasks is still `0xA21DDc…` (with its
   Anvil-account-2 payout) until a counted payout redeploys it.
