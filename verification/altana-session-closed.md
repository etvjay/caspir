# Altana session-key path — CLOSED

Status: **CLOSED** 2026-12-07 ~09:57 WAT, by Jason's decision.

## What was tried

- Mainnet grant attempted twice, same admin wallet (lender
  `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78`), same session key (agent
  `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`), same terms (1 USDT/day
  cap, same allowlist, 24h expiry):
  - 07:21 UTC: `AltanaError unknown: Invalid auth item nonce, expected 1, got 0`
  - 08:51 UTC: `AltanaError unknown: Invalid auth item nonce, expected 7, got 0`
- Sepolia grant attempted twice: expected 6, then 10, got 0.
- **0 CELO spent in all attempts.** The relay refuses before any
  on-chain transaction. No session key was ever granted, no grant
  transaction exists, no revoke transaction exists.
- Records: `verification/altana-mainnet-grant.json` (latest attempt),
  `verification/altana-mainnet-grant-2026-12-07-0721.json` (first attempt),
  `verification/altana-mainnet-quote.json` (fresh quote: total needed
  23.615907094930547706 CELO; lender held 29.19 CELO — sufficient).
- Sponsor documents pulled via Loops CLI knowledge graph:
  `verification/altana-sponsor-docs.md`. Track 4 requires an agent
  working from an Altana wallet under a session key a person grants and
  can revoke, with real use and a named user. That requirement is unmet.
  Product reviews (5,000 XP) require a live session key with its
  transaction hash — also unmet, so any XP for the bug report is Altana's
  judgement call, not earned.

## Why it stays closed

- Each attempt moves the relay's expected nonce further (1 → 7 mainnet,
  6 → 10 Sepolia) while the relay still prepares nonce 0. The gap widens;
  no further retry with the same wallet/terms is expected to succeed.
- The only untested path — a fresh nonce-0 admin EOA — was explicitly
  NOT attempted: it changes the wallet/trust story and needs Jason's
  explicit decision. It stays closed unless he reopens it.
- Carried limitation: the session design's `close()` rule points at the
  dead-fork settlement `0xA21DDc1f…`, not the live mainnet settlement
  `0x8a725501…`. Even a successful grant under the old terms would have
  needed a fresh grant for a session-key close.

## Where the closure is recorded

- Submission (project `caspir-a7dd3`): Altana track-details field now
  carries the closure line, and the description reads exactly 1,463.72
  cNGN. Updated 2026-12-07 ~09:57 WAT via `loops project update
  --confirm`; platform reports "Saved — everything this event asks for
  is in", missing: [].
- The scoped-key design itself (per-quote binding, spend cap, allowlist,
  expiry, one-transaction revocation, fail-closed close) remains built and
  tested in `src/authority/` — the design is sound; the relay path to a
  live session is what is closed.
