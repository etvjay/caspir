# Wallets — Scoped-on-Celo

Chain: Celo mainnet **42220** (all work on the Anvil fork of mainnet until funded).
Generated: **2026-12-06 22:44 UTC** (23:44 WAT), offline, `cast wallet new --json`
(Foundry 1.10.1, `~/.foundry/bin/cast`). One fresh keypair per role, no reuse.

**Private keys live ONLY in `wallets/<role>.key` (chmod 600) — this directory is
gitignored and no key material is ever committed, printed, or sent anywhere.
This README contains public addresses only.**

## Role table

| # | Role | Public address | Funding status | Faucet result |
|---|---|---|---|---|
| 1 | Owner/admin EOA (dev key; Jason may replace with his own at filing) | `0x32DBeA56742A41fBAE70252DCd46847720086c69` | UNFUNDED — 0 CELO, 0 USDT on fork (verified 2026-12-06 23:44 WAT) | UNCLAIMED — see below |
| 2 | Lender EOA (funds the advance; also the Altana admin key for the production wallet) | `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` | UNFUNDED — 0 CELO, 0 USDT | UNCLAIMED |
| 3 | Exporter/business EOA (receives the exact advance) | `0x98CcB63d6d1aE2CF3571a4B6615FD207c39e24F1` | UNFUNDED — 0 CELO, 0 USDT | UNCLAIMED |
| 4 | Agent signing key (Self Agent ID registration + Altana session key) | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` | UNFUNDED — 0 CELO, 0 USDT | UNCLAIMED |
| 5 | Altana Smart Agentic Wallet (EIP-7702, @altananetwork/sdk 1.2.0) | Fork experiment: `0x7f225583E3bCE24E0DEaA116EcFF1E552Cb74272` (admin = Anvil test account 0; counterfactual registration only, no on-chain tx, no funds). Production wallet (admin = lender key above) NOT YET CREATED — create at run time. See `ALTANA.md`. | UNFUNDED | n/a (fund at run time from lender) |
| 6 | x402 seller PayTo EOA | `0x4E9D977f5c38ed3725Cd3eE2Ccd9653d9c52ec37` | UNFUNDED — 0 CELO, 0 USDT | UNCLAIMED |
| 7 | Agent Vault wallet | NOT YET CREATED — prep only; see `resources/agent-vault/DIGEST.md` (docs read first, no account created, no real credentials) | — | — |
| 8 | Independent recipient | **TBD — DO NOT GENERATE.** Must be outside the team, not funded by Jason, non-family, and consented. Generating one ourselves would be self-dealing and would void Track 1. | — | — |
| 9 | Throwaway taker key (Textile firm-quote flow, run time only, proof-of-control) | `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd` | UNFUNDED — 0 CELO, 0 USDT | Fund later only via faucet/owner |

Balances verified read-only on the Anvil fork (`cast balance` / `cast call
balanceOf` on USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`): all six
generated addresses read 0 CELO and 0 USDT.

## Faucets (UNCLAIMED — browser interaction required)

Both faucet pages are JS apps: a text fetch returns only a loading shell, so
the claim itself cannot be done from here. The URLs resolve (page titles
confirm "Celo Agentic Hackathons - CELO/USDT | FaucetDrops Faucet") and the
codes come from the Loops page (`resources/loops/page.md`).

| Faucet | Claim URL | Code | Claim for |
|---|---|---|---|
| CELO | https://app.faucetdrops.io/faucet/celo-agentic-hackathons-celo-3585 | `PM2M4C` | Owner + lender (gas) |
| USDT | https://app.faucetdrops.io/faucet/celo-agentic-hackathons-usdt-c654 | `QXO4ND` | Lender (advance funds) + taker (firm quote, at run time) |

Click instructions: open the URL, paste the public address above (never a
private key), enter the code, complete any captcha, and claim. Then verify
with a read-only balance check (`cast balance <address> --rpc-url
https://forno.celo.org`) and record the amount received per address here.
Faucet funds are sponsored hackathon funds; claiming them is in scope.
Spending real funds is not — no mainnet broadcast has been made.

## x402 seller prep (role 6)

- PayTo address: `0x4E9D977f5c38ed3725Cd3eE2Ccd9653d9c52ec37`
- Registration at https://x402.celo.org/ — read-only prep only; do NOT register
  with real funds yet. Full facilitator digest: `resources/x402/DIGEST.md`.
- Per the Loops FAQ, x402 payments do not carry attribution tags yet: register
  the PayTo address at sign-up instead.

## Files in this directory (all gitignored except the three docs)

| File | Contents |
|---|---|
| `<role>.key` (chmod 600) | Private key for that role — NEVER commit, print, or send |
| `.env` (chmod 600) | Public addresses only (`<ROLE>_ADDRESS=...`) |
| `README.md` (this file) | Role table, funding + faucet status — committed |
| `INVENTORY.md` | What was generated, when, with what command — committed |
| `ALTANA.md` | Altana wallet experiment + session design — committed |

## Independent recipient — requirements (role 8, TBD)

From the Loops FAQ (`resources/loops/page.md`): a wallet outside the team and
not funded by the entrant or their main funder. New and existing Celo users
both count. An agent wallet with its own ERC-8004 identity, registered by a
different team, also counts when it pays the entrant. Liquidity pools,
routers, Textile makers and exchange wallets do not count. Arbitrage and
self-trading score zero.
