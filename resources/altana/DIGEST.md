# Altana — digest

Fetched 2026-12-06 23:46–23:48 WAT. All facts cite their source.

## Sources

- https://docs.altana.network/ (landing)
- https://docs.altana.network/sdk, https://docs.altana.network/sdk/setup,
  https://docs.altana.network/concepts/networks
- https://altana.network/
- https://explorer.altana.network/
- https://github.com/altananetwork
- Local SDK: `@altananetwork/sdk` 1.2.0 in workspace `node_modules`
  (verified in Workstream A; see `wallets/ALTANA.md`)
- Earlier pull: `resources/altana/altana-docs.md` (docs.celo.org mirror, 22:09 WAT)

## What Altana is

Self-custodial stack for agentic finance: an AI agent executes across open
protocols under user-defined rules. "Give an agent provable, revocable
authority to act onchain, scoped by spend caps, allowed contracts, and expiry
you set, never your keys. Every permission lives in an open onchain Keystore
that any app or agent can verify, not a vendor backend."
— https://docs.altana.network/

Live on mainnet: BNB Chain, Ethereum, Celo. Same wallet address on every
chain. "Start with 3,000 XP." — https://altana.network/

## SDK

- Install: `npm install @altananetwork/sdk viem` — no API key, no hosted backend.
  — https://docs.altana.network/sdk
- `createClient({ chains })`; chains: `BNB` (56), `ETHEREUM` (1), `CELO` (42220),
  `BNB_TESTNET` (97), `CELO_SEPOLIA` (11142220), `BASE_SEPOLIA` (84532).
  — https://docs.altana.network/sdk/setup
- `createWallet({ signer })` — counterfactual smart-account wallet; admin key is
  registered in the KeyStore on the first `execute`. `grantSession` — scoped
  permissions: spend caps, allowed contracts, expiry. `execute` — send calls
  from admin or session key. `revokeSession` — revoke on every chain that holds
  it; "The account stops accepting the key as soon as its revoke confirms."
  — https://docs.altana.network/sdk
- New wallet on BNB/Celo is registered as an agent (ERC-8004) after its first
  action, in a transaction of its own; `agentIdentity: false` turns it off.
  Every transaction carries a short public attribution tag; `appCode: "my_app"`
  sets yours. — https://docs.altana.network/sdk/setup
- Celo: standalone KeyStore on-chain (not cached). "Altana on Celo is optimized
  for stablecoins. The relay on Celo takes its own fee in CELO or in a
  stablecoin the wallet holds: USDC, USD₮, USA₮ or EURm, priced live from
  Celo's FeeCurrencyDirectory." — https://docs.altana.network/concepts/networks
- KeyStore contracts, Celo (42220): KeyStore
  `0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c`, KeyStoreController
  `0x47bA5fc2A5b0CcB24BA3fAC9D4B59400eE9fd1D6`; public RPC
  `https://celo-rpc.publicnode.com`; relay `https://relay.altana.network`;
  fee tokens USDC `0xcebA9300f2b948710d2653dD7B07f33A8B32118C`, USD₮
  `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`, USA₮
  `0xD2ab3C9A02DBBAB236BfEC45D1d755DF4267F771`, EURm
  `0xD8763CBa276a3738E6DE85b4b3bF5FDed6D6cA73`. ERC-8004 AgentIdentity registry
  `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`.
  — https://docs.altana.network/concepts/networks
- KeyStore address verified on-chain in Workstream A: `cast code` on the Anvil
  fork returned code (8,756 bytes), 2026-12-06 23:44 WAT.
- SDK's `CELO` config is hardcoded to the real relay + public RPC; there is no
  localhost/Anvil-fork mode (found by reading `node_modules/@altananetwork/sdk/dist/config.js`).
  Consequence recorded in `wallets/ALTANA.md`: the fork experiment proved
  counterfactual registration only; KeyStore write + session grant need funded
  mainnet execution.

## MCP server

```json
{ "mcpServers": { "altana": { "command": "bunx", "args": ["@altananetwork/mcp"] } } }
```

— https://altana.network/ ("Or add the MCP server to your AI host")

## Explorer

https://explorer.altana.network/ — "Public observer for the Altana cross-chain
key registry. Every key, every chain, every state change." Live counts at fetch
time: 5,132 total registered keys (2,496 live, 215 revoked, 2,421 expired);
per chain BNB 4,879, Ethereum 11, **Celo 242**; +960 in the last 7 days.
Live activity shows Celo key registrations costing ~10.2–10.9 CELO each
(registration fee paid in CELO).

## GitHub

https://github.com/altananetwork — org description: "Non-custodial agentic
wallet with onchain session key delegation. TypeScript SDK, MCP server, and
x402 payments for AI agents on BNB Chain, Ethereum, and Base." Repos listed
include the SDK, MCP server, release artifacts for Altana Desktop, ERC-8004
agent open data, a fork of `celo-org/attribution-tags`, and the Altana teams
registry. (Fetched page lists repo names only in truncated form; individual
repo contents NOT verified — UNVERIFIED beyond the org description.)

## Architecture

"The Keystore [is] a public registry, onchain and owned by no one, of which
keys are authorized to act on each wallet and until when. Any app can check
whether an agent is still authorized without integrating anything. The rules
themselves are enforced by the wallet on every action."
— https://altana.network/

## Loops relevance

Altana track: 1st $750 + 25,000 XP, 2nd $250 + 10,000 XP; product reviews
5,000 XP each, up to 10, one per team. XP is credited by Altana directly to
the Altana wallet (KeyStore address), shows on xp.altana.network with no claim
step. — `resources/loops/page.md` (FAQ).
