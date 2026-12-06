# Simulation — Scoped-on-Celo build (no signing, no broadcast)

- **Date/time:** Sun 2026-12-06, ~21:30–21:37 UTC (22:30–22:37 WAT)
- **Method:** `eth_call` only, via `cast call` and raw `curl` JSON-RPC against Celo mainnet Forno `https://forno.celo.org`. No transaction was signed, sent, or broadcast. No private key was used or created. The `--from` address is a dummy with no funds (`0x1111111111111111111111111111111111111111`).
- **Full RPC reads (chain, block, gas, code, pools, quotes) are in `rpc-reads.md`.** This file covers only the simulation steps.

## (a) QuoterV2 quote via eth_call (live mainnet)

Already run as part of the Step 2 quote work; reproduced here as the simulation's first leg.

Command (USDT→USDC, 100 USDT, fee 500):

```
cast call 0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8 \
  "quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns (uint256,uint160,uint32,uint256)" \
  "(0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e,0xcebA9300f2b948710d2653dD7B07f33A8B32118C,100000000,500,0)" \
  --rpc-url https://forno.celo.org
```

Result: **REVERTED** (exit 1):

```
Error: execution reverted: Unexpected error

Context:
- server returned an error response: error code 3: execution reverted: Unexpected error,
  data: "0x08c379a000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000010556e6578706563746564206572726f7200000000000000000000000000000000"
```

Same revert for fee 3000, for the reverse direction (USDC→USDT), and for 1 USDT. USDT→cNGN (no pool) reverts with a bare `error code 3: execution reverted` and no reason string.

**Why it reverts (established by follow-up reads, not assumed):** both USDT/USDC pools return `liquidity() → 0` (pool 500 `0x2392AE4Ba6Daf181CE7343d237b695CdF525E233`, pool 3000 `0x9AfAc41cbd701a184a74475Aa8BDcda6a1a564a1`), while their `slot0()` values are valid and initialized. A swap against zero liquidity cannot execute, and the Quoter surfaces that as `Unexpected error`.

**Control (proves the simulation path itself works):**

```
cast call 0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8 "quoteExactInputSingle(...)" \
  "(0x471EcE3750Da237f93B8E339c536989b8978a438,0xcebA9300f2b948710d2653dD7B07f33A8B32118C,1000000000000000000,3000,0)" \
  --rpc-url https://forno.celo.org
→ 48212 [amountOut]
  17406843485015771370682 [sqrtPriceX96After]
  1 [initializedTicksCrossed]
  131888 [gasEstimate]
  (exit 0)
```

1 WCELO → 0.048212 USDC on the liquid WCELO/USDC fee-3000 pool (`liquidity() → 105736862914927`). The quoter, the calldata encoding, and the RPC path are all fine — the USDT failures are caused by the pools, not the tooling.

## (a) SwapRouter02 exactInputSingle calldata + eth_call (live mainnet, no send)

Router: `0x5615CDAb10dc425a742d643d949a7F474C01abc4`. Params: tokenIn USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`, tokenOut USDC `0xcebA9300f2b948710d2653dD7B07f33A8B32118C`, fee 500, recipient dummy `0x1111111111111111111111111111111111111111`, deadline `1796596000`, amountIn `100000000` (100 USDT), amountOutMinimum `0`, sqrtPriceLimitX96 `0`.

### 1. Build the calldata

```
cast calldata "exactInputSingle((address,address,uint24,address,uint256,uint256,uint256,uint160)) returns (uint256)" \
  "(0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e,0xcebA9300f2b948710d2653dD7B07f33A8B32118C,500,0x1111111111111111111111111111111111111111,1796596000,100000000,0,0)"
→ 0x414bf38900000000000000000000000048065fbbe25f71c9282ddf5e1cd6d6a887483d5e000000000000000000000000ceba9300f2b948710d2653dd7b07f33a8b32118c00000000000000000000000000000000000000000000000000000000000001f40000000000000000000000001111111111111111111111111111111111111111000000000000000000000000000000000000000000000000000000006b15e1200000000000000000000000000000000000000000000000000000000005f5e10000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000
  (exit 0)
