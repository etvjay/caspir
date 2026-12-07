# CELO → cNGN for Simeon Jude — $1 worth, sent 2026-12-07

Jason: "swap usdt to cNGN and send it over. from Celo to cNGN if possible."

## Result

Simeon Jude (`0x60fca230712c9b6aeedb96245d192198fc41ca9e`) received **1,470,260,993 raw
cNGN = 1,470.260993 cNGN ≈ $1.00**. His balance went from 1,463,719,612 (the
recorded deal) to **2,933,980,605 raw cNGN**. The whole path started from CELO
— no USDT was funded in for this run.

## The route (verified live first)

Textile has no native-CELO leg, but it does have a **WCELO → USDT** corridor
(live levels, 2026-12-07 10:12 UTC), and no USDC → cNGN corridor exists. The
WCELO contract (`0x471EcE3750Da237f93B8E339c536989b8978a438`) **is** Celo's
native asset as an ERC-20 (name "Celo native asset", `balanceOf` mirrors the
native balance), so funding CELO gives the taker WCELO automatically — no
wrapping step exists or was needed.

Path actually run (taker wallet `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd`):

1. **Fund:** lender → taker **21 CELO** (tagged transfer). Lender
   29.0367 → 8.0320 CELO.
2. **Leg 1 — WCELO → USDT (Textile):** taker approved the reactor for 21
   WCELO, firm quote `rfq_d9JJctJnn_gIJITd`, sold 21 WCELO → **1,037,618 raw
   USDT** (1.037618 USDT). Swap `0xefca3a0fc8121eca0a8e1e3a013a8e56fef1c97649f2f3dd0abcc81da74f5d34`,
   block 84738015. Taker USDT 204,550 → 1,242,168.
3. **Leg 2 — USDT → cNGN (Textile, the recorded corridor):** taker approved
   the reactor for 1 USDT, firm quote `rfq_C4eA3HTNLm1ctBhL`, sold exactly
   1,000,000 raw USDT → **1,470,260,993 raw cNGN**. Swap
   `0xa4d66e0c66b8497b0fb9b78004b358cf2438932f789406686e501290bbbc712a`,
   block 84738028. Taker USDT 1,242,168 → 242,168.
4. **Send:** taker → Simeon the full **1,470,260,993 raw cNGN**.
   Tx `0x296032d658d3e92eb78d7c0ed3d158f36e3e5cf22ee9a46edf2b9837098605c2`,
   block 84738031. Taker cNGN 1,470,260,993 → 0.

Every transaction (funding, both approvals, both swaps, the send) went through
the ONE tagged client. All three counted txs decode to
`[celo_b836e07bbac8, celo_b4f5e7ee7c29]` (assigned code first).

## Indicative vs firm

Live previews just before the run: 21 WCELO → 1,038,142 USDT; 1 USDT →
1,469,560,807 cNGN. Firm results: 1,037,618 USDT (−0.05%) and 1,470,260,993
cNGN (+0.05%) — both well inside the 2× abort band.

## First attempt failed, then succeeded

The first run (~10:16 UTC) funded the taker and approved WCELO, then failed
at swap 1 with `TRANSFER_FROM_FAILED` during viem's gas-estimation
simulation — no swap tx was broadcast. Diagnosis: a stale Forno node
simulation, not an on-chain failure. The exact swap calldata traces clean
(all three transfers succeed), the taker-side `transferFrom` simulates true,
and the maker held 20,090 USDT with max allowance. Fix: the script was made
idempotent (funding only the shortfall) and given explicit gas limits so the
swaps no longer depend on `estimateGas`; the re-run succeeded end to end.
The first-attempt quote (`rfq_46G806eQs81LL_nz`) lapsed unused; its funding
tx hash was not captured, but the balances reconcile exactly (lender −21 CELO
− 0.004675725 gas; taker +21 CELO − gas).

## Final balances (verified on two RPCs, Forno + drpc, agreeing)

| Wallet | CELO | USDT (raw) | cNGN (raw) |
|---|---|---|---|
| Lender | 8.032002294497402272 | 0 | 0 |
| Taker | 1.278374700971306029 | 242,168 | 0 |
| Simeon Jude | 0.15 (from the earlier send) | 0 | **2,933,980,605** |

Reconciliation: taker USDT 204,550 + 1,037,618 − 1,000,000 = 242,168 ✓;
Simeon 1,463,719,612 + 1,470,260,993 = 2,933,980,605 ✓; lender
29.036678019497402272 − 21 − 0.004675725 = 8.032002294497402272 ✓.

## Files

- Script: `scripts/celo-to-cngn-simeon.cjs` (fund → approve → quote → swap →
  approve → quote → swap → send, with clock guards, 2× bands, exact-balance
  checks, and tagged-client sends throughout)
- Records: `verification/celo-to-cngn-simeon.json` (full),
  `verification/celo-to-cngn-quote1.json`, `verification/celo-to-cngn-quote2.json`
- Recon: `scripts/recon-wcelo-quote.cjs` (firm quote with the lender as taker,
  lapsed unused — used only to inspect the WCELO swap mechanics before moving
  funds: swap value 0, reactor pulls WCELO via `transferFrom`, approval is a
  standard ERC-20 `approve` on the native-asset contract)

## Notes

- The taker keeps 242,168 raw USDT (0.242168 USDT) and 1.278 CELO — gas +
  change from the two legs, not stranded in any contract.
- The recipient was read from the live settlement record and asserted against
  the address Jason pasted; the known typo address was refused by the script.
- No submission update was made.
