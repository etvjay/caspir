# Scoped-on-Celo — Environment

Prepared 2026-12-06, 22:08–22:20 WAT (~12 min). Environment setup and evidence-readying ONLY.
No real funds spent, nothing signed, no mainnet deployment, no Loops submission, no recipient contacted.
Workspace: `~/workspace/scoped-celo/` (local git repo, no remote, no push).

## Decision context

Jason overrode the Reed Council DROP verdict (thought `ec197634e8d9`,
`~/workspace/agent-reed-council/LOOPS_SCOPED_CELO.md`) and ordered environment
instantiation first, via the superpowers skills + Parallel API key. No skill
named "obra" exists — a search of `~/workspace/custom-skills/` found only the
superpowers suite, which is the closest match and was used. Skills followed,
in order: `superpowers_using_superpowers`, `superpowers_writing_plans`,
`superpowers_subagent_driven_development` (four parallel resource pulls),
`superpowers_test_driven_development`, `superpowers_verification_before_completion`.

## What this environment is

A reimplementation of `etvjay/scoped` unified on Celo:

| Sepolia (original) | Celo (unified) | Status in this env |
|---|---|---|
| ENSv2 discovery | ERC-8004 + Self Agent ID | Docs + SDKs installed; registry code verified onchain |
| ParticleCS / Bloxchain governed account | Altana Smart Agentic Wallet session key | SDK 1.2.0 installed; docs saved |
| Uniswap v3 (Sepolia) | Uniswap v3 on Celo 42220 | SDKs installed; all contract code verified onchain |
| Textile FX (new payout leg) | USDT -> cNGN | Docs saved; token + reactor code verified onchain |
| Circom Groth16 80% proof | Same circuit, Celo tooling | circom 2.2.3 + snarkjs 0.7.6 installed; circuit NOT rebuilt |

## Toolchain (all verified by command output)

| Tool | Version | Location | Verification |
|---|---|---|---|
| node | v24.22.1 | system | `node --version` |
| npm | 10.9.4 | system | `npm --version` |
| python3 | 3.12.3 | system | `python3 --version` |
| git | 2.43.0 | system | `git --version` |
| forge / cast / anvil | 1.10.1 (commit 7c15a1dd, build 2026-11-26) | `~/.foundry/bin/` — NOT on PATH; use `export PATH="$HOME/.foundry/bin:$PATH"` | `~/.foundry/bin/cast --version` |
| circom | 2.2.3 | `~/workspace/scoped-celo/.local/bin/circom` | `.local/bin/circom --version` -> `circom compiler 2.2.3` |
| snarkjs | 0.7.6 | `~/workspace/scoped-celo/node_modules/snarkjs` | `node_modules/snarkjs/package.json` version field = `0.7.6` |
| @altananetwork/sdk | 1.2.0 | `~/workspace/scoped-celo/node_modules` | `package-lock.json` |
| @selfxyz/agent-sdk | 0.3.1 | `~/workspace/scoped-celo/node_modules` | `package-lock.json` |
| viem | 2.58.10 | `~/workspace/scoped-celo/node_modules` | `package-lock.json` |
| @uniswap/v3-sdk | 3.31.11 | `~/workspace/scoped-celo/node_modules` | `package-lock.json` |
| @uniswap/sdk-core | 7.22.0 | `~/workspace/scoped-celo/node_modules` | `package-lock.json` |
| Python venv | 3.12.3 | `~/workspace/scoped-celo/.venv/` | `.venv/bin/python --version` |
| Scoped repo deps | 1,501 packages | `resources/scoped/repo/node_modules` (808 entries) | `npm ci` exit 0 in 4m, 2026-12-06 22:12–22:16 WAT |

## Resources (full detail in `resources/INVENTORY.md`)

- Scoped source: `resources/scoped/repo`, commit `ad8351a43a37f59e9817c257e79bc207b5394668`
  (verified `git rev-parse HEAD`), 326 files; inventory `resources/scoped/INVENTORY.md`.
- Celo agent skills: `resources/celo-skills/repo` (`celo-org/agent-skills`, shallow clone).
  Correction: it has NO Altana skill and NO Textile skill (16 skills incl. 8004, x402,
  celo-defi, celo-stablecoins); Altana/Textile come from their own docs, saved here.
- Loops page: `resources/loops/page.md`; attribution tags repo: `resources/loops/attribution-tags`.
- Altana docs: `resources/altana/altana-docs.md`. ERC-8004: `resources/erc8004/erc8004-docs.md`.
  Self Agent ID: `resources/erc8004/self-agent-id-docs.md`. Textile: `resources/textile/textile-docs.md`.
  x402 skill: `resources/x402/x402-docs.md` (1,058 lines).
- Onchain verification: `resources/onchain/VERIFICATION.md` — all 12 contract addresses
  return code on Celo mainnet via Forno `eth_getCode`, chain `0xa4ec` (42220),
  block 84,690,661, checked 2026-12-06 22:10 WAT.
- Parallel: live, OK, 10 results for "Altana smart agentic wallet Celo session key"
  via `~/workspace/parallel-starter/search.py`. Key never printed.

## Caveats / UNVERIFIED (not claimed)

- ERC-8004 Identity/Reputation return only 130 bytes each and SelfAgentRegistry 135
  bytes — proxy-style code; the implementation addresses behind them were NOT verified
  in this pass and must not be assumed.
- No separate Uniswap docs file was fetched; Uniswap-on-Celo addresses live in the
  `celo-skills/repo` contract-addresses reference, confirmed against
  developers.uniswap.org by the docs agent.
- Scoped repo docs triggered an execution-risk security flag during setup (the file
  content can run code during ordinary processing). No repo script was executed in
  this job beyond `npm ci` (explicitly authorised) and plain file reads. The build
  plan's Task 1 requires a written execution-risk review of the repo scripts
  (`invoice-financing/build-proof.sh`, `proof.cjs`, `scripts/smoke-toolchains.cjs`)
  before any of them is run.

## Council research gap — FIXED

Root cause: `reed_council/config.py` reads `PARALLEL_API_KEY` from the process
environment and `reed_council/tools.py` returns `{"status": "unavailable",
"reason": "PARALLEL_API_KEY not set"}` when absent. `run_adk_with_nebius.py`
loads it from `~/workspace/parallel-starter/.env`, but `scripts/start_reed_mcp.py`
never did — so every MCP server started that way ran without the key, which is
why the 2026-12-06 deliberation (thought `ec197634e8d9`) had no research tooling.
Fix: added the same `_parallel_key()` loader to `start_reed_mcp.py` (key never
printed/logged; passed only as env to the uvicorn child). Verified:
`py_compile: OK`, loader returns a non-empty key (`present: True`). The MCP
server was not running at fix time, so the fix takes effect on the next start.
No deliberation was re-run.

## Re-verify

```bash
bash scripts/verify-environment.sh   # exits non-zero on any failure
```

## Plan (build handoff — NOT executed in this job)

`docs/superpowers/plans/2026-12-06-scoped-celo-unified.md` — 10 tasks, TDD,
failing-test-first, with the council's hard stops in Global Constraints
(Loops closes Mon 7 Dec 10:00 WAT; no partial port filed after 08:00 WAT;
no end-to-end claim without a tagged EOA tx to a named, consented,
independent recipient). Task 1 is the next concrete build step.
