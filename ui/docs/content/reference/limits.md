---
title: Limits
kicker: Reference
description: The six honest limits of this build, in full — plus the funding-model note: the settlement contract has no rescue, so the pre-flight checks are the safety.
---

These limits are not footnotes. They are the boundary of what this build proves, and they are rendered here from the same source the landing page and the app read — `ui/shared/config.js` — so the three surfaces can never disagree about them.

{{limits}}

## The funding-model note

The settlement contract has **no rescue or withdraw function**. There is no owner back door, no admin key, and no way to pull funds out of a deployed settlement except through a successful `close()` — which pays the exact advance to the configured recipient and returns any excess USDT to the lender.

That is a deliberate design choice, and it has a sharp edge: funds sent to a **misconfigured deployment are stuck**. If the settlement were deployed pointing at the wrong verifier, the wrong tokens, or the wrong recipient, the money in it could not be recovered — no transaction, no key, and no upgrade path can move it. The pre-flight checks exist to catch exactly that, before any funding:

- Re-read the deployed configuration on chain (verifier, USDT, cNGN, lender signer, payout recipient, delegate source) and compare it, field by field, with the intended values.
- Confirm the delegate source reads the live registry for the right agentId, and that `currentDelegate()` is the agent wallet that will close.
- Confirm the verifier accepts a fresh proof for the run's economics before any funds move.
- Keep the run size at 1 USDT, so the worst case of a misconfiguration is bounded at about $2.50 all-in.

The Sepolia leg proves the mechanics — the binding denials hold on chain, the correct close passes binding and reverts only at an empty payout, the funded close settles exactly the advance with the settlement ending 0/0, and a reverted close consumes no state. What Sepolia cannot prove is the conversion leg: the Textile swap has never run anywhere, the session-key close has never run anywhere, and the funding-model gate (forward only unspent USDT) is untestable on Sepolia because no wallet holds Sepolia USDT. The mainnet flip is safe to attempt only with the pre-flight re-checks run first, the 1 USDT size kept, and the lender-EOA close accepted as the fallback if the Altana grant fails.

## What is still untested

In value order, from `verification/testnet-coverage.md` §5:

1. **Textile swap + live forwarding.** The conversion leg has never run anywhere. On mainnet, if the swap under-delivers, `close()` reverts `PayoutFailed` and the funds sit in the settlement until topped up — recoverable by retry, not lost, but the flow stalls. If the forwarding sent the full input instead of only the unspent USDT, the lender would be over-refunded.
2. **Session-key close.** No session exists on any chain, so no session-key close, no revocation, and no tag-through-relay has ever been tested. The lender-EOA close is proven on Sepolia twice (the recorded run and the Job 2 replacement close).
3. **Self passport scan, faucet agent-key flow, trusted setup, browser DOM path.** All Jason-only, out of scope, or blocked as recorded; none is a contract-safety item.
