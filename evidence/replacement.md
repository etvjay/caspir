# Agent-replacement negative control — Task 5.1 (recorded trace)

Anvil fork only (PID 1817, chain 42220, `http://127.0.0.1:8545`);
fork block 84700670 at run start. No Sepolia, no mainnet
broadcast, no real funds. Verdict: **PASS** — the denials held and the
replacement close paid the exact advance. The claim is NOT falsified.

> **REGENERATION WARNING (final-branch review I-4, 2026-12-07 01:45 WAT):**
> This file is REWRITTEN by every `node --test tests/replacement.test.cjs`
> run (the test self-deploys a fresh verifier + settlement and re-runs the
> whole trace). The version committed here records the run pinned in
> `evidence/LEDGER.md` (blocks 84700674–84700679; replacement close
> `0x54c617eb…`, block 84700678) — a REGENERATED run of the same trace, not
> the run from the reviewed Task 5.1 commit `87eb896` (that earlier run is
> recorded in full in `src/contracts/DEPLOYMENT.md` and in the LEDGER).
> Re-running the suite overwrites this file with a newer run; the LEDGER is
> the pin, not this file. The test's "pinned commit" claim is unenforced in
> code — `deployFresh()` deploys working-tree source with no commit hash
> pinned or recorded. Do not cite this file's tx hashes without checking
> them against the LEDGER first.

## Fresh deployment (this trace only)

Deployed fresh from the pinned commit for this recorded run. The previous
bound settlement `0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94` was NOT used:
its `config.payout` is Anvil account 2 (constructor-only, no setter) and
it holds leftover 170M cNGN + 25M USDT from Task 4.2's refusal-test setup
funding.

| Field | Value |
|---|---|
| Groth16 verifier (Phase 1, redeployed) | `0xC32609C91d6B6b51D48f2611308FEf121B02041f` |
| Verifier create tx | `0xfd7a59d30abebe6c5a3b25478f0ce96287b8487531ef6d40f9bc02a4d95df900` |
| Settlement (Phase 4, redeployed) | `0x262e2b50219620226c5fb5956432a88fffd94ba7` |
| Settlement create tx | `0x7949bb0bfcc4957cc3a44cf275899e7d4651dbbdecc4ea555f171e6c6b647a70` |
| setDelegateSource tx | `0x994b3a0de0abe7c05e7e2961a5b0490a96918bd08ea069b6e9b9512006ead917` |
| config.payout | `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` — RECIPIENT-DEV, **TEST/DEV only, never an independent recipient** |
| Delegate source | registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`, agentId `10310` |
| currentDelegate() before rotation | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (the agent wallet) |
| Delegate restored after the run | rotate-back tx `0x3c945f89ca49aef90e71e83c62d769e73f016504b07990f6c46e3adde2041173` |

## Pre-replacement denials (each wrong in exactly one way)

| # | Mutation | Close tx | Receipt | Revert reason |
|---|---|---|---|---|
| (a) | advance 170,000,000 (> proof-bound 160,000,000 = 80% of face 200,000,000), same proof, fresh lender + agent signatures | `0x9a47958183f99e5ef7113feb4c2d80e64c0322923f92c823d72e49340e72ef82` | reverted | `WrongQuoteHash` |
| (b) | fresh nonce (quote digest differs from the proof-bound digest), same advance/recipient/deadline, same proof, fresh lender + agent signatures | `0x1dba9a31363ef037046f9d39b59bdfad6df8efe351f4dd7f615cfb3488e3fe82` | reverted | `WrongQuoteHash` |
| (c) | Accept signed by the rotated-out (pre-replacement) agent; same quote, same proof, same lender signature | `0x94cd48d2c2c1cfa8b27b706f05e4a51b3858c98cd41bfc324015782ee7a27bff` | reverted | `AcceptNotCurrentDelegate` |

Denial (a): advance 170,000,000 asked for against a proof that binds
160,000,000 (80% of face 200,000,000). Denial (b): a fresh nonce, so the
presented quote digest falls outside the proof's quoteHi/quoteLo binding.
Both carry fresh lender + agent signatures for the mutated quote, so no
signature check can fire first — the revert reason is the binding reason.
Denial (c) is post-rotation: the quote, proof, lender signature and
funding are all valid; only the Accept is from the rotated-out agent.
Every failed close left the tag and nonce unconsumed (asserted in-test),
so the same quote and proof remained closable afterwards.

## Rotation

| Field | Value |
|---|---|
| Rotation tx | `0xfca966346ca1894ebb40733aa5c5b958c604c8f39044844c4da1e2c5882abfac` |
| AgentId | `10310` (unchanged — same agentId, no re-pointing of the delegate source) |
| Old delegate | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (pre-replacement agent wallet) |
| New delegate | `0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A` (replacement agent; forge rotation pair, `test/PerQuoteBinding.t.sol` NEW_AGENT_PK) |
| Mechanism | real ERC-8004 `setAgentWallet(agentId, newWallet, deadline, signature)`: the replacement wallet proves control with an EIP-712 `AgentWalletSet(agentId, newWallet, owner, deadline)` signature (domain `ERC8004IdentityRegistry`/`1`/42220/registry; deadline 1796607043, inside the registry's 5-minute max window); the NFT owner sends the tx. Typehash verified present in the deployed implementation bytecode. |
| currentDelegate() after rotation | `0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A` (verified in-test; delegate source registry + agentId unchanged) |

## Replacement close (same quote, same proof)

| Field | Value |
|---|---|
| Close tx | `0x54c617ebc6c21fcc7a54f09f7d583270d3d94ae2590a944528f8647f9cb197dc` |
| Block | `84700678` |
| ERC-8021 tag on the close tx | `celo_6da5a2dee2e2` (provisional `celo_6da5a2dee2e2`, via the `executePayout` dataSuffix path; `decodeTag` verified) |
| Paid to RECIPIENT-DEV (TEST/DEV) | exactly `160000000` cNGN = the advance (160,000,000) |
| Excess USDT returned to the lender | `25000000` USDT = the unspent excess (25,000,000; strictly less than amountIn 100,000,000 — no over-refund) |
| Contract USDT after close | `0` (whole balance swept) |

## What did NOT run live (explicit)

- **Altana session grant: NOT run.** The session is DESIGNED-ONLY (Task
  3.1); the live grant is BLOCKED (relay `insufficient_funds`). The
  close above was executed by the test harness (lender EOA via
  `executePayout`), not a session key. The binding enforcement under
  test is on-chain in `close()`, which is what this control proves.
- **Textile firm quote / swap: NOT run.** No live firm quote exists
  (BLOCKED, Jason-only). The settlement was funded with converted cNGN +
  unspent USDT only (Task 4.2 fixture), so this trace proves the
  close-side settlement given converted balances, not the swap.
- **No payout to an independent recipient.** RECIPIENT-DEV is a
  team-generated TEST/DEV address. No payout to it is presented anywhere
  as an independent-recipient payout; the named, consented, independent
  recipient is still TBD and needs a redeploy with payout set to it.

## Verdict

**PASS.** Denials (a), (b) and (c) reverted for the binding reasons
(`WrongQuoteHash`, `WrongQuoteHash`, `AcceptNotCurrentDelegate`) with
tx hashes above, and the replacement agent closed with the same quote
and proof, paying the exact advance. No pre-replacement attempt
succeeded, so the agent-replacement claim is NOT falsified.
