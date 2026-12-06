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
