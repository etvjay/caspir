---
title: Limits
kicker: Reference
description: The six honest limits of this build, in full — plus the funding-model note: the settlement contract has no rescue, so the pre-flight checks are the safety.
---

These limits are not footnotes. They are the boundary of what this build proves, and they are rendered here from `ui/shared/config.js`, the record source. The landing page and the app do not carry them: product surfaces show only what works, and the limits live here, in the docs and the repo record.

{{limits}}

## The funding-model note

The settlement contract has **no rescue or withdraw function**. There is no owner back door, no admin key, and no way to pull funds out of a deployed settlement except through a successful `close()` — which pays the exact advance to the configured recipient and returns any excess USDT to the lender.

That is a deliberate design choice, and it has a sharp edge: funds sent to a **misconfigured deployment are stuck**. If the settlement were deployed pointing at the wrong verifier, the wrong tokens, or the wrong recipient, the money in it could not be recovered — no transaction, no key, and no upgrade path can move it. The pre-flight checks exist to catch exactly that, before any funding:

- Re-read the deployed configuration on chain (verifier, USDT, cNGN, lender signer, payout recipient, delegate source) and compare it, field by field, with the intended values.
- Confirm the delegate source reads the live registry for the right agentId, and that `currentDelegate()` is the agent wallet that will close.
- Confirm the verifier accepts a fresh proof for the run's economics before any funds move.
- Keep the run size at 1 USDT, so the worst case of a misconfiguration is bounded at about $2.50 all-in.

The Sepolia leg proves the mechanics — the binding denials hold on chain, the correct close passes binding and reverts only at an empty payout, the funded close settles exactly the advance with the settlement ending 0/0, and a reverted close consumes no state. The mainnet run has now exercised the conversion leg end to end: the Textile swap filled, the advance funded the settlement, the lender-EOA close settled exactly the advance with the settlement ending 0/0, and the recipient gained exactly the advance. What mainnet did not exercise is the session-key close: the Altana grant failed on mainnet, so no session-key close, no revocation, and no tag-through-relay has ever run on any chain. The funding-model gate held in the narrow sense — only the exact advance entered the settlement — but the over-refund path (forwarding more than the unspent USDT) was never exercised, because no excess USDT was ever sent to the settlement.

## What is still untested

In value order, from `verification/testnet-coverage.md` §5:

1. **Textile swap + live forwarding — swap RUN on mainnet, over-refund path untested.** The conversion leg ran end to end on mainnet: firm quote rfq_o4sbOZkhtQ9hxPu9 filled, 1 USDT → 1,463,719,612 raw cNGN, and the close settled exactly the advance. What remains untested is the over-refund path: if the forwarding sent the full input instead of only the unspent USDT, the lender would be over-refunded. On the recorded run no excess USDT entered the settlement, so that path was not exercised. The under-delivery case is untested too: if a swap under-delivered, `close()` would revert `PayoutFailed` and the funds would sit in the settlement until topped up — recoverable by retry, not lost, but the flow stalls.
2. **Session-key close.** No session exists on any chain — the mainnet grant failed on an auth-item nonce, 0 CELO spent — so no session-key close, no revocation, and no tag-through-relay has ever been tested. The lender-EOA close is proven on Sepolia twice (the recorded run and the Job 2 replacement close) and on mainnet once.
3. **Self passport scan, faucet agent-key flow, trusted setup, browser DOM path.** All Jason-only, out of scope, or blocked as recorded; none is a contract-safety item. The launch video is not made either — the run is recorded in transactions and JSON, not on film.
