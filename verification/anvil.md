# Anvil verification — Celo mainnet fork

Date: 2026-12-06 ~22:24–22:28 WAT. Local simulation only; no real keys, no
mainnet broadcast, no spending, no deploy. Anvil 1.10.1
(`~/.foundry/bin/anvil`), `cast` 1.10.1.

## Fork

| Item | Value |
|---|---|
| Command | `anvil --fork-url https://forno.celo.org --chain-id 42220 --host 127.0.0.1 --port 8545` |
| Anvil PID | **9553** (wrapper shell PID 9552) |
| Port | 8545 on 127.0.0.1 |
| Log path | `~/workspace/scoped-celo/anvil/anvil.log` |
| Fork block | **84691446** (`0x07d94eeb7c6d80ea5811e9c6be7bfb3ca0fbfb1c53a3f1a1778bbe604cfeaa35`) |
| Chain ID | 42220 |
| Stop command | `kill 9553` |

Startup warning in the log (harmless for read-only simulation, no workaround
needed): `Warning: CIP-64 uses native fee accounting; feeCurrency is preserved
but token fees are not charged`.

## Check 1 — chainId / block

```bash
export PATH="$HOME/.foundry/bin:$PATH"
cast chain-id --rpc-url http://127.0.0.1:8545
# 42220

cast block-number --rpc-url http://127.0.0.1:8545
# 84691446
```

Fork point confirmed: the fork reports exactly the block Anvil pinned at
startup. Live Forno at check time was block `0x50c4a17` = 84691591, i.e. 145
blocks ahead — expected, the fork is pinned and does not follow the tip.

## Check 2 — contract code present on the fork

```bash
cast code 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432 --rpc-url http://127.0.0.1:8545
# 0x60806040527f360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc545f9081906001600160a01b0316368280378136915af43d5f803e156048573d5ff35b3d5ffdfea2646970667358221220d25633e50c873a78e74176feb55eabe7e699db80eeb0380952dba33544b2c7f664736f6c63430008180033
# (130 bytes, EIP-1967 proxy — NON-EMPTY, ERC-8004 Identity present)

cast code 0xAfE208a311B21f13EF87E33A90049fC17A7acDEc --rpc-url http://127.0.0.1:8545
# 0x608060405234801561001057600080fd5b506004361061007d57... (24,535 bytes hex — NON-EMPTY, Uniswap v3 Factory present)

cast code 0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8 --rpc-url http://127.0.0.1:8545
# (8,273 bytes — NON-EMPTY, QuoterV2 present; size matches resources/onchain/VERIFICATION.md)
```

All three code checks PASS.

## Address correction found during probing (recorded, not silently fixed)

The commonly quoted Celo USDC address `0xcebA9300f2b948710d2653dD7B0eEaE06A8cEE16`
returns **empty code (`0x`)** on the fork — it is not a contract on Celo
mainnet. The correct Celo native USDC, per
`resources/celo-skills/repo/skills/celo-stablecoins/references/token-addresses.md`
(and `resources/celo-skills/repo/skills/celo-defi/references/contract-addresses.md`),
is:

- USDC: `0xcebA9300f2b948710d2653dD7B07f33A8B32118C` (6 decimals, code present, 3,599 hex chars)

All quotes below use the corrected address. USDT
`0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` and cNGN
`0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` both have code on the fork.

## Check 3 — pool existence (factory `getPool`, read-only)

```bash
F=0xAfE208a311B21f13EF87E33A90049fC17A7acDEc
cast call $F "getPool(address,address,uint24) returns (address)" <tokenA> <tokenB> <fee> --rpc-url http://127.0.0.1:8545
```

| Pair | Fee 500 | Fee 3000 | Fee 10000 |
|---|---|---|---|
| USDT / USDC | `0x2392AE4Ba6Daf181CE7343d237b695CdF525E233` | `0x9AfAc41cbd701a184a74475Aa8BDcda6a1a564a1` | `0x0000…0000` (no pool) |
| USDT / cNGN | `0x0000…0000` (no pool) | `0x0000…0000` (no pool) | `0x0000…0000` (no pool) |

