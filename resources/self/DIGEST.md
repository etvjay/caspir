# Self Agent ID — digest

Fetched 2026-12-06 23:46–23:48 WAT. All facts cite their source.

## Sources

- https://docs.self.xyz/docs/agent-id/overview/
- https://docs.self.xyz/docs/agent-id/quickstart/
- https://docs.self.xyz/docs/agent-id/rest-api/
- https://docs.self.xyz/docs/agent-id/troubleshooting/
- https://docs.self.xyz/docs/self-enterprise/reference/supported-countries
- https://www.postman.com/self-labs/self-agent-id/overview
- https://github.com/selfxyz/self-agent-id (via Parallel search result)
- Earlier pull: `resources/erc8004/self-agent-id-docs.md` (22:09 WAT)
- UNFETCHED (HTTP 404, do not retry unchanged):
  `https://docs.self.xyz/docs/agent-id/supported-countries/` and
  `https://docs.self.xyz/docs/agent-id/mock-passports/` — those paths do not
  exist. Supported-countries content lives at the `/docs/self-enterprise/reference/supported-countries`
  URL above (found via the Loops page); mock-passport content lives in the
  quickstart (Self app → Settings → Manage ID documents → Generate Mock
  Document).

## What it is

"Self Agent ID binds an AI agent's key to a human's passport proof on-chain,
so any service can check that a real person stands behind the agent, with no
API key." — https://docs.self.xyz/docs/agent-id/overview/

Flow: human scans a QR code with the Self app (ZK proof on the phone) → Hub V2
verifies the proof on-chain and calls the registry → registry mints a
soulbound ERC-721 NFT binding the agent key to the human's nullifier → agent
signs each request with its own key; services check signature + registry.
"An agent is **verified** when `hasHumanProof && isProofFresh`." The registry
implements ERC-8004 with a Proof-of-Human extension. "No personal data leaves
the phone. Only the proof result, a nullifier and the credentials the human
chose to disclose are stored on-chain."
— https://docs.self.xyz/docs/agent-id/overview/

## Networks / registry

| Network | API name | Chain ID | Registry | Documents |
|---|---|---|---|---|
| Celo Mainnet | `mainnet` | 42220 | `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` | Real passports and ID cards |
| Celo Sepolia | `testnet` | 11142220 | `0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379` | Mock passports only |

Public RPCs: `https://forno.celo.org` (mainnet),
`https://forno.celo-sepolia.celo-testnet.org` (testnet). "Each network accepts
only its own kind of document. A real passport fails on Celo Sepolia with
`InvalidIdentityCommitmentRoot`, and a mock passport fails on Celo Mainnet."
The SDK, A2A and MCP default to `mainnet`; the CLI defaults to `testnet`.
Sybil: one nullifier per human; registry caps agents per human at 10 on Celo
Mainnet, no cap on Sepolia. `SelfAgentVerifier` defaults to 1
(`.sybilLimit(0)` = no limit). Proofs expire at
`min(document expiry, registration + 365 days)` and can be refreshed in place.
— https://docs.self.xyz/docs/agent-id/overview/

Registry address `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` was verified to
return code on mainnet in Phase 0 (`resources/onchain/VERIFICATION.md`,
135 bytes, proxy caveat).

## Interfaces

- TypeScript SDK `@selfxyz/agent-sdk` (only official SDK; 0.3.1 in workspace
  `node_modules` per Phase 0 inventory; docs search snippet says 0.3.0 — minor
  version note, UNVERIFIED which is current).
- REST API at `https://agent-api.self.xyz` — no API keys; flows that need the
  human return a session token, reads are open. OpenAPI 3.1 spec in the repo;
  `GET /llms.txt` and `GET /api/agent-discovery`.
- Postman collection: 44 requests against `https://agent-api.self.xyz`
  (Registration / Lifecycle / Query / Visa / Discovery folders).
  — https://www.postman.com/self-labs/self-agent-id/overview
- MCP server at `https://agent-api.self.xyz/api/mcp`; local server
  `@selfxyz/mcp-server`.
- `self-agent` CLI ships in the SDK: `npx -p @selfxyz/agent-sdk self-agent ...`
  (bare `npx self-agent` fails, no such package).
  — https://docs.self.xyz/docs/agent-id/overview/ and /quickstart/

## Registration (the Jason-only step)

