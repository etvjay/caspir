# Scoped-on-Celo — Resource Inventory

All resources pulled 2026-12-06 22:08–22:20 WAT. Every entry lists source URL,
fetched date/time (WAT), version/commit, install location, and the verification
command + result. Anything not verified is marked UNVERIFIED, not claimed.

## A. Source — etvjay/scoped

| Resource | Source | Fetched | Version / commit | Location | Verification |
|---|---|---|---|---|---|
| scoped repo | https://github.com/etvjay/scoped | 2026-12-06 22:09–22:10 WAT | commit `ad8351a43a37f59e9817c257e79bc207b5394668` ("docs: publish Sepolia evidence, demo scripts, and submission artifacts", 2026-12-06 16:35:34 UTC) | `resources/scoped/repo` | `git rev-parse HEAD` -> exact match, detached HEAD; 326 files excl. `.git` |
| Scoped inventory | (derived from the clone) | 2026-12-06 22:10 WAT | — | `resources/scoped/INVENTORY.md` (22 KB, 185 lines) | Read back; stack evidenced with file/line refs |
| Scoped deps | npm registry (per `package-lock.json`) | 2026-12-06 22:12–22:16 WAT | 1,501 packages | `resources/scoped/repo/node_modules` (808 entries) | `npm ci` exit 0 in 4m |

Stack in the pinned commit: ENSv2 (ensjs 5.4.0), ParticleCS/Bloxchain (sdk 2.0.2,
contracts 2.0.0), Uniswap v3 (sdk 3.31.11, Sepolia router `0x3bFA…Ae48E`, fee 500),
Circom (circom2 0.2.23, snarkjs 0.7.6, Groth16, Powers of Tau 14). Chain Sepolia
11155111 only; no Celo code anywhere (case-insensitive search: zero files).
Corrections recorded in `resources/scoped/INVENTORY.md`: no `FEEDBACK.md`; README
stale vs HANDOFF; test counts vary across checkpoints (83/83–92/92); demo-scale
advance is 1 test USDC (150-USDC attempt fails on pool liquidity); close also
requires an agent-signed `Accept` bound to the current ENS delegate, not just
the lender quote; the 80% proof does not prove invoice validity/collectibility.

## B. Celo documentation resources

| Resource | Source | Fetched | Location | Verification |
|---|---|---|---|---|
| celo-org/agent-skills | https://github.com/celo-org/agent-skills (shallow, depth 1) | 2026-12-06 22:09 WAT | `resources/celo-skills/repo` | Clone completed; 16 skills incl. 8004, x402, celo-defi. NOTE: no Altana skill, no Textile skill |
| Celo skills inventory | (derived) | 2026-12-06 22:09 WAT | `resources/celo-skills/INVENTORY.md`, `resources/celo-skills/NOTES.md` | Read back |
| Loops House page | https://www.loops.house/agents-open-for-business | 2026-12-06 22:09 WAT | `resources/loops/page.md` | Full text saved: 4 tracks, $5,000 prizes, rules, judging weights, timeline, FAQ, token addresses |
| Attribution tags | https://github.com/celo-org/attribution-tags (shallow, depth 1) | 2026-12-06 22:09 WAT | `resources/loops/attribution-tags`, summary `resources/loops/attribution-tags.md` | Clone completed |
| Altana docs | https://docs.celo.org/build/agents/altana | 2026-12-06 22:09 WAT | `resources/altana/altana-docs.md` | Session-key limits, KeyStore, revoke, x402, Celo specifics saved |
| ERC-8004 docs | https://docs.celo.org/build/agents/8004 | 2026-12-06 22:09 WAT | `resources/erc8004/erc8004-docs.md` | Registry addresses mainnet + Sepolia saved |
| Self Agent ID docs | https://docs.celo.org/build/agents/self-agent-id | 2026-12-06 22:09 WAT | `resources/erc8004/self-agent-id-docs.md` | Addresses, registration modes, Visa tiers saved |
| Textile FX docs | https://fx-docs.textilecredit.com | 2026-12-06 22:09 WAT | `resources/textile/textile-docs.md` | RFQ API v2, corridors saved; app confirmed at app.textilecredit.com |
| Celo x402 docs | https://x402.celo.org (+ skill.md) | 2026-12-06 22:09 WAT | `resources/x402/x402-docs.md` (1,058 lines) | Full skill.md text saved |
| Uniswap docs | UNVERIFIED as a separate fetch — addresses confirmed via `celo-skills/repo` contract-addresses reference and developers.uniswap.org | — | (no separate file; see `resources/uniswap/` — empty) | Address check passed (see §C) |

Loops "independent user" rule (from the live page): wallet outside the team AND
not funded by the entrant or their main funder; a different team's agent wallet
with its own ERC-8004 identity counts when it pays the entrant; pools, routers,
makers, exchange wallets do not.

