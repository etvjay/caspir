---
title: FAQ
kicker: Reference
description: What happens when a close reverts, whether the agent can be replaced, why the payout is in TNGN on Sepolia, and what mainnet needs.
---

## What happens if close reverts?

Nothing moves, and the run can be retried. A close that fails any of the eight checks reverts the whole transaction: no payout, no excess return, and — importantly — the tag and nonce stay unconsumed. `financed(tag)` stays false and `usedQuote(nonce)` stays false, so the same quote and proof can be tried again once the cause is fixed.

That is proven, not assumed. The sabotage run left the settlement empty on purpose and called close: tx:0x0cc65729ef438ef5c955fd1d8bf629e2fc535fe5360c9a546497f8b5620908ec, block 43336097, status 0, revert `PayoutFailed` — and afterwards the tag and nonce were verified unconsumed on chain. A second sabotage re-run (tx:0x0900864bbaef0490d83f0d5f16acb6ee857796b2e7089530c64aca41fb6d71e9, block 43339082) confirmed the same: the good close passed every binding check and reverted only at the empty payout.

The one case a retry does not fix is a short balance: if the converted money in the settlement is less than the advance, `close()` will keep reverting `PayoutFailed` until the settlement is topped up. The funds already in the settlement sit there until a close succeeds — there is no rescue function, so topping up and retrying is the only path. See the [limits](page:reference/limits#the-funding-model-note).

## Can the agent be replaced?

Yes — rotation, and the old agent is denied. The business replaces the agent with a real ERC-8004 rotation: `setAgentWallet` on the registry names the new wallet for the same agentId. The settlement reads the current delegate live from the registry at close time, so the old agent's acceptance fails check 6 with `AcceptNotCurrentDelegate`, and the new agent closes with the same quote and proof — no new quote, no new proof, no contract change.

This ran on Sepolia (Job 2): the delegate rotated from the agent wallet to the exporter wallet, the old agent's acceptance was denied (tx:0xdac5635c8600490ee8a632a34fab9bade7283cbf5187f46d65c672e7493865a2, block 43339505), the replacement agent closed successfully (tx:0xa6014ef065aa306ea65ad4cf59545c326f0135065c9452a2937cbfdb1eafc2a7, block 43339517), and the delegate was rotated back (tx:0x05ab796e1e5db9b80549df986298801354fff343df07d88d2c98b34710b53940, block 43339519). The same control ran on the fork first, with three denials and a replacement close paying exactly 160,000,000 cNGN.

## Why is the payout in TNGN on Sepolia?

Because there is no Textile corridor on Celo Sepolia. Textile FX — the service that converts USDT to cNGN — has no Celo Sepolia corridor; the firm quote and swap are mainnet-only. So the Sepolia run cannot convert anything, and the settlement was deployed with a stand-in token instead: TNGN, "Sepolia Test Naira" (addr:0x3D9B49d4730eB8882c793d7750187B74eE26fb88), 6 decimals, 100,000 minted to the lender. The recorded run pays exactly 1,463,462,509 raw TNGN — the advance at the live preview rate — but it is not real cNGN, not a Textile conversion, and not a counted or independent payout.

What Sepolia does prove is everything around the conversion: the proof verifies on a live verifier, the binding denials hold on chain, the funded close settles exactly the advance, and the settlement ends holding nothing. The conversion itself is mainnet-only, and its only evidence so far is indicative Textile RFQ previews (latest: 1 USDT → 1,463.462509 cNGN, fee 0.000199 USDT). A firm quote is blocked on an unfunded taker and a ~12-hour proof-of-control signature at run time.

## What does mainnet need?

Four things, all Jason-only:

1. **Funding, about 30 CELO.** Roughly 23 CELO for the Altana session grant (the relay quote is ~22.76 CELO and moves at grant time) plus about 7 CELO of gas buffer across registrations, deployments, swaps, and payouts. And 1 USDT of advance funds, to the taker wallet (addr:0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd), for the 1 USDT run size.
2. **An independent recipient.** A named, consented, independent recipient for the payout. The recorded payouts went to a team-generated test address (addr:0xC933D26230F9D2124b315b037c71d7DC7271EFBF), which does not count.
3. **A Self scan.** The Self Agent ID passport scan, after the session is re-initialised in linked mode with the human wallet address. The session is started; the scan is do-not-scan-yet until then.
4. **The pre-flight re-checks.** Re-read the deployed configuration on chain, confirm the delegate, and verify a fresh proof against the live verifier before any funding — because the settlement has no rescue function. See the [limits](page:reference/limits#the-funding-model-note).

With those four in place, the funded mainnet run is: Altana live session grant, Textile firm quote and swap, and a tagged payout to the independent recipient — at the 1 USDT run size.
