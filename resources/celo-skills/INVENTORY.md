# Celo documentation resources — Inventory

All resources fetched and saved 2026-12-06 22:09 WAT (fetch session; the x402 landing page text was crawled 2026-12-05 08:44 UTC, all other pages crawled 2026-12-06 21:09 UTC). No signing, no spending, no secrets used. All pages fetched live and verified; nothing is marked UNVERIFIED.

## Files

| File | Source URL | Fetched (WAT) | Contents (one line) |
| --- | --- | --- | --- |
| `celo-skills/repo/` (cloned repo, shallow depth 1) | https://github.com/celo-org/agent-skills | 2026-12-06 22:09 | Full clone of celo-org/agent-skills: 16 skills incl. 8004, x402, celo-defi; NO altana or textile skill (see NOTES.md) |
| `celo-skills/NOTES.md` | https://github.com/celo-org/agent-skills (repo listing + README) | 2026-12-06 22:09 | Skill inventory, altana/textile absence correction, contract-addresses reference summary |
| `celo-skills/repo/skills/celo-defi/references/contract-addresses.md` | https://github.com/celo-org/agent-skills (in-repo file) | 2026-12-06 22:09 | Uniswap v3/v4, Ubeswap, Aave v3 and common-token addresses on Celo mainnet |
| `loops/page.md` | https://www.loops.house/agents-open-for-business | 2026-12-06 22:09 | Full Loops House page: 4 tracks, $5,000 prizes, rules, judging, timeline (submissions close Mon 7 Dec 09:00 GMT), FAQ, token addresses |
| `loops/attribution-tags/` (cloned repo, shallow depth 1) | https://github.com/celo-org/attribution-tags | 2026-12-06 22:09 | Full clone: README, BUILDERS.md, INDEXERS.md, sdk/ (`@celo/attribution-tags`) |
| `loops/attribution-tags.md` | https://github.com/celo-org/attribution-tags (repo README + BUILDERS.md) | 2026-12-06 22:09 | One-line summary: short ERC-8021 code appended to the calldata of every tx you send, from the tx-building code, never the contract |
| `altana/altana-docs.md` | https://docs.celo.org/build/agents/altana | 2026-12-06 22:09 | Altana smart agentic wallets: session-key spend caps / allowlists / expiry, KeyStore registration + one-tx revoke, x402 pay/sell, relay fees in stablecoin, KeyStore fee in CELO |
| `erc8004/erc8004-docs.md` | https://docs.celo.org/build/agents/8004 | 2026-12-06 22:09 | ERC-8004 identity/reputation/validation registries; mainnet + Sepolia contract addresses |
| `erc8004/self-agent-id-docs.md` | https://docs.celo.org/build/agents/self-agent-id | 2026-12-06 22:09 | Self Agent ID: soulbound proof-of-human NFT, registry addresses mainnet + Sepolia, registration modes, verifier, Celo Agent Visa tiers |
| `textile/textile-docs.md` | https://fx-docs.textilecredit.com and https://docs.textilecredit.com/api/v2/ | 2026-12-06 22:09 | Textile FX overview + live Celo corridors and RFQ API v2 (preview/levels/request/submit/status/cancel, 60 s TTL, all-or-nothing, keyless via wallet signature); app at app.textilecredit.com |
| `x402/x402-docs.md` | https://x402.celo.org and https://x402.celo.org/skill.md | 2026-12-06 22:09 | Celo x402 facilitator landing page (assets, pricing, free credits) + full skill.md (seller/buyer flows, asset table, Permit2/cNGN rules, spend controls, common mistakes) |

## Fetch status

- All 7 sources fetched successfully. **No UNVERIFIED pages.**

## Address / claim checks vs the brief

- **ERC-8004 Identity `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` — CONFIRMED** (Celo mainnet Identity Registry, erc8004-docs.md). Reputation Registry mainnet `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63`; Sepolia Identity `0x8004A818BFB912233c491871b3d84c89A494BD9e`.
- **SelfAgentRegistry `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` — CONFIRMED** (Celo mainnet, self-agent-id-docs.md; checked with `eth_getCode` 2026-08-21 per the page, name "Self Agent ID", symbol "SAID"). Sepolia `0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379`.
- **Uniswap v3 Factory `0xAfE208a311B21f13EF87E33A90049fC17A7acDEc` — CONFIRMED** (celo-defi contract-addresses.md, sourced to Uniswap docs Celo deployments).
- **Corrections to the brief's expectations:**
  1. `celo-org/agent-skills` contains **no altana skill and no textile skill**. It has 16 skills: 8004, x402, celo-defi, celo-stablecoins, celo-rpc, celo-composer, bridging, contract-verification, evm-foundry, evm-hardhat, evm-wallet-integration, fee-abstraction, minipay-integration, thirdweb, viem, wagmi. Altana and Textile must be used from their own docs (saved here).
  2. The Loops page says the x402 facilitator settles **10** stablecoins (3 dollar + 7 local incl. wPEN, wCLP), and the skill.md asset table lists **11** rows (adds Sepolia USDC); both agree on the 10 mainnet assets.
  3. Loops FAQ says new mainnet accounts get "up to 100 free settlement credits"; the x402 landing page says "up to 100 on mainnet" and "1000 on testnet" — consistent.
  4. The Loops page lists the Textile LimitOrderReactor on Celo mainnet as `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`.
  5. Loops "independent user" rule: a wallet outside your team and not funded by you or your main funder; agent wallets with their own ERC-8004 identity from a different team count when they pay you; pools, routers, makers and exchange wallets do not.
