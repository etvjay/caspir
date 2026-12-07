# Agent-replacement negative control — Task 5.1 (recorded trace)

Anvil fork only (PID 1817, chain 42220, `http://127.0.0.1:8545`);
fork block 84700657 at run start. No Sepolia, no mainnet
broadcast, no real funds. Verdict: **PASS** — the denials held and the
replacement close paid the exact advance. The claim is NOT falsified.

## Fresh deployment (this trace only)

Deployed fresh from the pinned commit for this recorded run. The previous
bound settlement `0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94` was NOT used:
its `config.payout` is Anvil account 2 (constructor-only, no setter) and
it holds leftover 170M cNGN + 25M USDT from Task 4.2's refusal-test setup
funding.

| Field | Value |
|---|---|
| Groth16 verifier (Phase 1, redeployed) | `0x8E45C0936fa1a65bDaD3222bEFeC6a03C83372cE` |
| Verifier create tx | `0xbff8a7f909686b066ff906c074cb818ad316653a46f5f865596a12e452dfac93` |
| Settlement (Phase 4, redeployed) | `0xbee6ffc1e8627f51ccdf0b4399a1e1abc5165f15` |
| Settlement create tx | `0x6afc9f79370a9ac2b2f5d6063a5a69a38989c27e8562b9d6916438886546d683` |
| setDelegateSource tx | `0xa5fcad7179c7b02a2bfee31f90f1996c8b36c94d22dda906b9198f0dae6f0207` |
| config.payout | `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` — RECIPIENT-DEV, **TEST/DEV only, never an independent recipient** |
| Delegate source | registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`, agentId `10310` |
| currentDelegate() before rotation | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (the agent wallet) |
| Delegate restored after the run | rotate-back tx `0xa7e4887f68701820c500e7c0dc47e0d8ffc8cd497e860212f23676c6dc21a599` |

## Pre-replacement denials (each wrong in exactly one way)

| # | Mutation | Close tx | Receipt | Revert reason |
|---|---|---|---|---|
| (a) | advance 170,000,000 (> proof-bound 160,000,000 = 80% of face 200,000,000), same proof, fresh lender + agent signatures | `0x98ce8cd5863ee19d1dbc7db51daa57fa16a5c8e6c4078c859e8e66fa2d3a8db3` | reverted | `WrongQuoteHash` |
| (b) | fresh nonce (quote digest differs from the proof-bound digest), same advance/recipient/deadline, same proof, fresh lender + agent signatures | `0xe190912f738e1a0644cc686a6976a4c8807fca46440e04d5c52c86cc455f6b91` | reverted | `WrongQuoteHash` |
| (c) | Accept signed by the rotated-out (pre-replacement) agent; same quote, same proof, same lender signature | `0x074d6a7d71abd918a7698d7bda7dbb7cd293b201b1ba28ef2f0c43c78d086c18` | reverted | `AcceptNotCurrentDelegate` |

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
| Rotation tx | `0x6838e9e9fd3508440267acb44540d4c2380e2ebe9f86a21ac9c6bcf89fe3aa9d` |
| AgentId | `10310` (unchanged — same agentId, no re-pointing of the delegate source) |
| Old delegate | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (pre-replacement agent wallet) |
| New delegate | `0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A` (replacement agent; forge rotation pair, `test/PerQuoteBinding.t.sol` NEW_AGENT_PK) |
| Mechanism | real ERC-8004 `setAgentWallet(agentId, newWallet, deadline, signature)`: the replacement wallet proves control with an EIP-712 `AgentWalletSet(agentId, newWallet, owner, deadline)` signature (domain `ERC8004IdentityRegistry`/`1`/42220/registry; deadline 1796606703, inside the registry's 5-minute max window); the NFT owner sends the tx. Typehash verified present in the deployed implementation bytecode. |
| currentDelegate() after rotation | `0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A` (verified in-test; delegate source registry + agentId unchanged) |

## Replacement close (same quote, same proof)

| Field | Value |
|---|---|
| Close tx | `0x6b920f8ddafaa0b6c1b60653c3863e673f61c127473a468a46fd0f7cdd082511` |
| Block | `84700665` |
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
