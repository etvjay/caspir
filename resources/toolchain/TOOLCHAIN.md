# Toolchain — scoped-celo workspace

Verified 2026-12-06 ~22:15 WAT. All installs inside `~/workspace/scoped-celo/` only.
No system Python touched. No signing, spending, or mainnet use.

## Version table

| Tool | Version (command output) | Install location | Status |
|---|---|---|---|
| node | v24.22.1 (`node --version`) | system | VERIFIED |
| npm | 10.9.4 (`npm --version`) | system | VERIFIED |
| python3 | Python 3.12.3 (`python3 --version`) | system | VERIFIED |
| git | git version 2.43.0 (`git --version`) | system | VERIFIED |
| forge | Version: 1.10.1, commit 7c15a1dd0ca75f2b4d6d7961ac55aacbe5cf6378, build 2026-11-26 | `~/.foundry/bin/forge` | VERIFIED |
| cast | Version: 1.10.1, commit 7c15a1dd0ca75f2b4d6d7961ac55aacbe5cf6378, build 2026-11-26 | `~/.foundry/bin/cast` | VERIFIED |
| anvil | Version: 1.10.1, same commit/build as forge | `~/.foundry/bin/anvil` | VERIFIED |
| foundryup | present (`~/.foundry/bin/foundryup`) | `~/.foundry/bin/foundryup` | VERIFIED (not run — binaries already present) |
| circom | — | — | BLOCKED — not installed (`which circom` empty; not an npm package; install is a Rust release binary, not attempted in this task) |
| snarkjs | — (registry latest 0.7.6, `npm view snarkjs version`) | — | BLOCKED — not installed locally; obtainable via npm (`npm install snarkjs`, latest 0.7.6). No circuit rebuild attempted. |
| Python venv | Python 3.12.3 | `~/workspace/scoped-celo/.venv/` | VERIFIED |

## Notes

- **Foundry PATH caveat:** `which cast forge` returns nothing — `~/.foundry/bin` is NOT on
  `PATH` in this shell. Binaries work by full path (`~/.foundry/bin/forge --version` etc.).
  Add `export PATH="$HOME/.foundry/bin:$PATH"` to the shell profile (or prefix commands)
  before any Foundry use. No foundryup install was needed: binaries were already present,
  so the one bounded install attempt was not spent.
- **Global npm:** only `hyperframes@0.10.10` installed globally (`npm ls -g --depth=0`).
  No global circom/snarkjs.
- **No circuit work done:** circom/snarkjs status is record-only per task; no circuit rebuilt.

## Workspace JS dependencies (installed 2026-12-06)

`package.json` was created fresh (`npm init -y` → `scoped-celo@1.0.0`).
Single install command, all clean: `npm install --save @altananetwork/sdk@^1.2.0
@selfxyz/agent-sdk viem @uniswap/v3-sdk @uniswap/sdk-core` — 313 packages added, no errors
(only deprecation warnings for glob@10.5.0, @uniswap/v3-staker@1.0.0,
@uniswap/swap-router-contracts@1.3.1).

| Package | Installed version (`npm ls` / package-lock.json) | Status |
|---|---|---|
| @altananetwork/sdk | 1.2.0 | VERIFIED |
| @selfxyz/agent-sdk | 0.3.1 | VERIFIED |
| viem | 2.58.10 | VERIFIED |
| @uniswap/v3-sdk | 3.31.11 | VERIFIED |
| @uniswap/sdk-core | 7.22.0 | VERIFIED |

`node_modules/` ≈ 294 MB. Versions recorded in `package-lock.json` and `npm ls` output above.

## Python venv

- Created with `python3 -m venv .venv` in `~/workspace/scoped-celo/`.
- `.venv/bin/python --version` → Python 3.12.3; executable
  `/home/hatch/workspace/scoped-celo/.venv/bin/python`.
- No extra packages installed (none needed).

## BLOCKED summary

1. **circom** — missing entirely; needs a release-binary install (not attempted).
2. **snarkjs** — missing locally; obtainable from npm (latest 0.7.6), one `npm install` away.

Nothing else blocked. All other tools VERIFIED.