```

Selector `0x414bf389` = `exactInputSingle((address,address,uint24,address,uint256,uint256,uint256,uint160))`. Calldata builds cleanly.

### 2. Run it as eth_call from the dummy address

```
cast call 0x5615CDAb10dc425a742d643d949a7F474C01abc4 \
  "exactInputSingle((address,address,uint24,address,uint256,uint256,uint256,uint160)) returns (uint256)" \
  "(0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e,0xcebA9300f2b948710d2653dD7B07f33A8B32118C,500,0x1111111111111111111111111111111111111111,1796596000,100000000,0,0)" \
  --from 0x1111111111111111111111111111111111111111 --rpc-url https://forno.celo.org
→ Error: server returned an error response: error code 3: execution reverted, data: "0x"
  (exit 1)
```

Raw `eth_call` via curl, verbatim:

```
curl -X POST https://forno.celo.org -d '{"jsonrpc":"2.0","id":1,"method":"eth_call","params":[{"from":"0x1111111111111111111111111111111111111111","to":"0x5615CDAb10dc425a742d643d949a7F474C01abc4","data":"0x414bf389…"},"latest"]}'
→ {"jsonrpc":"2.0","error":{"code":3,"message":"execution reverted","data":"0x"},"id":1}
```

**Result: REVERTED with empty revert data (`0x`) — no reason string surfaced by the node.**

### 3. Diagnosis — where does it revert?

The same empty-data revert occurs for the **control** pair (WCELO→USDC, liquid pool) from the same dummy:

```
cast call $ROUTER "exactInputSingle(...)" "(0x471EcE3750Da237f93B8E339c536989b8978a438,0xcebA9300f2b948710d2653dD7B07f33A8B32118C,3000,0x1111…,1796596000,1000000000000000000,0,0)" --from 0x1111… --rpc-url $RPC
→ Error: server returned an error response: error code 3: execution reverted   (exit 1, no reason shown)
```

Direct `transferFrom` probes against the dummy (zero balance, zero allowance) show the proximate failure is the token pull, and the tokens do surface reasons when called directly:

```
cast call 0x48065fbB… "transferFrom(address,address,uint256) returns (bool)" 0x1111… 0x1111… 100000000 --from 0x1111…
→ Error: execution reverted: ERC20: transfer amount exceeds balance
  data: "0x08c379a0…45524332303a207472616e7366657220616d6f756e7420657863656564732062616c616e6365…"   (exit 1)

cast call 0xcebA9300… "transferFrom(address,address,uint256) returns (bool)" 0x1111… 0x1111… 100000000 --from 0x1111…
→ Error: execution reverted: ERC20: transfer amount exceeds allowance
  data: "0x08c379a0…45524332303a207472616e7366657220616d6f756e74206578636565647320616c6c6f77616e6365…"   (exit 1)
```

Interpretation, kept separate from the raw result: the router simulation from an unfunded dummy cannot get past the token pull (`transferFrom` from a zero-balance, zero-allowance address), which is the expected outcome of a no-signing simulation — it does **not** by itself prove the swap would fail for a funded taker. What proves the USDT swap would fail for a funded taker is the quoter evidence in `rpc-reads.md` §6: the USDT/USDC pools have zero liquidity, so the pool step reverts with `Unexpected error` regardless of funding. The router's empty `0x` revert data (vs. the tokens' explicit reasons when called directly) is a property of how the revert propagates through SwapRouter02/Forno, recorded as observed.

**Simulation (a) verdict:** calldata builds; eth_call reverts (`data: "0x"`). No swap was executed, nothing was sent. A funded-taker simulation would still be expected to revert at the pool step given zero liquidity — that is the quoter finding, not a simulation finding.

## (b) Textile FX RFQ quote — USDT → cNGN, 100 USDT (read-only HTTP)

Docs read first: `~/workspace/scoped-celo/resources/textile/textile-docs.md`, plus the live spec `GET https://api.textilecredit.com/v2/openapi.json` (`CreateRfqRequest` schema). Per the docs, `POST /v2/rfq/preview` is indicative, free, unlocked, and `taker` may be omitted. No wallet signature, no taker signature, no API key was used.

### Attempt 1 — timed out

