# Wallet inventory — Scoped-on-Celo

Public record only. No private keys, no mnemonics.

## Generation

- **When:** 2026-12-06 22:44 UTC (23:44 WAT)
- **Tool:** `~/.foundry/bin/cast wallet new --json` (Foundry 1.10.1), offline, local only
- **Command:** `python3 /tmp/gen_wallets.py` — one `cast wallet new --json` per
  role; private key written straight to `wallets/<role>.key` (chmod 600) by the
  script; stdout printed addresses only.
- **Storage:** `wallets/<role>.key` (chmod 600, gitignored); public addresses in
  `wallets/.env` (chmod 600, gitignored) and in `README.md` (committed).
- **Reuse:** none — one fresh keypair per role.

## What was generated

| Role | File | Public address |
|---|---|---|
| Owner/admin EOA | `owner.key` | `0x32DBeA56742A41fBAE70252DCd46847720086c69` |
| Lender EOA (Altana admin) | `lender.key` | `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` |
| Exporter/business EOA | `exporter.key` | `0x98CcB63d6d1aE2CF3571a4B6615FD207c39e24F1` |
| Agent signing key | `agent.key` | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` |
| x402 seller PayTo EOA | `seller-x402.key` | `0x4E9D977f5c38ed3725Cd3eE2Ccd9653d9c52ec37` |
| Throwaway taker key | `taker.key` | `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd` |

## What was NOT generated

- **Independent recipient (role 8):** intentionally not generated — must be an
  outside, consented party. See `README.md`.
- **Agent Vault wallet (role 7):** prep only; no account created.
- **Production Altana wallet (admin = lender key):** not yet created; the fork
  experiment used Anvil test account 0 as admin. See `ALTANA.md`.

## Balance check (read-only, Anvil fork :8545, 2026-12-06 23:44 WAT)

`cast balance` (CELO) and `cast call balanceOf` (USDT
`0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`) for all six addresses: **0 and 0**.

## Faucet claims

UNCLAIMED for all roles (both faucet pages are JS apps; claiming needs browser
interaction). URLs + codes + click instructions in `README.md`.
