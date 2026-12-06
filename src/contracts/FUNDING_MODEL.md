# Funding model for InvoiceCloseCelo — excess-USDT invariant (Task 4.2 gate)

Fix round 1, review Important 1. This document pins the funding model
that `close()`'s payout math assumes. Do not change `close()`'s payout
logic to "fix" this — the gate below is the fix.

## Invariant

`close()` returns the contract's **whole USDT balance** to the lender
(`msg.sender`, the governed caller) in the same flow as the exact cNGN
advance payout. `amountIn` is never used in the payout math — only in
the `> 0` and `<= maxInput` guards.

That whole-balance refund is the unspent excess **only if** the session
key forwards **just the unspent USDT** to the contract together with the
converted cNGN. The spent portion never enters the contract. In the
fork test this is the setup: the contract is funded directly with
170 cNGN + 25 USDT excess against `amountIn` 100 USDT, i.e. the 75 USDT
spent on the conversion is absent by construction.

## Failure mode if the model is violated

If Task 4.2 instead leaves the **full `amountIn`** in the contract
(e.g. the swap is funded elsewhere and the full input is forwarded),
the lender is **over-refunded**: the full `amountIn` back **plus** the
cNGN advance paid out. Concretely, with the test economics (`amountIn`
100 USDT, advance 160 cNGN), the lender would receive 100 USDT back
and the recipient would still receive 160 cNGN — the lender recovers
the entire input and the advance is paid on top of it. The contract
cannot detect this: it has no record of how much USDT was spent
off-contract.

## Task 4.2 acceptance gate

> **4.2 must forward only unspent USDT to the contract; a test
> asserting over-refund does not occur.**

The Task 4.2 full-flow run must include a test asserting, after the
`close()`:

- the lender's USDT gain equals `amountIn` minus the USDT actually
  spent on the Textile conversion — **not** the full `amountIn`;
- the contract's USDT balance after the close is zero (swept whole);
- the recipient's cNGN gain is exactly `advance`.

If the full-flow test shows the lender gaining the full `amountIn`,
the funding model is violated: stop, do not present the run as a
settlement, and fix the forwarding in Task 4.2 — do not adjust
`close()` to compensate.