## Check 4 — eth_call: QuoterV2 `quoteExactInputSingle` (read-only)

QuoterV2: `0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8`.
Signature used:
`quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns (uint256,uint160,uint32,uint256)`.

### Target pair USDT -> USDC, 1 USDT in (`amountIn = 1000000`, 6 decimals)

```bash
cast call 0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8 \
  "quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns (uint256,uint160,uint32,uint256)" \
  "(0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e,0xcebA9300f2b948710d2653dD7B07f33A8B32118C,1000000,500,0)" \
  --rpc-url http://127.0.0.1:8545
# Error: execution reverted: Unexpected error
# data: 0x08c379a0... ("Unexpected error", Error(string))

# Same call, fee 3000:
# Error: execution reverted: Unexpected error  (identical)
```

**No fee tier worked for USDT -> USDC. This is NOT an Anvil fork failure.**
Root cause, verified on-chain:

```bash
cast call 0x2392AE4Ba6Daf181CE7343d237b695CdF525E233 "liquidity() returns (uint128)" --rpc-url http://127.0.0.1:8545
# 0
cast call 0x9AfAc41cbd701a184a74475Aa8BDcda6a1a564a1 "liquidity() returns (uint128)" --rpc-url http://127.0.0.1:8545
# 0
```

Both USDT/USDC pools have **zero liquidity** at the fork block — and the same
`liquidity() = 0` was read directly from live Forno for both pools, and the
identical `quoteExactInputSingle` call against live Forno
(`https://forno.celo.org`) reverts with the exact same `Unexpected error`.
The quoter reverts because the pool cannot price a swap with no liquidity;
the fork faithfully reproduces live mainnet state. USDT -> cNGN has no pool
at any of the three fee tiers, so no quote is possible there either.

### Control: CELO -> USDC works on the fork (proves the quoter mechanism is fine)

Pool CELO/USDC fee 3000: `0xeCbc2F008c20729b9239317408367377c5473812`,
`liquidity() = 105736862914927` (non-zero).

```bash
cast call 0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8 \
  "quoteExactInputSingle((address,address,uint256,uint24,uint160)) returns (uint256,uint160,uint32,uint256)" \
  "(0x471EcE3750Da237f93B8E339c536989b8978a438,0xcebA9300f2b948710d2653dD7B07f33A8B32118C,100000000000000000,3000,0)" \
  --rpc-url http://127.0.0.1:8545
# 4829
# 17435159350812773107100
# 1
# 131914
```

Result: **0.1 CELO in -> 4829 raw USDC out** (4829 = 0.004829 USDC at 6
decimals), sqrtPriceAfterX96 `17435159350812773107100`,
initializedTicksCrossed `1`, gasEstimate `131914`. Fee tier 3000. The
QuoterV2 eth_call path works correctly on the Anvil fork.

## Verdict

- **Anvil fork of Celo mainnet: WORKS. No workaround needed, no fallback used.**
- The Celo Sepolia fallback was NOT needed and NOT used.
- **Build finding (not a fork failure): the settlement pair USDT -> USDC has
  no usable Uniswap v3 liquidity on Celo mainnet at fork block 84691446**
  (both pools exist but hold zero liquidity; USDT -> cNGN has no pool at all).
  The settlement leg cannot be rehearsed as a USDT -> USDC (or USDT -> cNGN)
  quote/swap on this fork — the build needs a different pair (e.g. CELO ->
  USDC, verified working above), a different fee tier/pool, or a different
  settlement route. Do not invent a pool.

## State at handoff

Anvil is **LEFT RUNNING** on port **8545** (PID **9553**), as the build needs
it. Stop with `kill 9553`. Details in `~/workspace/scoped-celo/anvil/README.md`.
