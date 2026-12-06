# buy (usebuy.ai) — digest

Fetched 2026-12-06 23:47 WAT. Source: https://usebuy.ai/docs (full page,
341 lines).

## What it is

"buy (usebuy.ai) is Celo Core Co.'s agent service marketplace: compute,
blockchain, data, and browser access, paid per request in stablecoins from one
wallet." — Loops page (`resources/loops/page.md`). "buy uses x402, an open
protocol built on HTTP status 402. A paid request takes four steps: call
service → receive price (402) → authorize payment (EIP-3009 transfer signed
locally, once, for one amount, to one recipient) → receive result (signature
rides back on `X-PAYMENT`, server verifies, settles on Celo)."
— https://usebuy.ai/docs

## Install / CLI

- Node.js 22+. `npm install -g @celo/buy@0.8.8`. "No clone and no npm login:
  one global install, then every command is `buy`." Package + runtime deps
  public on npm.
- `buy setup --name demo` creates a dedicated wallet; key generated and stored
  in the OS keychain; Celo mainnet is the default network. Fund the printed
  address with USDC, USD₮ or USA₮ on Celo mainnet. The gateway sponsors tx
  gas, so the wallet needs no CELO; `buy send` pays its own gas in the token
  being sent. Default token USDC; `--token USDT` / `--token USAT` to pay in
  those. `buy whoami` shows the account; `--import` imports a raw hex private
  key from stdin (never as an argument).
- `buy curl` = curl + 402 handling; `buy quote` stops at the 402 and prints
  each offer's token, price, network, recipient, and whether a Self attestation
  is required. `--max-amount` caps spend per call; the request is refused
  before signing if the quote is higher. `buy fetch` is an older client —
  prefer `buy curl`. `buy receipts [--resolve]` lists local payment history
  incl. settlement tx.

## Sandbox (no money)

`--sandbox` runs on Celo Sepolia with test USDC: first run creates a `sandbox`
account in the keychain; the gateway faucet sends 1 test USDC when it runs
short. Sandbox caps: 2 USD upstream cost/day total, 0.10 USD per payer; 429
past either. Faucet gives 1 test USDC per UTC day per address, 50/day total.
"Test USDC has no value, nothing here moves real money, and sandbox spend
does not count against the mainnet daily cap." `BUY_SANDBOX_NO_FUND=1` stops
the faucet. Gateway (`/v1/…`) 402s list one Celo Sepolia USDC offer at the
same price as mainnet; partner routes (`/chainstack`, `/cencori`) are mainnet
only. MCP: `buy mcp install --client all --sandbox`.

## MCP for agents

`buy mcp install --client all` registers 7 tools by default (stdio server,
wallet from keychain, nothing remote): `buy_discover` (skills list/search/show),
`buy_pay_quote` (quote), `buy_curl` + alias `buy_fetch`, `buy_balance` /
`buy_whoami`, `buy_verify_status`. Eighth tool `buy_send` (`buy send`, moves
money directly) stays opt-in behind an explicit budget or allowlist.

## Self verification

Some services require proof of a person behind the wallet (age 18+, not on a
sanctions list): ZK proof from the Self app from a real passport, bound to the
paying wallet; gateway checks it against the Self mainnet hub — mock proofs
rejected. Scope `buy.celo`, minimum age 18, sanctions screening are the
defaults. `buy verify hosted --endpoint https://usebuy.ai/self/api/verify`
— open the Self app, scan the QR, proof stored locally. "Neither command ever
receives the wallet's private key."

## Rent a VM

Gateway sells one-hour Google Cloud VMs in `us-west1`: e2-micro $0.0168/h,
e2-small $0.0336, e2-medium $0.0671 (no proof); e2-standard-2 $0.1341,
e2-standard-4 $0.2681, e2-standard-8 $0.5361 (Self proof required). Payable in
USDC/USD₮/USA₮. Max 100 VMs, $25/h catalogued compute, leases 1h at a time,
24h total; 10 GB egress per VM. "buy is pre-1.0 beta software without an
external security review. It is not intended for production use."

## Agent Vault link

"If your agent should never hold a key at all, Agent Vault keeps the wallet
for you and pays buy routes on the agent's behalf: the agent calls Agent
Vault's `pay_request` tool with the URL, body, `maxAmount` and token, and each
payment goes through the spending limits you set on its agent card. It pays
routes on `gateway.usebuy.ai` and the VM routes on `usebuy.ai`, in USDC, USD₮
or USA₮ on Celo mainnet." — https://usebuy.ai/docs

## Loops relevance

Optional: "Paying for services on buy is optional, and paid calls on buy from
your agent count in your favour as real use." "buy … is optional, but paid
calls from your agent to services on buy count in your favour as real use in
every track." — `resources/loops/page.md`. Selling to agents: list a service
via an issue in the public `celo-org/buy-skill` repo (origin, description,
price, networks/tokens); "New listings start as experimental."
