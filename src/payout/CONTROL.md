# CONTROL.md — Uniswap v3 CELO→USDC control leg (Phase 4, Task 4.4)

## Scope statement

This leg is a **control only**. It proves the Uniswap v3 quoter and the
RPC path work on the Anvil fork of Celo mainnet. It is **NEVER the
settlement leg** and must never be presented as one.

- Settlement is **Textile FX USDT→cNGN** (see the plan's decision record,
  `docs/superpowers/plans/2026-12-06-scoped-celo-unified.md` lines 13–15,
  and `src/payout/textile.cjs`). Textile is the only live route for
  USDT→cNGN and the Loops Track 1 requirement.
- CELO→USDC pays no local currency and scores zero on Track 1. Its only
  uses are as a verified control/fallback leg and for fee/gas paths.
- A quote is **read-only**: `quoteExactInputSingle` is an `eth_call`.
  This leg executes **no swap**, spends nothing, signs nothing, and
  broadcasts nothing. There is deliberately no swap function in
  `src/payout/uniswap-control.cjs`; the SwapRouter02 address is exported
  for reference only and nothing in this module calls it.
- Fork only (Anvil, `http://127.0.0.1:8545`, chain 42220). No mainnet
  broadcast, no real funds.

## The USDT legs are dead

Do not implement a Uniswap settlement leg. Evidence in
`src/contracts/POOL_PROBE.md` (Task 1 probe, cited not re-probed):

- **No USDT/cNGN pool exists** on Celo mainnet at any fee tier (500,
  3000, 10000): `getPool` returns the zero address for every tier, and
  `quoteExactInputSingle` USDT→cNGN reverts — there is no pool to quote
  against.
- **USDT/USDC pools exist but have zero liquidity**, so every quote
  reverts: fee 500 `0x2392AE4Ba6Daf181CE7343d237b695CdF525E233`,
  fee 3000 `0x9AfAc41cbd701a184a74475Aa8BDcda6a1a564a1` — both
  `liquidity() → 0`.
- `InvoiceCloseCelo.sol` contains **no Uniswap call**. The USDT→cNGN
  conversion is executed before `close()` by the Altana session key
  through Textile's LimitOrderReactor, and `close()` settles from the
  contract's already-converted cNGN balance.

## Control result (verified 2026-12-07 ~02:10 WAT)

Anvil fork live, PID 1817, block 84,700,605 (`0x50c6dbd`), chain 42220.
QuoterV2 `0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8`,
WCELO/USDC fee-3000 pool `0xeCbc2F008c20729b9239317408367377c5473812`,
`liquidity() → 105,736,862,914,927` (matches POOL_PROBE.md).

Exact quoter output (`cast call`, struct signature — see the ABI note
below):

| amountIn | amountOut (raw USDC) | USDC | sqrtPriceX96After | ticks crossed | gasEstimate |
| --- | --- | --- | --- | --- | --- |
| 1 WCELO (1e18) | 48,212 | 0.048212 | 17406843485015771370682 | 1 | 131,888 |
| 0.1 CELO (1e17) | 4,829 | 0.004829 | 17435159350812773107100 | 1 | 131,914 |

Both match the plan's expectations exactly (1 WCELO → ~0.048 USDC live;
0.1 CELO → 4,829 raw USDC on the fork). The test in
`tests/control-uniswap.test.cjs` asserts positivity and a loose sanity
band (1,000–10,000 raw USDC for 0.1 CELO), not the exact figure — fork
liquidity moves, so the exact output is recorded here and in the task
report, never forced to match.

## Verified addresses (code lengths on the fork, 2026-12-07 ~02:05 WAT)

| Contract | Address | Code on fork |
| --- | --- | --- |
| WCELO (canonical Celo) | `0x471EcE3750Da237f93B8E339c536989b8978a438` | 2,585 bytes |
| Celo USDC | `0xcebA9300f2b948710d2653dD7B07f33A8B32118C` | 1,798 bytes |
| QuoterV2 | `0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8` | 8,273 bytes |
| SwapRouter02 (reference only) | `0x5615CDAb10dc425a742d643d949a7F474C01abc4` | 24,497 bytes |

Celo USDC is `0xcebA9300f2b948710d2653dD7B07f33A8B32118C`. The commonly
quoted `...6A8cEE16` has empty code on mainnet — never use it.

## ABI note (gotcha found during this task)

QuoterV2's `quoteExactInputSingle` takes **one tuple param**
`((address,address,uint256,uint24,uint160))`, not five separate args.
The five-arg form is the v1 Quoter; calling it against this address
reverts with empty data (`0x`, gas used 24,170, no subcall — observed
2026-12-07). The helper in `src/payout/uniswap-control.cjs` uses the
tuple ABI, matching Task 1 (`verification/rpc-reads.md` §6).
