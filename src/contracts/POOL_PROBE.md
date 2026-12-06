# POOL_PROBE.md — Uniswap v3 pool probe outcome (Task 1 evidence, cited not re-probed)

Phase 4, Task 4.1. This file records the Task 1 pool-depth probe outcome
from `verification/simulation.md` and `verification/rpc-reads.md`
(checked 2026-12-06). Do NOT re-probe live pools for this task; cite this
file. If Celo liquidity changes, re-probe and update this file with a new
dated entry — do not silently edit the figures below.

## Outcome

- **No USDT/cNGN pool exists on Celo mainnet at any fee tier**
  (500, 3000, 10000): `getPool` returns `0x0000000000000000000000000000000000000000`
  for every tier. `quoteExactInputSingle` USDT→cNGN reverts — there is no
  pool to quote against.
- **USDT/USDC pools exist but have zero liquidity**, so every quote reverts:
  - Fee 500: `0x2392AE4Ba6Daf181CE7343d237b695CdF525E233`, `liquidity() → 0`
  - Fee 3000: `0x9AfAc41cbd701a184a74475Aa8BDcda6a1a564a1`, `liquidity() → 0`
  - Both pools are initialized (valid `slot0`, price ≈ 1.0) but hold no
    active liquidity. `quoteExactInputSingle` (100 USDT, either fee)
    reverts with `Unexpected error` in every direction and amount tried.
- **Control leg works — CELO→USDC (control only, never settlement):**
  - WCELO/USDC fee-3000 pool `0xeCbc2F008c20729b9239317408367377c5473812`,
    `liquidity() → 105736862914927`.
  - `quoteExactInputSingle` 1 WCELO → 48,212 raw USDC (0.048212 USDC),
    gas estimate 131,888; on the Anvil fork 0.1 CELO → 4,829 raw USDC.
  - The control proves the quoter, the calldata encoding, and the RPC path
    are correct — the USDT failures are caused by the pools, not the tooling.

## Consequence for the build

The Uniswap v3 settlement leg is dead on Celo: `InvoiceCloseCelo.sol`
contains NO Uniswap call. The USDT→cNGN conversion is executed BEFORE
`close()` by the Altana session key through Textile's LimitOrderReactor
(`0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`, 6,888 bytes of code on
mainnet), and `close()` settles from the contract's already-converted
cNGN balance, reverting when converted cNGN is below the advance.

Textile FX is the live route (RFQ preview, 22:39 WAT 6 Dec 2026):
100 USDT → 146,246.456887 cNGN at 1,462.4646 cNGN/USDT (HTTP 200,
fee 19,995, ~25,026.59 USDT published corridor depth). The figure is
**indicative only, not a locked quote** — a firm quote (60 s TTL, bound
to a named taker) needs the taker wallet + proof-of-control signature at
run time (Jason-only, Task 4.2).

## What the fork test proves — and does not prove

The forge test (`test/InvoiceCloseCelo.t.sol`) funds the contract directly
with fork cNGN/USDT balances to test `close()` in isolation. It proves
`close()` settles correctly GIVEN converted balances. It does NOT prove
the live Textile swap — that is the full settlement flow in Task 4.2
(Textile swap via the session key, then `close()`).
