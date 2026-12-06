# celo-org/agent-skills — local clone notes

- **Source repo:** https://github.com/celo-org/agent-skills
- **Cloned:** 2026-12-06 22:09 WAT (shallow, depth 1) into `repo/` in this folder
- **Saved by:** Task B, Celo documentation resources pull

## Skills contained (16, verified from `repo/skills/` and `repo/README.md`)

| Skill | What it covers |
| --- | --- |
| `8004` | ERC-8004 Agent Trust Protocol — agent identity, reputation, validation on Celo |
| `x402` | x402 HTTP-native payment protocol for AI agents (pay-per-use APIs, stablecoin micropayments) |
| `celo-defi` | DeFi protocol integration on Celo — Uniswap, Aave, Ubeswap |
| `celo-stablecoins` | Mento stablecoins (cUSD, cEUR, cREAL) and bridged stables (USDC, USDT) |
| `celo-rpc` | Interacting with Celo via RPC |
| `celo-composer` | Scaffold Celo dApps (React, Next.js, wallet providers) |
| `bridging` | Bridge assets to/from Celo (native bridge, Wormhole, LayerZero, others) |
| `contract-verification` | Verify contracts on Celo (Celoscan, Blockscout, Sourcify, Remix) |
| `evm-foundry` | Foundry dev for EVM chains incl. Celo |
| `evm-hardhat` | Hardhat dev for EVM chains incl. Celo |
| `evm-wallet-integration` | Wallet integration (Reown AppKit, Dynamic, wagmi) |
| `fee-abstraction` | Pay gas in ERC-20 tokens on Celo (USDC, USDT, cUSD) |
| `minipay-integration` | Mini Apps for MiniPay |
| `thirdweb` | Full-stack Web3 dev with thirdweb SDK |
| `viem` | TypeScript library for Celo (fee currencies, CIP-64) |
| `wagmi` | React hooks for Celo dApps |

## CORRECTION vs the brief

The brief expected this repo to contain skills for **erc-8004, altana, textile, uniswap/celo-defi, x402**. Verified live:

- **erc-8004: PRESENT** as `skills/8004`.
- **x402: PRESENT** as `skills/x402`.
- **uniswap / celo-defi: PRESENT** as `skills/celo-defi` (Uniswap v3/v4, Aave, Ubeswap).
- **altana: NOT PRESENT.** No `altana` skill exists in this repo. Altana docs live at docs.altana.network; the Celo docs page is saved at `../altana/altana-docs.md`.
- **textile: NOT PRESENT.** No `textile` skill exists in this repo. Textile FX docs are at fx-docs.textilecredit.com; saved at `../textile/textile-docs.md`.

The repo README also states Celopedia (celo-org/celopedia-skills) is the canonical source for verified contract addresses and that where these skills and Celopedia disagree, Celopedia is correct.

## Contract-addresses reference file

- **File:** `repo/skills/celo-defi/references/contract-addresses.md`
- **Contents:** Uniswap V3 mainnet (Factory, SwapRouter02, QuoterV2, NonfungiblePositionManager, UniversalRouter, Permit2, TickLens, Multicall2, v3Staker), Uniswap V4 mainnet, Ubeswap mainnet, Aave V3 mainnet + supported assets, common tokens.
- **Uniswap v3 Factory (mainnet, chain 42220):** `0xAfE208a311B21f13EF87E33A90049fC17A7acDEc` — **matches the brief exactly**.
- Also: Permit2 `0x000000000022D473030F116dDEE9F6B43aC78BA3`; USDC `0xcebA9300f2b948710d2653dD7B07f33A8B32118C`; USDT `0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e`.
- Note in the file: Alfajores testnet is sunset and its addresses were removed; Celo Sepolia (11142220) is the only testnet. For current addresses the file points to Celopedia `contracts.md`.

## Install (from repo README)

```bash
npx openskills install celo-org/agent-skills -g
# or one skill:
npx openskills install celo-org/agent-skills --skill evm-hardhat -g
```

License: Apache-2.0.