## C. Onchain verification (read-only, Forno https://forno.celo.org)

Checked 2026-12-06 22:10 WAT. `eth_chainId` = `0xa4ec` (42220). Block `0x50c46e5`
= 84,690,661. Full table, curl commands, and first-20-hex prefixes in
`resources/onchain/VERIFICATION.md`.

| Address | Purpose | Code bytes | Status |
|---|---|---|---|
| 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432 | ERC-8004 Identity | 130 | VERIFIED (code present; see proxy caveat) |
| 0x8004BAa17C55a88189AE136b182e5fdA19dE9b63 | ERC-8004 Reputation | 130 | VERIFIED (code present; see proxy caveat) |
| 0xaC3DF9ABf80d0F5c020C06B04Cced27763355944 | SelfAgentRegistry | 135 | VERIFIED (code present; see proxy caveat) |
| 0xAfE208a311B21f13EF87E33A90049fC17A7acDEc | Uniswap v3 Factory | 24,535 | VERIFIED |
| 0x5615CDAb10dc425a742d643d949a7F474C01abc4 | SwapRouter02 | 24,497 | VERIFIED |
| 0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8 | QuoterV2 | 8,273 | VERIFIED |
| 0x643770E279d5D0733F21d6DC03A8efbABf3255B4 | UniversalRouter | 17,958 | VERIFIED |
| 0x000000000022D473030F116dDEE9F6B43aC78BA3 | Permit2 | 9,152 | VERIFIED |
| 0x3d79EdAaBC0EaB6F08ED885C05Fc0B014290D95A | NonfungiblePositionManager | 24,384 | VERIFIED |
| 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e | USDT | 2,227 | VERIFIED |
| 0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f | cNGN | 2,196 | VERIFIED |
| 0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3 | Textile LimitOrderReactor | 6,888 | VERIFIED |

Caveat (UNVERIFIED): the three registry addresses return only 130/130/135 bytes
(proxy-style code); the implementation addresses behind them were NOT verified
and must not be assumed.

## D. Toolchain

Full record in `resources/toolchain/TOOLCHAIN.md`. Summary:

| Tool | Version | Verification |
|---|---|---|
| node v24.22.1, npm 10.9.4, python3 3.12.3, git 2.43.0 | system | `--version` output |
| forge / cast / anvil 1.10.1 | `~/.foundry/bin/` (not on PATH) | `cast --version` by full path |
| circom 2.2.3 | `~/workspace/scoped-celo/.local/bin/circom` | `circom --version` -> `circom compiler 2.2.3`; asset `https://github.com/iden3/circom/releases/download/v2.2.3/circom-linux-amd64` |
| snarkjs 0.7.6 | workspace `node_modules` | `package.json` version field = `0.7.6` (`npm install --save-dev snarkjs@0.7.6`, exit 0, 12s) |
| @altananetwork/sdk 1.2.0, @selfxyz/agent-sdk 0.3.1, viem 2.58.10, @uniswap/v3-sdk 3.31.11, @uniswap/sdk-core 7.22.0 | workspace `node_modules` (313 packages, 294 MB) | `npm install` exit 0, no errors |
| Python venv 3.12.3 | `~/workspace/scoped-celo/.venv/` | `.venv/bin/python --version` |

Nothing BLOCKED at the end of this job. (During the job, circom and snarkjs were
initially missing; both were installed and verified — see §D.)

## E. Parallel API key

- Location: `~/workspace/parallel-starter/.env` (key value never printed, never
  committed). Read by `~/workspace/parallel-starter/search.py` and `app.py`
  from that `.env`, and by the council's `run_adk_with_nebius.py` (`_parallel_key()`).
- Live check 2026-12-06 22:10 WAT: `Parallel live: OK, 10 results` for query
  "Altana smart agentic wallet Celo session key" (existing `.venv` worked).
- Council gap fix: `~/workspace/agent-reed-council/scripts/start_reed_mcp.py`
  now loads the key the same way (`_parallel_key()`); verified `py_compile: OK`
  and loader returns a non-empty key. MCP server was not running at fix time;
  the fix takes effect on next start.

## E. Workstream B — Parallel resource dig (2026-12-06 23:44–23:48 WAT)

Digests written this pass; every fact cites its source URL or command output.
Unverified = UNVERIFIED, unclaimed = UNCLAIMED, unfetched = UNFETCHED with
the exact error. Wallets work from the same pass is in `wallets/` (commits
ac17195, ac42910, f414d2c, 7ef697a, a9935fb).

