# Per-quote binding negative control — Sepolia task S2 (recorded trace)

Celo Sepolia ONLY (chain 11142220, `https://celo-sepolia.drpc.org`);
Sepolia block 43334492 at run start. No Anvil, no fork, no
mainnet broadcast, no real funds. Verdict: **PASS** — the denials held
for the binding reasons and the correct close passed the binding layer
(failing only at the empty payout). The per-quote binding holds on
Sepolia.

## Deployment under test (live Sepolia)

| Field | Value |
|---|---|
| Settlement (`InvoiceCloseCelo`) | `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` (tasks S1/S1b) |
| Groth16 verifier | `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` |
| Delegate source | registry `0x8004A818BFB912233c491871b3d84c89A494BD9e`, agentId `1252` |
| currentDelegate() before rotation | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (the agent wallet) |
| config.payout | `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` — RECIPIENT-DEV, **TEST/DEV only, never an independent recipient** |
| config.cngn | `0x3D9B49d4730eB8882c793d7750187B74eE26fb88` — "Sepolia Test Naira" / TNGN stand-in, **Sepolia ONLY, NOT cNGN, NOT a real stablecoin** |
| config.usdt | `0xd077A400968890Eacc75cdc901F0356c943e4fDb` — real Sepolia USDT |
| Settlement TNGN balance before | `0` (no close can settle in this task) |
| Control economics | face `200,000,000` raw, advance `160,000,000` raw (80%), amountIn `100,000,000` raw; proof generated fresh for THESE values via `src/proof/proof.cjs` (not the 100/80 fixture proof) |

## Pre-control checks (no broadcast)

- `setDelegateSource` is one-time: a second call (simulated from the
  governed lender) reverts `DelegateSourceAlreadySet`.
- `close()` is fail-closed when the delegate source is unset: guard
  path read from `src/contracts/InvoiceCloseCelo.sol` —
  `currentDelegate()` returns `address(0)` when no source is
  configured, and `close()` reverts `DelegateUnset` when the delegate
  is `address(0)`. Verified by reading, NOT by unsetting the live
  delegate source (there is no unsetter; the source is one-time).

## Denials (each wrong in exactly one way, broadcast as real txs)

| # | Mutation | Close tx | Block | Gas used | Revert reason |
|---|---|---|---|---|---|
| (a) | advance 170,000,000 (> proof-bound 160,000,000 = 80% of face 200,000,000), same proof, fresh lender + agent signatures | `0x955080d2bf73ca5ebb8548fe5c7d5b2d14536f7ca0bc67c3f5afaeceb8380a61` | 43334501 | 70178 | `WrongQuoteHash` |
| (b) | fresh nonce (quote digest differs from the proof-bound digest), same advance/recipient/deadline, same proof, fresh lender + agent signatures | `0x88d7005fc037243a6b54871bbc80afb14f3c67244adaad87612b224d3044f79f` | 43334503 | 70130 | `WrongQuoteHash` |
| (c) | Accept signed by the rotated-out (pre-rotation) agent; same quote, same proof, same lender signature | `0x97b44e73dfe766fc4b051b850ede8d74a5a9d0128e8a063369f660778ea9e685` | 43334507 | 70102 | `AcceptNotCurrentDelegate` |

Denial (a): advance 170,000,000 asked for against a proof that binds
160,000,000 (80% of face 200,000,000). Denial (b): a fresh nonce, so the
presented quote digest falls outside the proof's quoteHi/quoteLo binding.
Both carry fresh lender + agent signatures for the mutated quote, so no
signature check can fire first — the revert reason is the binding reason.
Denial (c) is post-rotation: the quote, proof, lender signature and
funding are all valid; only the Accept is from the rotated-out agent.
Every failed close left the tag and nonce unconsumed (asserted in-test:
`financed(tag)` / `usedQuote(nonce)` still false after each denial),
so the same quote and proof remained closable afterwards.

## Rotation

| Field | Value |
|---|---|
| Rotation tx | `0x04508a4cc24580087af7b8152dbdf4977ee869f771333c2d40da59a3e113be08` |
| Rotation block | `43334505` |
| AgentId | `1252` (unchanged — same agentId, no re-pointing of the delegate source) |
| Old delegate | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (pre-rotation agent wallet) |
| New delegate | `0x523fac64A3c0C18D17BC3B1Cb230EaF09693E3Fc` (fresh throwaway keypair generated in-memory for this run; address recorded only — the key was never persisted, printed, or committed; NOT the fork rotation address) |
| Mechanism | real ERC-8004 `setAgentWallet(agentId, newWallet, deadline, signature)`: the rotation target proves control with an EIP-712 `AgentWalletSet(agentId, newWallet, owner, deadline)` signature (domain `ERC8004IdentityRegistry`/`1`/11142220/registry; deadline 1796618732, inside the registry's 5-minute max window); the NFT owner (the agent wallet) sends the tx. |
| currentDelegate() after rotation | `0x523fac64A3c0C18D17BC3B1Cb230EaF09693E3Fc` (verified in-test; delegate source registry + agentId unchanged) |
| Rotate-back tx | `0x37e88b63e37ed33d08c23786f68028a4a2300bc0229643de3c4acb744177f22e` (block 43334516) |
| getAgentWallet(1252) after rotate-back | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (the agent wallet — verified in-test) |

## Should-have-succeeded probe (correct close, fresh tag/nonce)

| Field | Value |
|---|---|
| Close tx | `0xe6bdbb41529a9af5cf50ef8ebcbb21a4064e5e659c2ce6efc18eed2cfbe59fc6` |
| Block | `43334514` |
| Gas used | `332150` |
| Tag | `3441202606479086759201964856623397734919531678831416689362609510910367117457` (fresh, unconsumed after the revert) |
| Nonce | `1796618480432` (fresh, unconsumed after the revert) |
| Revert reason | `PayoutFailed` — the close passed every binding check and reverted ONLY because the settlement holds 0 TNGN (payout step). This proves the binding layer passes on Sepolia; it does NOT settle anything. |

## Spend

Total spend for this control run: **0.03217084 CELO** (32170843404000000 wei) — under the brief's ~0.5 CELO stop.

## What did NOT settle (explicit)

- **No `close()` settled anything on Sepolia in this task.** Every
  close attempt reverted (denials for binding reasons, probe for
  `PayoutFailed` on the empty settlement). The settlement still holds
  0 TNGN; funding it is S5's job, not this task's.
- **No payout to any recipient.** RECIPIENT-DEV received nothing.
- **No Altana session grant, no Textile firm quote / swap.** The
  binding enforcement under test is on-chain in `close()`, which is
  what this control proves.

## Verdict

**PASS.** Denials (a), (b) and (c) reverted for the binding reasons
(`WrongQuoteHash`, `WrongQuoteHash`, `AcceptNotCurrentDelegate`) with
tx hashes above, the correct close passed the binding layer
(`PayoutFailed` only, on the empty settlement), and the delegate was
rotated out and back with `getAgentWallet(1252)` verified restored to
the agent wallet. The per-quote binding holds on Sepolia.
