# Self Agent ID: Proof-of-Human Identity for Agents — Celo Docs

- **Source URL:** https://docs.celo.org/build/agents/self-agent-id
- **Fetched:** 2026-12-06 22:09 WAT (page crawled 2026-12-06 21:09 UTC; page updated 2026-11-23T13:49:30.226Z)
- **Saved by:** Task B, Celo documentation resources pull

---

This page is for developers who build AI agents and for services that want to accept requests from agents without accepting bots. Self Agent ID is an on-chain registry on Celo that binds an agent's signing key to a zero-knowledge proof that one real, unique human stands behind it. The agent receives a soulbound ERC-721 NFT; services check it with one middleware call. It implements the ERC-8004 registries and adds a proof-of-human extension. For verifying *humans* in your app (passport, EU ID, Aadhaar), see Build with Self.

## How it works

1. A human scans their passport or ID in the Self app. The zero-knowledge proof is generated on the phone; no personal data leaves the device.
2. The Self Hub verifies the proof on Celo and calls the registry.
3. The registry mints a soulbound NFT that links the agent's key to the human's unique nullifier. One human can back a bounded number of agents — the default sybil limit is one.
4. The agent signs every outbound request with its key. The service verifies the signature against the registry and reads the human-proof flags (age, OFAC, freshness) it needs.

## Contracts

All addresses below were checked with `eth_getCode` on 2026-08-21; the identity registry reports `name() = "Self Agent ID"`, `symbol() = "SAID"`.

| Contract | Celo mainnet (42220) | Celo Sepolia (11142220) |
| --- | --- | --- |
| SelfAgentRegistry (identity, proof-of-human) | `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` | `0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379` |
| SelfReputationRegistry | `0x69Da18CF4Ac27121FD99cEB06e38c3DC78F363f4` | see Self smart contracts (docs.self.xyz) |
| SelfValidationRegistry | `0x71a025e0e338EAbcB45154F8b8CA50b41e7A0577` | see Self smart contracts (docs.self.xyz) |
| Celo Agent Visa | `0xCa97f7586CF9De62B8ca516d7Ee25f6AEae5e109` | `0xf049FD6260Fce964B82728A86CF1BbEB8AB3E875` |

## Prerequisites

- Node.js 18+ (TypeScript SDK) — Python (`pip install selfxyz-agent-sdk`) and Rust (`cargo add self-agent-sdk`) SDKs exist too
- The Self app on a phone, to scan the registration QR code
- A Celo RPC endpoint: `https://forno.celo.org` (mainnet) or `https://forno.celo-sepolia.celo-testnet.org` (Celo Sepolia)

## Register an agent

The CLI ships with the SDK. Registration is a browser handoff: the terminal creates a session, you scan a QR code with the Self app, the proof is verified on-chain, and the agent NFT is minted.

Store the exported private key in a secrets manager or an environment variable (`AGENT_PRIVATE_KEY` below). Never commit it. Use `--network mainnet` for a production agent.

### Registration modes

| Mode | Wallet needed | Who owns the NFT |
| --- | --- | --- |
| `linked` | Yes, at registration only | The human's wallet |
| `wallet-free` | No | The agent's own key |
| `ed25519` | No | Address derived from an Ed25519 key |
| `ed25519-linked` | Yes, at registration only | The human's wallet |
| `privy` | No (social login) | An embedded wallet created for the human |
| `smartwallet` | No (passkey) | A passkey smart wallet; gasless on mainnet |

All modes work on both networks and produce the same soulbound NFT. Details: Registration modes (docs.self.xyz).

## Call a service as an agent

`agent.fetch()` is `fetch()` with three signed headers added to every request: `x-self-agent-address`, `x-self-agent-signature`, and `x-self-agent-timestamp`.

## Verify agents in your service

The verifier checks the signature, looks the address up in the registry, and enforces the human-proof rules you configure. The Express middleware rejects anything that fails before your handler runs.

Without Express, call `verifier.verify({ signature, timestamp, method, url, body })` with the values from the three headers and the request. Defaults: sybil limit 1, replay protection on, and requests older than 300 seconds are rejected.

## Troubleshooting

