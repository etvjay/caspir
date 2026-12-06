# Anvil — local fork of Celo mainnet (Scoped-on-Celo build)

Local simulation only. No real keys, no mainnet broadcast, no spending, no deploy.

## Status: RUNNING (restarted)

| Item | Value |
|---|---|
| Command | `anvil --fork-url https://forno.celo.org --chain-id 42220 --host 127.0.0.1 --port 8545` |
| Full binary path | `~/.foundry/bin/anvil` (Foundry 1.10.1; NOT on PATH — `export PATH="$HOME/.foundry/bin:$PATH"`) |
| Anvil PID | **3367** (previous run PID 9553 died before 23:31 WAT; restarted 23:32 WAT) |
| Port | 8545 on 127.0.0.1 |
| Log | `~/workspace/scoped-celo/anvil/anvil.log` (gitignored runtime log) |
| Fork point | Block **84691721** (`0x50c5a09`), verified 23:32 WAT: `eth_chainId` → `0xa4ec`, ERC-8004 Identity Registry returns code |
| Chain ID | 42220 |
| Started | 2026-12-06 23:32 WAT (first run ~22:24 WAT, fork block 84691446) |

## How it was started

```bash
mkdir -p ~/workspace/scoped-celo/anvil
cd ~/workspace/scoped-celo/anvil
nohup ~/.foundry/bin/anvil --fork-url https://forno.celo.org --chain-id 42220 \
  --host 127.0.0.1 --port 8545 > ~/workspace/scoped-celo/anvil/anvil.log 2>&1 &
```

Port 8545 was free at start (no fallback to 8546 needed).

## Log note

Anvil prints one Celo-specific warning at startup (harmless for read-only
simulation; recorded, not worked around):

```
Warning: CIP-64 uses native fee accounting; feeCurrency is preserved but token fees are not charged
```

## How to stop it

```bash
kill 9553
```

That kills the `anvil` process itself. (If 9553 is already gone, check
`pgrep -af anvil` — do NOT kill the wrapper PID 9552 expecting Anvil to die.)

## Verification

See `~/workspace/scoped-celo/verification/anvil.md` for the full check record
(chainId, block, contract-code checks, and the QuoterV2 eth_call results).
