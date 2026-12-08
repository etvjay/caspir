# Deal 2 — classroom sample invoice, 0.2 USDT target — STOPPED at the firm quote

**Status: STOPPED.** Textile's RFQ minimum is 1 USDT (1,000,000 raw units). A 0.2 USDT
firm quote is rejected by the API. The deal cannot run at 0.2 USDT through Textile,
and the brief forbids changing the size again or moving funds to cover it. Nothing
was swapped, no proof was generated, no close was attempted. The new settlement is
deployed and empty — nothing is stuck, and it is reusable for a future $1 deal.

## The document

Source: `workspace/user/files/classroom_sample_invoice_4_bpj4.pdf`
SHA-256: `81d580c4ff7588f6c217895801f0f477920bba45d2e9f810176c8c7fbef6e2f1`

- Supplier: Cedarline Workplace Supply Ltd, Abuja. Invoice INV-2026-1187, issued
  07 Dec 2026, due 21 Dec 2026. Total ₦5,412,625. Balance due ₦3,912,625.
  Advance received ₦1,500,000 (a customer payment already made — distinct from
  any financing advance).
- **HONESTY FLAG:** the document is marked TRAINING COPY / CLASSROOM SAMPLE.
  Its footer states the supplier, customer, references and transaction are
  invented and that it is not a valid tax invoice, accounting record, proof of
  payment or demand for funds. It is NEVER a genuine commercial invoice. The
  genuine Simeon invoice still has to arrive; this run used the document we
  have, as Jason instructed.

## Intended mapping (not executed — no firm quote, no advance to bind)

| Field | Value |
| --- | --- |
| face | 5,412,625,000,000 raw cNGN (invoice total ₦5,412,625 × 10⁶) |
| advance | firm-quote buyAmount for 0.2 USDT (preview: 293,449,229 raw cNGN) |
| invoiceId | 20261187 (digits of INV-2026-1187) |
| amountIn | 200,000 raw USDT (0.2 USDT) |
| recipient | Simeon Jude `0x60fca230712c9b6aeedb96245d192198fc41ca9e` |

## Recon (read-only, 2026-12-08 ~07:33 WAT)

- Lender CELO: 7.027326569497402272. Taker CELO: 1.278374700971306029.
- Taker USDT: 242,168 raw (covers 200,000; buffer 42,168 raw). Taker cNGN: 0.
- Simeon CELO: 1.003784875. Simeon cNGN: **0** (see observation below).
- Textile indicative preview for 0.2 USDT: **accepted** — buyAmount 293,449,229
  raw cNGN, rate 1,467.246145 cNGN/USDT, fee 39, takerPays 200,000.
  The preview enforces no minimum; it is indicative only.

## Settlement deployed (deal 2)

- Address: `0x9c2f66f57a0f9317a249c9e0c9ed06d9b6c64616`
- Deploy tx `0x39835f832dbb882a7a640cbf9a6d69e10b226b253210f74e3bbb28a2e8fb613d`,
  block 84810936, cost 0.219128592 CELO.
- setDelegateSource tx
  `0xc91bd72bf10b637036097b52e5a0f8161660b004996d9d89c033ebd9d7d3e61e`, block
  84810938, cost 0.01476948 CELO.
- Payout verified = Simeon Jude (read programmatically from the deal-1
  settlement record and asserted; never the typo address
  `0x60fca230712c9b6e9edb96245d192198fc41ca9e`). Delegate = agent wallet,
  agentId 10324. Both txs tagged `[celo_b836e07bbac8, celo_b4f5e7ee7c29]`.
- Balances: 0 cNGN / 0 USDT. No tag financed, no nonce consumed. Configured
  for Simeon + fixture issuer + business 7 + maxInput 1,000,000,000 — usable
  for a future $1 deal. Deal 1's settlement (`0x8a725501…`) was not touched.
- Record: `verification/deal2-settlement.json`.

## The stop — firm quote rejected

Script: `scripts/firm-quote-and-swap-deal2.cjs` (deal-2 copy of the deal-1
swap script, SELL_AMOUNT 200,000 raw). The script pre-approves the reactor
before requesting the quote; the approval landed (allowance now 200,000,
gas 0.010902441 CELO — harmless, no funds moved). The firm-quote request
then failed verbatim:

> `RFQ request HTTP 400: {"error":{"code":"invalid_request","message":"sellAmount is below the RFQ minimum (1000000 atomic units)","request_id":"req_3e7ebe4c-7138-4366-91d8-83304317be49","details":{"reason":"below_minimum","field":"sellAmount","minimum":"1000000"}}}`

Per the brief, the run stopped here rather than changing the size again.
No proof was generated (there is no firm buyAmount to bind), no close was
attempted, `scripts/close-deal2.cjs` was prepared but never run.

## Shortfall — what a $1 run needs

- RFQ minimum: 1,000,000 raw USDT. Held: 242,168 raw. **Shortfall: 757,832
  raw USDT (0.757832 USDT).**
- In CELO: ~15.3 CELO at the last run's CELO→USDT rate (21 CELO →
  1,037,618 raw USDT). On hand: lender 6.793 + taker 1.267 ≈ 8.06 CELO
  (~$0.40) — not enough to cover the shortfall by conversion either.
- To run at $1, Jason funds ~0.76 USDT (or ~15.3 CELO) from outside.

## Spend on the stopped run

| Item | Cost (CELO) |
| --- | --- |
| Settlement deploy + setDelegateSource (lender) | 0.233898072 |
| Reactor pre-approval gas (taker) | 0.010902441 |
| **Total** | **0.244800513** |

USDT moved: 0. cNGN moved: 0. Lender now 6.793428497497402272 CELO.
Taker now 1.267472259971306029 CELO, 242,168 raw USDT, allowance 200,000
to the reactor (a future $1 swap re-approves to 1,000,000).

## Observation — Simeon's cNGN is gone

Simeon holds 0 cNGN on all three RPCs (Forno, drpc, Ankr) — he moved his
2,933,980,605 raw cNGN (deal-1 payout + the CELO→cNGN send) before this
run. His nonce is 4 (was 3) and his CELO is 1.003784875 (was 1.08396151).
His funds, his choice; the destination is unverified — the explorer APIs
would not return his history without a key. It does not block deal 2: the
close pays fresh cNGN and verification measures the gain from the
before-balance (0).

## Files

- Scripts: `scripts/deal2-recon.cjs`, `scripts/deploy-settlement-deal2.cjs`,
  `scripts/firm-quote-and-swap-deal2.cjs`, `scripts/close-deal2.cjs`
  (prepared, not run — settlement address filled in).
- Records: `verification/deal2-settlement.json`, `verification/deal2-run.md`
  (this file), `verification/deal2-run.json`.
- Deal-1 records were NOT touched: `mainnet-settlement.json`,
  `mainnet-swap.json`, `mainnet-close.json`, `mainnet-firm-quote.json`.
