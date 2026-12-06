# Anvil — local fork of Celo mainnet (Scoped-on-Celo build)

Local simulation only. No real keys, no mainnet broadcast, no spending, no deploy.

## Status: RUNNING

| Item | Value |
|---|---|
| Command | `anvil --fork-url https://forno.celo.org --chain-id 42220 --host 127.0.0.1 --port 8545` |
| Full binary path | `~/.foundry/bin/anvil` (Foundry 1.10.1; NOT on PATH — `export PATH="$HOME/.foundry/bin:$PATH"`) |
| Anvil PID | **9553** |
| Shell wrapper PID | 9552 (the `nohup … &` bash parent; killing this alone does NOT stop Anvil) |
| Port | 8545 on 127.0.0.1 |
| Log | `~/workspace/scoped-celo/anvil/anvil.log` |
| Fork point | Block **84691446**, hash `0x07d94eeb7c6d80ea5811e9c6be7bfb3ca0fbfb1c53a3f1a1778bbe604cfeaa35` |
| Chain ID | 42220 |
| Started | 2026-12-06 ~22:24 WAT |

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