Quickstart (testnet, ~5 min): install the Self app, add a mock passport
(Settings → Manage ID documents → Generate Mock Document); SDK
`requestRegistration({ mode: 'wallet-free', network: 'testnet' })` → human
scans `session.scanUrl` → `session.waitForCompletion()` → `agentId` →
`session.exportKey()` (store as a secret). Mainnet needs a **real passport or
ID card scan by Jason in the Self app** — that is the Jason-only step; the
agent key for this build is already generated (`wallets/agent.key`,
`0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`) and would be registered in
`linked` mode with that key as the agent key.
— https://docs.self.xyz/docs/agent-id/quickstart/

REST flow: `POST /api/agent/register` (`mode`, `network`, optional
`humanAddress` / disclosures `minimumAge` 0/18/21, `ofac`) → poll
`GET /api/agent/register/status` with rotating `Authorization: Bearer`
session token (30-min expiry; every status response rotates the token; always
send the newest) → `POST /api/agent/register/export` within 30 min of
completion. Registration modes: `linked`, `wallet-free`, `ed25519`,
`ed25519-linked`, `privy`, `smartwallet`.
— https://docs.self.xyz/docs/agent-id/rest-api/

## Agent info endpoint (Track 3 check)

`GET /api/agent/info/{chainId}/{agentId}` — "Key, address, proof state,
provider, `registeredAtBlock`, strength, credentials". Mainnet form:
`GET https://agent-api.self.xyz/api/agent/info/42220/<agentId>`.
Demo agents 1, 5 and 72 on testnet; `curl -s
https://agent-api.self.xyz/api/agent/info/11142220/5` returns a verified agent.
— https://docs.self.xyz/docs/agent-id/rest-api/ (Agent queries / Agent info)

## Verifier

`SelfAgentVerifier` — service-side check of signed requests
(`x-self-agent-signature`, `x-self-agent-timestamp`, method, URL, body).
Timestamps are unix **milliseconds**, valid 5 minutes. Default sybil limit 1;
`.requireAge(18)` rejects agents with no age disclosure ("got: 0" — demo
agents 1, 5, 72 disclose no age). Expired proof: `hasHumanProof` true but
`isProofFresh` false → refresh in place (`requestProofRefresh` /
`POST /api/agent/refresh`). "A contract accepts an expired agent" if it checks
`isVerifiedAgent()` alone — also check `isProofFresh`.
— https://docs.self.xyz/docs/agent-id/troubleshooting/ and /quickstart/

## Supported countries (documents)

Full list at
https://docs.self.xyz/docs/self-enterprise/reference/supported-countries
(DSC + CSCA coverage). Full-support (both DSC and CSCA) includes Nigeria (NG),
United States (US), United Kingdom (GB), Germany (DE), France (FR), Canada
(CA), Brazil (BR), Argentina (AR), Mexico (MX), Colombia (CO) — and ~50 more.
CSCA-only includes India (IN), Kenya (KE), Ghana (GH), Peru (PE), Chile (CL),
among others. OFAC note: `ofac[0]` is `false` for non-passport documents, so
`requireOFAC()` fails for ID-card holders (known limitation).
— supported-countries page; troubleshooting page.

## Track 3 requirements (Self Agent ID track, Loops)

Per the task brief / Loops track page (the saved Loops page,
`resources/loops/page.md`, states only the track summary — "Services where
Self Agent ID decides which agents get served, paid, or limited, with
payments through x402", 1st $700 / 2nd $300 — so the itemised requirements
below are recorded as **stated in the brief, UNVERIFIED against the live
track page**; the Self-docs facts that support them are cited alongside):

1. Self registration of the agent (mainnet, real passport — Jason-only).
2. `agentId` obtained from registration.
3. `GET https://agent-api.self.xyz/api/agent/info/42220/<agentId>` returns the
   agent as verified (endpoint confirmed above).
4. At least one x402 payment hash (payment through the Celo x402 facilitator).
5. Verifier check: a service that accepts a verified agent's signed request
   and rejects an unverified one (`SelfAgentVerifier`; troubleshooting table
   documents the exact rejection reasons).
6. Demo must show a verified agent paying and an unverified agent turned away.
7. Public X post tagging `@selfxyz` and `@Celo` (Jason-only post).

## GitHub

https://github.com/selfxyz/self-agent-id — "Use Self to verify proof of
human/uniqueness using EIP-8004 for agent-to-agent, agent-to-service or
agent-to-dapp". Default branch main, created 2026-02-18, 361 commits
(Parallel search result; repo contents NOT cloned — UNVERIFIED beyond this).