| Digest | Sources fetched | Key new facts |
|---|---|---|
| `resources/altana/DIGEST.md` | docs.altana.network (+/sdk, /sdk/setup, /concepts/networks), altana.network, explorer.altana.network, github.com/altananetwork, SDK 1.2.0 local | KeyStore Celo `0x83b3…27c` (code verified on fork); relay fee in CELO/stablecoin; MCP `bunx @altananetwork/mcp`; explorer: 5,132 keys, Celo 242; no localhost/fork mode in SDK |
| `resources/textile/DIGEST.md` | docs.textilecredit.com/api/v2, /api/v2/authentication.html, /testnet.html, app.textilecredit.com | RFQ v2: 60 s firm-quote TTL, 4 outstanding RFQs, proof-of-control ~12 h grant, API key replaces signature; testnet only BSC 97 + Base Sepolia 84532 — NO Celo Sepolia corridor |
| `resources/self/DIGEST.md` | docs.self.xyz overview/quickstart/rest-api/troubleshooting/supported-countries, postman.com/self-labs, self-agent-id repo (search) | Registry 42220 `0xaC3D…944`; `GET /api/agent/info/{chainId}/{agentId}`; verified = hasHumanProof && isProofFresh; Track 3 items recorded as stated-in-brief, UNVERIFIED vs live track page |
| `resources/agent-vault/DIGEST.md` | docs.agentvault.io, /get-started/quickstart, /agents/overview, agentvault.io, app.agentvault.io/dashboard/wallet | Mock-token model, Default agent card $75/$200/$500 starter limits, pricing Free/Plus $19/Enterprise; dashboard is sign-in-gated; NO account created |
| `resources/x402/DIGEST.md` | x402.celo.org, /skill.md (full 1,058 lines) | Full 10-asset table (USDC/USDT/USAT eip3009; wARS/wBRL/wMXN/wCOP/wPEN/wCLP/cNGN permit2); key is human-only via dashboard; 100 mainnet / 1,000 testnet free credits; gas + 0.3% after |
| `resources/ripio/DIGEST.md` | ripio.com/es/wfiat, docs.ripio.com/ramps-api/overview/introduction, cngn.co | wFIAT 1:1 model, 8 countries, attestations; Ramps API OAuth2 + Widget; ramp link format (from Loops page); cNGN page thin (marketing only) |
| `resources/tokens/VERIFICATION.md` | `cast code` + `symbol()`/`decimals()` on Anvil fork, block ~84,695,562 | All 8 addresses have code, no mismatches; IDRX 2 dec, wFIAT 18 dec, USDT/cNGN 6 dec; wFIAT share identical bytecode; wPEN/wCLP NOT re-checked on-chain |
| `resources/loops/FAQ.md` | `resources/loops/page.md` (saved 22:09 WAT) | Every FAQ answer with source; rules, judging weights, independent-user rule, prizes, payout in CELO, Altana XP, faucet amounts |
| `resources/loops/ATTRIBUTION.md` | attribution-tags repo BUILDERS.md (local clone) + `src/attribution/TAG.md` | Tag format `celo_`+12 hex; derivation re-verified (`etvjay/scoped-celo` → `6da5a2dee2e2`); BUILDERS.md assigned-code warning — if registration assigns a code it MUST be in the suffix or txs are not credited; no assigned code found in Loops materials |
| `resources/celopedia/DIGEST.md` | celopedia.celo.org, docs.celo.org bridges, docs.celo.org 8004, 8004scan.io | 150+ verified contracts; 8 bridge providers; ERC-8004 registries + registration-file flow; 8004scan 29 chains |
| `resources/usebuy/DIGEST.md` | usebuy.ai/docs (full) | `@celo/buy@0.8.8`, sandbox Sepolia caps, MCP 7 tools, Self verification, VM prices, Agent Vault `pay_request` link |
| `resources/faucets/DIGEST.md` | app.faucetdrops.io ×2 (text fetch), Loops FAQ amounts | Both JS apps — claim needs browser, UNCLAIMED; CELO 0.25/claim, USDT 0.10/claim, open until 7 Dec |

UNFETCHED (exact errors):

- `https://github.com/celo-org/x402-facilitator` — HTTP 404 (repo does not exist
  at that path). Facilitator is upstream x402-rs image; example repo is
  `celo-org/x402-celo-example`.
- `https://docs.self.xyz/docs/agent-id/supported-countries/` — HTTP 404.
  Content lives at `/docs/self-enterprise/reference/supported-countries`.
- `https://docs.self.xyz/docs/agent-id/mock-passports/` — HTTP 404. Mock-passport
  content lives in the quickstart page.
- `https://docs.agentvault.io/get-started/choose-an-integration` (literal path) —
  not found as a distinct page; chooser content verified via
  `/agents/overview` + quickstart.
- Textile `/api/how-to-get-an-api-key.html` (task-listed path) — not fetched
  as a separate page; key creation documented via `/api/v2/authentication.html`
  (in-app, wallet sign-in). Exact subpage UNVERIFIED.
- `https://app.agentvault.io/dashboard/wallet` — fetched, but returns only a
  sign-in form (login-gated); no wallet content obtainable without an account.
