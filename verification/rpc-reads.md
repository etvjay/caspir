# RPC verification — Scoped-on-Celo build (read-only)

- **Date/time of checks:** Sun 2026-12-06, ~21:23–21:37 UTC (22:23–22:37 WAT)
- **Method:** `cast` 1.10.1 at `~/.foundry/bin/cast` (NOT on PATH; `export PATH="$HOME/.foundry/bin:$PATH"`), plus raw `curl` JSON-RPC where noted.
- **Scope:** read-only. No signing, no broadcast, no deployment, no private keys, no funds spent. Nothing was sent to any chain.
- **Prior inventory byte lengths being checked against:** 130, 130, 135, 24535, 24497, 8273, 17958, 9152, 24384, 2227, 2196, 6888 (in the address order listed below).

## 1. Networks

### Celo mainnet — Forno https://forno.celo.org

| Check | Command | Output | Exit |
|---|---|---|---|
| chainId | `cast chain-id --rpc-url https://forno.celo.org` | `42220` | 0 |
| Latest block number | `cast block-number --rpc-url https://forno.celo.org` | `84691429` (a second later `cast block` showed block `84691430`) | 0 |
| Latest block | `cast block --rpc-url https://forno.celo.org` | number `84691430`, hash `0x645cf82927005c98fdadae3e45714c0bd068bc4c94c1ceaecbe69ec18ecaf932`, timestamp `1796592188` (Sun, 6 Dec 2026 21:23:08 +0000), `baseFeePerGas 200000000000` (200 gwei), `gasLimit 30000000`, `gasUsed 953351`, miner `0x4200000000000000000000000000000000000011` | 0 |
| Gas price | `cast gas-price --rpc-url https://forno.celo.org` | `202500000000` (202.5 gwei) | 0 |
| `cast fee` | `cast fee --rpc-url https://forno.celo.org` | `200000000000` (200 gwei base fee) | 0 |
| Fee history | `curl eth_feeHistory ["0x5","latest",[]]` | `baseFeePerGas`: `["0x2e90edd000" ×6]` (200 gwei flat), `gasUsedRatio`: `[0.0495, 0.0177, 0.0123, 0.0252, 0.0367]`, `reward`: `[[],[],[],[],[]]` (no priority-fee data — Celo blocks carry no tip here), `oldestBlock 0x50c4a76` | 0 |

Note: `cast fees` does not exist in cast 1.10.1 — `error: unrecognized subcommand 'fees'` (tip suggested `fee`). Fee history was taken via `curl eth_feeHistory` instead.

### Celo Sepolia — Forno https://forno.celo-sepolia.celo-testnet.org

| Check | Command | Output | Exit |
|---|---|---|---|
| chainId | `cast chain-id --rpc-url https://forno.celo-sepolia.celo-testnet.org` | **FAILED (first attempt):** `Error: MPP HTTP request to https://forno.celo-sepolia.celo-testnet.org/ failed: HTTP request failed: error sending request: error sending request: operation timed out` | 1 |
| chainId (retry, curl) | `curl eth_chainId` (120 s timeout) | `0xaa044c` = **11142220** | 0 |
| Latest block number | `cast block-number ...` | **FAILED (first attempt):** same MPP timeout error | 1 |
| Latest block number (retry, curl) | `curl eth_blockNumber` | `0x294d53e` = **43,308,350** | 0 |
| Latest block | `cast block ...` | **FAILED (first attempt):** same MPP timeout error | 1 |
| Latest block (retry, curl) | `curl eth_getBlockByNumber ["latest",false]` | number **43,308,354**, timestamp `1796592342` = `2026-12-06T21:25:42+00:00`, hash `0x3825bdc1a4239d793263c7c84767133669baf16d1a04630bdb761dc080eabaac`, `baseFeePerGas 0xba43b7400` = 50,000,000,000 (50 gwei), `gasLimit 30000000`, `gasUsed 46086` | 0 |
| Gas price | `cast gas-price --rpc-url https://forno.celo-sepolia.celo-testnet.org` | `52500000000` (52.5 gwei) — this cast call **succeeded** while the other three timed out in the same batch | 0 |
| Fee history | `curl eth_feeHistory ["0x5","latest",[]]` | `baseFeePerGas`: `["0xba43b7400" ×6]` (50 gwei flat), `gasUsedRatio`: `[0.00297, 0.00154, 0.00154, 0.00154, 0.00154]`, `reward`: `[[],[],[],[],[]]`, `oldestBlock 0x294d7fe` | 0 |

