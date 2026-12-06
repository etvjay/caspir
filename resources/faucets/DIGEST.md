# Faucets — digest

Fetched 2026-12-06 23:44 WAT (text fetch) + amounts from the Loops FAQ
(`resources/loops/page.md`, saved 2026-12-06 22:09 WAT).

## Hackathon faucets (FaucetDrops)

Both pages are JavaScript apps: a text fetch returns only a loading shell
("Loading your experience On FaucetDrops..."), so the claim itself needs
browser interaction and is UNCLAIMED for every wallet in this build. The URLs
resolve — the fetched page titles confirm "Celo Agentic Hackathons - CELO |
FaucetDrops Faucet" and "Celo Agentic Hackathons - USDT | FaucetDrops Faucet".

| Faucet | Claim URL | Code | Amount per claim | Use | Open until |
|---|---|---|---|---|---|
| CELO | https://app.faucetdrops.io/faucet/celo-agentic-hackathons-celo-3585 | `PM2M4C` | 0.25 CELO | Deploys and transactions | 7 Dec |
| USDT | https://app.faucetdrops.io/faucet/celo-agentic-hackathons-usdt-c654 | `QXO4ND` (third character is the letter O) | 0.10 USD₮ | Test x402 payments and calls on buy | 7 Dec |

"First come, first served." — Loops FAQ. Claim: open the URL, paste the
public address (never a private key), enter the code, complete any captcha.
Then verify with a read-only balance check and record the amount per address
in `wallets/README.md`.

Claim status in this build: UNCLAIMED for all roles (owner, lender, exporter,
agent, seller-x402, taker, RECIPIENT-DEV). Faucet funds are sponsored
hackathon funds; claiming them is in scope. Spending real funds is not.
