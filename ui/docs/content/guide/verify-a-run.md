---
title: Verify a run
kicker: Guide
description: Re-read the recorded Sepolia run on Celoscan yourself: the close transaction, the payout, and the two markers the contract leaves behind.
---

You do not have to take any number on this site on trust. Every transaction links to Celoscan, and the settlement contract's state is readable by anyone. This page walks through the recorded Sepolia run — the one settled close — and the checks that confirm it.

## The recorded Sepolia run

One USDT in, exactly 1,463.462509 TNGN out. TNGN is "Sepolia Test Naira", a stand-in token — not real cNGN. The run's economics: amount in 1,000,000 raw (1 USDT, 6 decimals); face 1,829,328,137 raw; advance 1,463,462,509 raw, which is exactly 80% of the face (80% of the face is 1,463,462,509.6, and the advance is at most that). Business 7; asset the TNGN stand-in; fresh nonce `1796620133634`; quote digest `0x4a0f5359b9493d5e3cf1ae29eeff306d03fb8c013763952a6fedf83b4c43ae2a`.

| Leg | Transaction | Block | Outcome |
| --- | --- | --- | --- |
| Proof | off-chain (generated fresh, verified against the live Sepolia verifier before use, 7,120 ms) | — | verifies on the live verifier |
| Quote + Accept | off-chain EIP-712 (lender-signed quote, agent accept by the current delegate) | — | signed by lender + agent wallet |
| Funding | tx:0x32da1af9e93f81cd2452b19cd207582ec52fd5c5b3b2c0fff4a000bbfe93fdce | 43336157 | lender → settlement, exactly 1,463,462,509 raw TNGN |
| Close (lender EOA fallback) | tx:0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701 | 43336158 | status success — settled |
| Payout | (in the close transaction) | 43336158 | recipient +exactly 1,463,462,509 raw TNGN; settlement 0 TNGN / 0 USDT after |

The close was executed by the lender's wallet (addr:0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78) — the documented Altana fallback, not a session-key close. The Altana session is blocked on Sepolia and on mainnet, so no session key exists yet.

## The three checks

### 1. Read the close transaction

Open the close transaction on Celoscan and confirm: status success, block 43336158, gas used 413,973. In the logs, look for the TNGN transfer from the settlement to the test recipient (addr:0xC933D26230F9D2124b315b037c71d7DC7271EFBF), amount 1,463,462,509 — and the `Financed` event carrying the quote digest `0x4a0f5359b9493d5e3cf1ae29eeff306d03fb8c013763952a6fedf83b4c43ae2a` as a topic. There is no USDT transfer log: the settlement held 0 USDT, so the excess leg returned 0.

### 2. Read the two markers

The settlement contract (addr:0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C) leaves two markers per deal. Read them with `cast` against the Sepolia RPC:

```bash
cast call 0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C \
  "financed(uint256)(bool)" \
  3653462144775029696539141870670799995472323142835448910185303990296268158485 \
  --rpc-url https://celo-sepolia.drpc.org
# true — this tag is financed, and can never be financed again

cast call 0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C \
  "usedQuote(uint256)(bool)" 1796620133634 \
  --rpc-url https://celo-sepolia.drpc.org
# true — this nonce is used, and can never be reused
```

### 3. Read the balances

After the run (checked at block 43336178): the test recipient holds exactly 1,463,462,509 raw TNGN (before the run: 0); the settlement holds 0 TNGN and 0 USDT; the lender holds 98,536,537,491 raw TNGN (100,000,000,000 minted minus the 1,463,462,509 advance, exactly). And `currentDelegate()` still reads as the agent wallet (addr:0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17).

```bash
cast call 0x3D9B49d4730eB8882c793d7750187B74eE26fb88 \
  "balanceOf(address)(uint256)" 0xC933D26230F9D2124b315b037c71d7DC7271EFBF \
  --rpc-url https://celo-sepolia.drpc.org
# 1463462509
```

## The replacement close

A second run on Sepolia proves the replacement control end to end. The delegate was rotated from the agent wallet to the exporter wallet (addr:0x98CcB63d6d1aE2CF3571a4B6615FD207c39e24F1), the old agent's acceptance was denied, the replacement agent closed with the same economics, and the delegate was rotated back.

| Leg | Transaction | Block | Outcome |
| --- | --- | --- | --- |
| Rotation (agent → exporter) | tx:0x9d010f857e26a2ea812bcaf4f414b8fb2d5a61ff790251142eab8c24daef4b26 | 43339496 | delegate rotated |
| Old-agent denial | tx:0xdac5635c8600490ee8a632a34fab9bade7283cbf5187f46d65c672e7493865a2 | 43339505 | `AcceptNotCurrentDelegate` |
| Funding | tx:0x272959d6f3aafff02fb1d25649e18dbdcf4c8eeed0cbf959003bae3eb8eee206 | 43339515 | exactly 1,463,462,509 raw TNGN |
| Replacement close | tx:0xa6014ef065aa306ea65ad4cf59545c326f0135065c9452a2937cbfdb1eafc2a7 | 43339517 | status success — settled |
| Rotate back | tx:0x05ab796e1e5db9b80549df986298801354fff343df07d88d2c98b34710b53940 | 43339519 | delegate restored to the agent wallet |

After both settled runs the test recipient holds 2,926,925,018 raw TNGN — the two advances added together — and the settlement holds 0.

## What a failed close looks like

A close that fails is just as checkable. The sabotage run left the settlement empty on purpose and called close: tx:0x0cc65729ef438ef5c955fd1d8bf629e2fc535fe5360c9a546497f8b5620908ec, block 43336097, status 0 (reverted), revert `PayoutFailed`. Afterwards the tag and nonce were still unconsumed — `financed(tag)` false, `usedQuote(nonce)` false — so the run could be retried. A reverted close consumes no state. That is the property the [FAQ](page:reference/faq#what-happens-if-close-reverts) leans on.

:::note
Two denial transactions from the binding tests are recorded only in truncated form in the evidence (`0x955080d2…`, `0x88d7005f…`, `0x97b44e73…`, `0x7837d754…`). They are real broadcast reverted transactions on Sepolia, but their full hashes were not captured in the records, so they are not linked here. A truncated hash is not a link.
:::