**Sepolia caveat (BLOCKED-then-recovered):** the first `cast` batch against Sepolia Forno timed out on chain-id, block-number, and block (MPP HTTP timeout), while `cast gas-price` in the same batch succeeded. A retry via raw `curl` with a 120 s timeout succeeded on all three calls. The endpoint is reachable but flaky/slow under `cast`'s default timeouts — treat Sepolia Forno as **unreliable, not dead**. Block numbers observed (43,308,350 then 43,308,354) differ because the chain advanced between calls.

## 2. eth_getCode — Celo mainnet (12 addresses)

Command per address: `cast code <address> --rpc-url https://forno.celo.org`; byte length = (hex length − 2) / 2.

| # | Contract | Address | Bytes (measured) | Prior inventory | Match? |
|---|---|---|---|---|---|
| 1 | ERC-8004 Identity | `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` | **130** (`0x60806040527f360894a1…`) | 130 | ✅ |
| 2 | ERC-8004 Reputation | `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63` | **130** (`0x60806040527f360894a1…`) | 130 | ✅ |
| 3 | SelfAgentRegistry | `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` | **135** (`0x6080604052600a600c56…`) | 135 | ✅ |
| 4 | Uniswap v3 Factory | `0xAfE208a311B21f13EF87E33A90049fC17A7acDEc` | **24535** | 24535 | ✅ |
| 5 | Uniswap v3 SwapRouter02 | `0x5615CDAb10dc425a742d643d949a7F474C01abc4` | **24497** | 24497 | ✅ |
| 6 | Uniswap v3 QuoterV2 | `0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8` | **8273** | 8273 | ✅ |
| 7 | Uniswap UniversalRouter | `0x643770E279d5D0733F21d6DC03A8efbABf3255B4` | **17958** | 17958 | ✅ |
| 8 | Permit2 | `0x000000000022D473030F116dDEE9F6B43aC78BA3` | **9152** | 9152 | ✅ |
| 9 | Uniswap NonfungiblePositionManager | `0x3d79EdAaBC0EaB6F08ED885C05Fc0B014290D95A` | **24384** | 24384 | ✅ |
| 10 | USDT | `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` | **2227** | 2227 | ✅ |
| 11 | cNGN | `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` | **2196** | 2196 | ✅ |
| 12 | Textile LimitOrderReactor | `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` | **6888** | 6888 | ✅ |

**All 12 byte lengths confirmed, none corrected.** All 12 addresses hold non-empty code on Celo mainnet.

## 3. Proxy resolution (EIP-1967 implementation slot)

Slot read: `cast storage <proxy> 0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc --rpc-url https://forno.celo.org`

| Proxy | Implementation slot value | Implementation address | Impl code bytes (`cast code`) |
|---|---|---|---|
| ERC-8004 Identity `0x8004A169…` | `0x0000000000000000000000007274e874ca62410a93bd8bf61c69d8045e399c02` | **`0x7274e874ca62410a93bd8bf61c69d8045e399c02`** | 14,474 |
| ERC-8004 Reputation `0x8004BAa1…` | `0x00000000000000000000000016e0fa7f7c56b9a767e34b192b51f921be31da34` | **`0x16e0fa7f7c56b9a767e34b192b51f921be31da34`** | 10,491 |
| SelfAgentRegistry `0xaC3DF9AB…` | `0x000000000000000000000000be81bd959cd3b07cafd242f9b7ce5936fbec4c66` | **`0xbe81bd959cd3b07cafd242f9b7ce5936fbec4c66`** | 41,516 |