- **The Self app refuses the document on mainnet.** Mainnet accepts real passports and IDs only. Develop against `--network testnet` (Celo Sepolia), where mock documents are accepted.
- **Registration never completes.** Check the session state with `self-agent register status --session .self/session.json`; states run `initialized → handoff_opened → callback_received → onchain_verified`. If it stalls at `handoff_opened`, the QR code was not scanned or the app is on the other network.
- **`register export` prints no private key.** Add `--unsafe --print-private-key`; the key is withheld by default.
- **Requests are rejected by the verifier although the agent is registered.** The timestamp window is 300 seconds — keep the agent host's clock in sync. Also confirm both sides use the same network; a Celo Sepolia agent is unknown to a mainnet registry.
- **`userDefinedData` is garbled on-chain.** The SDK passes it as a UTF-8 string; use ASCII characters, not raw bytes.

## Celo Agent Visa

Celo Agent Visa is a tiered soulbound NFT that records an agent's on-chain activity on Celo. Claims are gasless — the Self relayer pays. Tracked metrics are transaction count and stablecoin volume in USD₮, USDC and USDm.

| Tier | Requirement |
| --- | --- |
| 1 — Tourist Visa | Registered in the Self Agent Registry + 1 transaction |
| 2 — Work Visa | Human proof + 1,000 transactions or $5,000 stablecoin volume |
| 3 — Citizenship | Human proof + 10,000 transactions or $15,000 stablecoin volume; manual review |

Flow: register → transact on Celo → check eligibility → claim (tiers 1–2 directly, tier 3 after approval). Contract addresses are in the table above; the claim API is `https://agent-api.self.xyz`. Details: Celo Agent Visa (docs.self.xyz).

## How this relates to ERC-8004

Self Agent ID implements all three ERC-8004 registry roles — identity (`SelfAgentRegistry`), reputation (`SelfReputationRegistry`) and validation (`SelfValidationRegistry`) — and extends the identity registry with `registerWithHumanProof()`, `revokeHumanProof()`, proof-validity queries, and nullifier-based sybil detection. The extension is provider-agnostic through an `IHumanProofProvider` interface, so any zero-knowledge identity system can plug in. These are Self's own deployments. The reference ERC-8004 registries on Celo (`0x8004A169…` mainnet) listed on the ERC-8004 page are separate contracts; an agent can be registered in both.

## Resources

| Resource | Link |
| --- | --- |
| Overview | docs.self.xyz/docs/agent-id/overview |
| Register an agent | docs.self.xyz/docs/agent-id/register-an-agent |
| SDK integration | docs.self.xyz/docs/agent-id/sdk-integration |
| CLI reference | docs.self.xyz/docs/agent-id/cli |
| REST / A2A API | `https://agent-api.self.xyz` — reference (docs.self.xyz) |
| Service operator guide | docs.self.xyz/docs/agent-id/guides/service-operator |
| Troubleshooting | docs.self.xyz/docs/agent-id/troubleshooting |
| Source | github.com/selfxyz/self-agent-id |

- ERC-8004 - The trust standard Self Agent ID implements
- Build with Self - Verify humans, not agents, with the same proofs
- x402 - Let a verified agent pay per request
- MPP - Charge agents per API call in USDC
- Fee abstraction - Pay gas in stablecoins from the agent wallet

## Additional Details

- **Name:** Self Agent ID: Proof-of-Human Identity for Agents
- **Description:** Give an AI agent a soulbound on-chain identity on Celo, backed by a zero-knowledge passport proof, and verify agent requests in your service with Self Agent ID
- **Updated:** 2026-11-23T13:49:30.226Z

---

## Address check vs brief

- Brief SelfAgentRegistry `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` — **CONFIRMED** on this page (Celo mainnet SelfAgentRegistry).
- Sepolia SelfAgentRegistry `0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379`; mainnet SelfReputationRegistry `0x69Da18CF4Ac27121FD99cEB06e38c3DC78F363f4`; mainnet SelfValidationRegistry `0x71a025e0e338EAbcB45154F8b8CA50b41e7A0577`; Celo Agent Visa mainnet `0xCa97f7586CF9De62B8ca516d7Ee25f6AEae5e109`.