```
curl -m 90 -X POST https://api.textilecredit.com/v2/rfq/preview \
  -H 'Content-Type: application/json' \
  -d '{"chainId":42220,"sellToken":"0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e","buyToken":"0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f","sellAmount":"100000000"}'
→ (no body) HTTP_STATUS:000, curl exit 28 (timeout after 90 s)
```

### Attempt 2 (retry, 150 s timeout) — succeeded

```
curl -m 150 -X POST https://api.textilecredit.com/v2/rfq/preview -H 'Content-Type: application/json' \
  -d '{"chainId":42220,"sellToken":"0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e","buyToken":"0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f","sellAmount":"100000000"}'
→ HTTP 200, curl exit 0
{"data":{"status":"preview","sellAmount":"100000000","buyAmount":"146246456887","feeAmount":"19995","takerPays":"100000000","rateRay":"683640527970201559553902","routing":{"preferenceApplied":false,"restrictionApplied":false,"fallbackUsed":false,"targetMakerWallets":[],"preferredQuotesReceived":0,"openMarketQuotesReceived":0},"availableSellAmount":"25026585413"}}
```

- **Indicative rate: 1,462.4646 cNGN per USDT** (100 USDT → 146,246.456887 cNGN; both tokens 6 decimals).
- vs 2026-12-04 observed 1,449.96 cNGN/USDT: **+12.50 (+0.86%)**.
- `feeAmount` `19995` as returned (≈ 2.0 bps of notional).
- `availableSellAmount` `25026585413` (≈ 25,026.59 USDT of published corridor depth).
- `rateRay` `683640527970201559553902` as returned (implies ≈ 1,462.77 by inversion, ~0.02% off the `buyAmount`/`sellAmount` ratio — recorded as returned, not reconciled).
- Corroborated by `GET /v2/rfq/levels?chainId=42220` (HTTP 200, `asOf 2026-12-06T21:37:14.927Z`): USDT→cNGN ladder live, `minSellAmount 1000000`, `maxSellAmount 25026585413`; level `sellAmount 250265854 → buyAmount 366004469122` implies ≈ 1,462.47, consistent with the preview.

### Firm quote — NOT attempted (needs a wallet)

Per the docs, `POST /v2/rfq/request` (firm quote, 60 s TTL, bound to a named taker) requires either an API key or a proof-of-control wallet signature from the taker. No wallet was created or used and no API key exists in scope, so no firm quote was requested. **The 1,462.4646 figure is indicative only, not a locked quote.** A firm quote must be obtained at execution time with a real taker wallet.

## Simulation summary

| Simulation | Result |
|---|---|
| QuoterV2 USDT→USDC 100 USDT (fee 500/3000) | ❌ Reverted: `Unexpected error` — pools have zero liquidity |
| QuoterV2 USDT→cNGN (any tier) | ❌ Reverted: no pool exists |
| QuoterV2 control WCELO→USDC 1 WCELO | ✅ 48,212 (0.048212 USDC), gas estimate 131,888 — path works |
| SwapRouter02 exactInputSingle calldata | ✅ Builds (`0x414bf389…`) |
| SwapRouter02 exactInputSingle eth_call (dummy) | ❌ Reverted, `data: "0x"` (empty) — unfunded dummy fails the token pull; funded-taker swap would still revert at the zero-liquidity pool per quoter evidence |
| Textile RFQ preview USDT→cNGN 100 USDT | ✅ **1,462.4646 cNGN/USDT** (retry after 90 s timeout on first attempt) |
| Textile firm RFQ | ⏸️ Not attempted — needs a taker wallet/signature or API key |

## What this means for the build

- The Uniswap v3 leg cannot price or execute the settlement swap on Celo mainnet as of this check (no USDT/cNGN pool; USDT/USDC pools empty). Do not build the settlement leg on Uniswap v3 on Celo without new liquidity.
- The Textile FX corridor is live and pricing: indicative 1,462.4646 cNGN/USDT for 100 USDT, ~25k USDT of published depth, no key/signature needed for preview. A firm quote at execution time needs a taker wallet.
- All other infrastructure (ERC-8004 proxies + implementations, Uniswap contracts, Permit2, USDT, cNGN, Textile reactor) is deployed with code on mainnet — see `rpc-reads.md`.
