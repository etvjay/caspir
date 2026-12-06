# Celopedia, bridges, ERC-8004, 8004scan — digest

Fetched 2026-12-06 23:46–23:48 WAT. All facts cite their source.

## Celopedia — https://celopedia.celo.org/

"The comprehensive skill for building on Celo. Ecosystem intelligence, DeFi
protocols, MiniPay templates, AI agent infrastructure, grants, and 150+
verified contract addresses." Install: `npx skills add celo-org/celopedia-skills`.
Contents: 150+ verified contracts (core protocol, Mento stablecoins, Uniswap
V3/V4, Aave V3, Morpho Blue, L1 bridge contracts — all from docs.celo.org);
6,300+ products via The Grid; 15+ Mento stablecoins; 20+ grant programs
(Prezenti, Celo Builder Fund, GoodBuilders); 14M+ MiniPay wallets; 10+ DeFi
protocols (Aave V3, Uniswap V3/V4, Morpho, Velodrome, Mento, Curve, Feather,
Ubeswap, stCELO) with live TVL via DefiLlama. Topic clusters: DeFi,
Stablecoins, Payments, MiniPay, Mini Apps, ODIS, AI Agents, RWA, Identity,
Bridges, Oracles, Liquid Staking, Governance, Carbon Credits. Data sources:
"Curated from official documentation, protocol teams, and live APIs."

## Bridges — https://docs.celo.org/tooling/bridges/bridges

Bridge providers listed for Celo (updated 2026-10-08):

| Provider | Notes | Celo chains |
|---|---|---|
| Superbridge (superbridge.app) | Cross-chain interoperability, tokens + data | Mainnet, Sepolia |
| Layerswap (layerswap.io) | 60+ chains, 15+ CEXes | Mainnet |
| Squid Router (app.squidrouter.com) | Axelar-based liquidity routing | Mainnet |
| Jumper Exchange (jumper.xyz) | Cross-chain DEX | Mainnet |
| Hyperlane Nexus (nexus.hyperlane.xyz) | Cross-chain messaging + transfers | Mainnet, Sepolia |
| Portal / Wormhole (portalbridge.com) | Messaging + token bridge | Mainnet |
| Transporter / Chainlink CCIP (transporter.io) | CCIP token transfer | Mainnet |
| SmolRefuel (smolrefuel.com) | Gasless small gas top-ups | Mainnet |

No bridge is needed for this build (all settlement is native on Celo
mainnet); recorded for completeness.

## ERC-8004 — https://docs.celo.org/build-on-celo/build-with-ai/8004

"ERC-8004 is an Ethereum standard that establishes trust infrastructure for
autonomous AI agents. It enables agents to discover, identify, and evaluate
other agents across organizational boundaries without pre-existing trust
relationships." Three registries: Identity (ERC-721 NFT per agent, `agentURI`
→ registration file, `register()` sets the agent wallet to the sender,
transferring the NFT clears it, `setAgentWallet()` changes it with a signature
from the new wallet); Reputation (`giveFeedback`, `revokeFeedback`,
`readAllFeedback`, `getSummary`; owner/operators blocked from rating their own
agent — `Self-feedback not allowed`; raw summaries can be padded, choose
addresses yourself); Validation (reputation / crypto-economic /
zkML / TEE attestation hooks).

Contract deployments:

| Contract | Celo Mainnet | Celo Sepolia |
|---|---|---|
| Identity Registry | `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` | `0x8004A818BFB912233c491871b3d84c89A494BD9e` |
| Reputation Registry | `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63` | `0x8004B663056A597Dffe9eCcC1965A193B7388713` |

Both mainnet addresses verified to return code in Phase 0
(`resources/onchain/VERIFICATION.md`, 130 bytes each, proxy caveat).
Registration file: JSON hosted anywhere (HTTPS, IPFS, `data:` URI); publish
without `registrations` first, register, then update with the returned agent
ID (read the ID from the `Registered` event — the `register()` return value
is `_lastId` at simulation time and can be wrong if someone else registers
first). Gas can be paid in a stablecoin (fee abstraction). Self Agent ID is
"a deployment of all three ERC-8004 registries on Celo that adds a
zero-knowledge proof-of-human to each agent identity".
Resources: EIP-8004 spec, 8004.org, contracts repo
github.com/erc-8004/erc-8004-contracts.

## 8004scan — https://8004scan.io/

"Explore 8004 agents. Identity, reputation and validation for trustless
agents across 29 chains." Discovery: top-ranked agents, curated picks, agents
gaining momentum, leaderboard. Celo agents visible at fetch time include
MARKOV (#6386, GameArena), Loopuman (#17), Pay For API Agent (#9197, x402
gateway on Celo mainnet), RemitRoute (#9308, MiniPay savings/FX agent),
UniAgent (#9764, Uniswap V3 keeper on Celo paying per-request over x402).
Use: verify our agent's ERC-8004 registration is discoverable after Phase 2.