All three proxies **resolved** — no UNVERIFIED entries. The 130/135-byte proxy code is the EIP-1967 delegate stub (the Identity/Reputation proxies' code begins `0x60806040527f360894a1…`, embedding the slot constant).

Exposed-function probes (all reverted, verbatim):

```
cast call 0x8004A169… "implementation() returns (address)" --rpc-url $RPC
→ Error: server returned an error response: error code 3: execution reverted   (exit 1)
cast call 0x8004A169… "admin() returns (address)" --rpc-url $RPC
→ Error: server returned an error response: error code 3: execution reverted   (exit 1)
```
Same `execution reverted` (no reason string) for `implementation()` and `admin()` on all three proxies. The proxies expose no `implementation()`/`admin()` getter — resolution succeeded only via the storage slot, which is the authoritative path.

ERC-8004 Identity Registry read-only calls (both succeeded):

```
cast call 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432 "name() returns (string)" --rpc-url $RPC
→ "AgentIdentity"   (exit 0)
cast call 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432 "owner() returns (address)" --rpc-url $RPC
→ 0x547289319C3e6aedB179C0b8e8aF0B5ACd062603   (exit 0)
```

## 4. Token metadata (supporting checks)

```
USDT 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e → symbol "USD₮", decimals 6
cNGN 0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f → symbol "cNGN", decimals 6
USDC 0xcebA9300f2b948710d2653dD7B07f33A8B32118C → symbol "USDC", decimals 6  (address confirmed on-chain by this call)
WCELO 0x471EcE3750Da237f93B8E339c536989b8978a438 → symbol "CELO"  (control pair only)
```

## 5. Uniswap v3 pools (Factory getPool)

`cast call 0xAfE208a311B21f13EF87E33A90049fC17A7acDEc "getPool(address,address,uint24) returns (address)" <tokenA> <tokenB> <fee>`

| Pair | Fee 500 | Fee 3000 | Fee 10000 |
|---|---|---|---|
| **USDT / cNGN** | `0x0000000000000000000000000000000000000000` (no pool) | `0x0000000000000000000000000000000000000000` (no pool) | `0x0000000000000000000000000000000000000000` (no pool) |
| **USDT / USDC** | `0x2392AE4Ba6Daf181CE7343d237b695CdF525E233` | `0x9AfAc41cbd701a184a74475Aa8BDcda6a1a564a1` | `0x0000000000000000000000000000000000000000` (no pool) |
| WCELO / USDC (control) | — | `0xeCbc2F008c20729b9239317408367377c5473812` | — |

**No Uniswap v3 pool exists for USDT/cNGN at any of the three fee tiers.** The on-chain AMM route for the settlement leg's stablecoin swap does not exist — this is the Textile corridor's job, not Uniswap's, on Celo.

## 6. QuoterV2 quotes (read-only `cast call`)

Quoter: `0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8`, signature `quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns (uint256,uint160,uint32,uint256)`, amount 100 USDT = `100000000` (6 decimals).

### USDT → cNGN (no pool) — reverts, as expected

```
cast call $Q "quoteExactInputSingle(...)" "(0x48065fbB…,0xF6829D73…,100000000,500,0)" --rpc-url $RPC
→ Error: server returned an error response: error code 3: execution reverted   (exit 1, no reason string)
```

### USDT → USDC (pools exist) — reverts with "Unexpected error"

```
fee 500:
→ Error: execution reverted: Unexpected error
  Context:
  - server returned an error response: error code 3: execution reverted: Unexpected error,
    data: "0x08c379a000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000010556e6578706563746564206572726f7200000000000000000000000000000000"
  (exit 1)
fee 3000: identical "Unexpected error" revert (exit 1)
```

Reverse direction and small amount, same result:

```
USDC->USDT 100, fee 500 → Error: execution reverted: Unexpected error (same 0x08c379a0… data, exit 1)
USDT->USDC 1 USDT (1000000), fee 500 → Error: execution reverted: Unexpected error (same data, exit 1)
```

### Root cause — both USDT/USDC pools have ZERO liquidity

```
pool 0x2392AE4B… (fee 500):
  slot0() → 79226044826728735036905894862, tick -1, feeProtocol 0/1, tickSpacing 10, fee 500, unlocked true
  liquidity() → 0
  token0() → 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e (USDT)
  token1() → 0xcebA9300f2b948710d2653dD7B07f33A8B32118C (USDC)
pool 0x9AfAc41c… (fee 3000):
  slot0() → 79253630271672627586400542492, tick 6, unlocked true
  liquidity() → 0
```

The pools exist and are initialized (valid slot0, price ≈ 1.0) but hold **no active liquidity**, so every swap simulation reverts. This is a property of the pools, not of the quoter.

### Control — quoter works on a liquid pool

```
WCELO/USDC fee 3000 pool 0xeCbc2F008c20729b9239317408367377c5473812: liquidity() → 105736862914927
quoteExactInputSingle(WCELO→USDC, 1 WCELO = 1e18, fee 3000) → amountOut 48212, sqrtPriceX96After 17406843485015771370682, initializedTicksCrossed 1, gasEstimate 131888   (exit 0)
```

The control proves the QuoterV2 call encoding and the RPC path are correct; the USDT/USDC reverts are caused by zero pool liquidity.

**Uniswap quote verdict: UNVERIFIED for the settlement leg.** No USDT/cNGN pool exists at any fee tier, and the USDT/USDC pools that do exist have zero liquidity, so no `amountOut` could be quoted for any direction or amount. The settlement leg cannot be priced or executed through Uniswap v3 on Celo mainnet as of this check. (This does not block the build if the settlement leg is Textile — see §7 — but any plan that routes USDT→cNGN or USDT→USDC through Uniswap v3 on Celo is not viable on current liquidity.)

## 7. Textile FX RFQ (read-only HTTP; no wallet, no signature, no API key)

Docs read first: `~/workspace/scoped-celo/resources/textile/textile-docs.md`. Per the docs, `POST /v2/rfq/preview` is indicative, free, unlocked, and `taker` may be omitted on preview. Request schema confirmed against the live spec `GET /v2/openapi.json` (`CreateRfqRequest`: `chainId`, `sellToken`, `buyToken`, exactly one of `sellAmount`/`buyAmount`).

**First attempt — timed out (recorded, not hidden):**

```
curl -m 90 -X POST https://api.textilecredit.com/v2/rfq/preview -d '{"chainId":42220,"sellToken":"0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e","buyToken":"0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f","sellAmount":"100000000"}'
→ (no body) HTTP_STATUS:000, curl exit 28 (timeout after 90 s)
```

**Retry (150 s timeout) — succeeded, HTTP 200:**

```json
{"data":{"status":"preview","sellAmount":"100000000","buyAmount":"146246456887","feeAmount":"19995","takerPays":"100000000","rateRay":"683640527970201559553902","routing":{"preferenceApplied":false,"restrictionApplied":false,"fallbackUsed":false,"targetMakerWallets":[],"preferredQuotesReceived":0,"openMarketQuotesReceived":0},"availableSellAmount":"25026585413"}}
```

- 100 USDT → **146,246.456887 cNGN**, i.e. **1,462.4646 cNGN/USDT**
- vs 2026-12-04 observed 1,449.96 cNGN/USDT: **+12.50 (+0.86%)** — the cNGN is ~0.9% weaker per USDT than on 4 Dec.
- `feeAmount` `19995` (≈ 2.0 bps of the 100 USDT notional; units as returned, not independently labelled in the response)
- `availableSellAmount` `25026585413` (≈ 25,026.59 USDT of published depth on this corridor)
- `rateRay` `683640527970201559553902` as returned. Note: 1/`rateRay`·1e27 ≈ 1,462.77, which differs ~0.02% from the 1,462.4646 implied by `buyAmount`/`sellAmount` — recorded as returned, no reconciliation attempted; the `buyAmount` figure is the operative indicative amount.
- No wallet, signature, or API key was used or needed for this preview. A *firm* quote (`POST /v2/rfq/request`) would require a taker wallet + proof-of-control signature or an API key — **not attempted**, as instructed.

Corroboration — `GET /v2/rfq/levels?chainId=42220` (HTTP 200, `asOf 2026-12-06T21:37:14.927Z`): the USDT→cNGN ladder is live with `minSellAmount 1000000` (1 USDT), `maxSellAmount 25026585413`, and e.g. level `sellAmount 250265854 → buyAmount 366004469122` (ratio ≈ 1,462.47, consistent with the preview). The reverse cNGN→USDT ladder is also live.

## 8. Evidence table (summary)

| Check | Result |
|---|---|
| Celo mainnet chainId | ✅ 42220 |
| Celo mainnet latest block | ✅ 84,691,430 @ 2026-12-06 21:23:08 UTC, base fee 200 gwei |
| Celo mainnet gas price | ✅ 202.5 gwei; fee history flat 200 gwei base, no tips |
| Celo Sepolia chainId | ⚠️ 11142220 — via curl retry; first `cast` attempt timed out (MPP timeout) |
| Celo Sepolia latest block | ⚠️ 43,308,354 @ 2026-12-06 21:25:42 UTC, base fee 50 gwei, gas price 52.5 gwei — same flakiness caveat |
| 12× eth_getCode (mainnet) | ✅ all non-empty, all byte lengths match prior inventory exactly |
| Proxy resolution (3× EIP-1967 slot) | ✅ resolved: Identity → `0x7274e874…399c02` (14,474 B), Reputation → `0x16e0fa7f…31da34` (10,491 B), SelfAgentRegistry → `0xbe81bd95…4c66` (41,516 B) |
| ERC-8004 Identity `name()` / `owner()` | ✅ `"AgentIdentity"` / `0x547289319C3e6aedB179C0b8e8aF0B5ACd062603` |
| `implementation()` / `admin()` on proxies | ❌ revert (no reason) on all three — no such getters; resolution via storage slot only |
| Uniswap USDT/cNGN pool | ❌ **does not exist** at fee 500/3000/10000 |
| Uniswap USDT/USDC pools | ⚠️ exist (500: `0x2392AE4B…`, 3000: `0x9AfAc41c…`) but **liquidity = 0**; all quotes revert `Unexpected error` |
| Uniswap quote amountOut | ❌ **UNVERIFIED** — no quotable route for the settlement leg on Uniswap v3 Celo |
| Quoter sanity (control) | ✅ WCELO→USDC 1 CELO quotes 48,212 (0.048212 USDC) — quoter + RPC path work |
| Textile RFQ preview USDT→cNGN 100 USDT | ✅ **1,462.4646 cNGN/USDT** (HTTP 200 on retry; first attempt timed out at 90 s, curl exit 28) |

## 9. What is BLOCKED or UNVERIFIED

1. **Uniswap v3 settlement-leg quote — UNVERIFIED / NOT VIABLE.** No USDT/cNGN pool exists on Celo mainnet at fee 500, 3000, or 10000, and the existing USDT/USDC pools have zero liquidity (`liquidity() → 0` on both), so `quoteExactInputSingle` reverts with `Unexpected error` (verbatim `0x08c379a0…` data in §6) in every direction and amount tried. Any build step that assumes a Uniswap swap for USDT→cNGN (or USDT→USDC) on Celo mainnet will revert. The Textile RFQ route is the live one for this leg.
2. **Celo Sepolia Forno via `cast` — FLAKY (recovered via curl).** First `cast` calls for chain-id / block-number / block timed out with `MPP HTTP request … operation timed out`; `cast gas-price` in the same batch worked, and raw `curl` with a 120 s timeout succeeded. Do not rely on default-timeout `cast` against Sepolia Forno in build scripts; use longer timeouts or curl.
3. **Textile firm quote — NOT ATTEMPTED (needs a wallet).** Only the indicative preview was fetched. A firm `POST /v2/rfq/request` requires a taker wallet + proof-of-control signature or an API key; per instructions no wallet was created or used. The preview rate (1,462.4646) is indicative, not a locked quote.
4. **Textile preview first attempt timed out** (curl exit 28 at 90 s; retry succeeded in ~1 s). Consistent with the docs' note that a first request for a corridor can involve uncached on-chain reads (budgeted up to ~60 s before the reply clock). Retry logic with a long timeout is warranted in any integration.

## 10. Commands run (full list)

All against `https://forno.celo.org` (mainnet) or `https://forno.celo-sepolia.celo-testnet.org` (Sepolia), with `export PATH="$HOME/.foundry/bin:$PATH"`:

1. `cast --version` → 1.10.1
2. `cast chain-id`, `cast block-number`, `cast block`, `cast gas-price`, `cast fees` (→ unrecognized subcommand), `cast fee` — mainnet
3. `curl eth_feeHistory ["0x5","latest",[]]` — mainnet and Sepolia
4. `cast chain-id`, `cast block-number`, `cast block`, `cast gas-price` — Sepolia (3 timeouts, gas-price OK); `curl eth_chainId`, `eth_blockNumber`, `eth_getBlockByNumber` — Sepolia (all OK)
5. `cast code` × 12 — mainnet
6. `cast storage <proxy> 0x360894a1…` × 3; `cast call implementation()` × 3; `cast call admin()` × 3; `cast call name()`; `cast call owner()` — mainnet
7. `cast code` × 3 (implementation addresses)
8. `cast call symbol()` / `decimals()` — USDT, cNGN, USDC, WCELO
9. `cast call getPool` × 3 fee tiers (USDT/cNGN), × 3 (USDT/USDC), × 1 (WCELO/USDC 3000)
10. `cast call quoteExactInputSingle` — USDT→cNGN 500; USDT→USDC 500, 3000; USDC→USDT 500; USDT→USDC 1 USDT 500; WCELO→USDC 3000 (control)
11. `cast call slot0()`, `liquidity()`, `token0()`, `token1()` — both USDT/USDC pools; `liquidity()` — control pool
12. `cast calldata exactInputSingle(...)` + `cast call … --from 0x1111…` + raw `curl eth_call` — router simulation (see `simulation.md`)
13. `curl GET https://api.textilecredit.com/v2/openapi.json`; `curl POST /v2/rfq/preview` × 2 (timeout, then 200); `curl GET /v2/rfq/levels?chainId=42220`
