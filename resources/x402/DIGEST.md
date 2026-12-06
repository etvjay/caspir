# x402 on Celo — digest

Fetched 2026-12-06 23:46–23:48 WAT. All facts cite their source.

## Sources

- https://x402.celo.org/ (landing/dashboard)
- https://x402.celo.org/skill.md (full skill, 1,058 lines, read in full)
- https://github.com/celo-org/x402-facilitator — **UNFETCHED: HTTP 404, the
  repo does not exist at that path.** The facilitator is "the upstream x402-rs
  image, pinned by digest" (landing page); the runnable example repo is
  https://github.com/celo-org/x402-celo-example (seller charges $0.01 USDC,
  buyer pays it, via the facilitator; created 2026-10-01, 4 commits — Parallel
  search result). The skill's `docs/RESOURCE_SERVER.md` reference ("Getting a
  key without the dashboard") points at a repo that is NOT this URL —
  UNVERIFIED which repo holds it.
- Earlier pull: `resources/x402/x402-docs.md` (1,058 lines, same skill.md, 22:09 WAT)

## What it is

Hosted x402 facilitator on Celo, built by Celo Core Co. "One HTTP response
settles in three US dollar stablecoins and seven local currencies. The
facilitator pays the gas to settle; funds go straight to the merchant. We
hold nothing." — https://x402.celo.org/

- Frontend/dashboard: `https://x402.celo.org`
- Mainnet facilitator API: `https://api.x402.celo.org`
- Testnet facilitator API: `https://api.x402.sepolia.celo.org`
- Networks: mainnet CAIP-2 `eip155:42220`; Sepolia testnet `eip155:11142220`.
- Scheme: `exact` (fixed price per request), standard x402 EVM scheme.
- Install the skill: `npx skills add https://x402.celo.org/skill.md`
  — https://x402.celo.org/skill.md

## Assets (authoritative table, skill.md)

| Asset | Network | Address | EIP-712 `extra.name` / `version` | Decimals | Transfer | Status |
|---|---|---|---|---|---|---|
| USDC | Mainnet | `0xcebA9300f2b948710d2653dD7B07f33A8B32118C` | USDC / 2 | 6 | eip3009 | enabled |
| USDT | Mainnet | `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` | Tether USD / 1 | 6 | eip3009 | enabled |
| USAT | Mainnet | `0xD2ab3C9A02DBBAB236BfEC45D1d755DF4267F771` | Tether America USD / 1 | 6 | eip3009 | enabled |
| USDC | Sepolia | `0x01C5C0122039549AD1493B8220cABEdD739BC44E` | USDC / 2 | 6 | eip3009 | enabled |
| wARS | Mainnet | `0x0DC4F92879B7670e5f4e4e6e3c801D229129D90D` | Peso Argentino / 1 | 18 | permit2 | enabled |
| wBRL | Mainnet | `0xD76f5Faf6888e24D9F04Bf92a0c8B921FE4390e0` | Real Brasileño / 1 | 18 | permit2 | enabled |
| wMXN | Mainnet | `0x337E7456B420bD3481e7FA61fA9850343d610d34` | Peso Mexicano / 1 | 18 | permit2 | enabled |
| wCOP | Mainnet | `0x8a1D45e102e886510e891d2Ec656a708991e2D76` | Peso Colombiano / 1 | 18 | permit2 | enabled |
| wPEN | Mainnet | `0x4F34c8b3b5FB6D98Da888F0feA543d4d9C9F2eBE` | Sol Peruano / 1 | 18 | permit2 | enabled |
| wCLP | Mainnet | `0x61D450a098b6a7f69fC4b98CE68198fe59768651` | Peso Chileno / 1 | 18 | permit2 | enabled |
| cNGN | Mainnet | `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` | cNGN / 1 | 6 | permit2 | enabled |

Notes from the skill: `extra.name` is the EIP-712 domain name, NOT the symbol
(USDT signs as "Tether USD"); USDT/USAT expose no `version()` on-chain and
`eip712Domain()` reverts on every token above — the table is the only source.
**Trap:** USDT and USAT each have an 18-decimal fee-currency adapter with the
same `name()`/`symbol()` as the real token
(`0x0E2A3e05bc9A16F5292A6170456A710cb89C6f72`,
`0x0357EE22278c922e1D36cFe6b899269b161880C4`) — quoting against one is a 10^12
error; use the table addresses and check `decimals()` is 6. Amounts are
strings in the token's own base units. — https://x402.celo.org/skill.md

Permit2 assets need `assetTransferMethod: "permit2"` in `extra` plus the
`extensions.eip2612GasSponsoring` block on the route, or first-time wallets get
`412 permit2_allowance_required`. **cNGN is the exception: Permit2, 6
decimals, no EIP-2612** — no gas-sponsoring extension; a first-time cNGN payer
must send `approve(Permit2, amount)` on-chain themselves and pays that gas.
Permit2: `0x000000000022D473030F116dDEE9F6B43aC78BA3`.

## Seller flow (what this build needs)

- Packages (v2 scoped, NOT legacy `x402-express`/`x402-fetch`):
  `npm i @x402/hono @x402/core @x402/evm viem` (seller),
  `npm i @x402/fetch @x402/evm viem` (buyer). Verified against `@x402/*@2.23`.
- `payTo` is the seller's own wallet — funds move buyer → `payTo` directly
  inside the token contract; the facilitator never holds funds. This build's
  seller PayTo: `0x4E9D977f5c38ed3725Cd3eE2Ccd9653d9c52ec37`
  (`wallets/seller-x402.key`).
- Never use a bare dollar price (`price: "$0.01"`) on Celo — it silently
  resolves to USDC. Always pass the explicit
  `{ amount, asset, extra: { name, version } }` price object.
- Runtime: client → 402 → signs EIP-3009 (or Permit2) → retries with
  `X-PAYMENT` → middleware `/verify` then `/settle` (with `X-API-Key`) →
  facilitator submits the transfer, pays gas, returns once mined with one
  confirmation (~1.6 s p50; typical request 2–3.5 s end to end). Success returns
  `X-PAYMENT-RESPONSE` with settlement details. — skill.md
- Buyer spend controls: stock client caps default assets (USDC/USDT/USAT) at
  `"$1"` per payment (`DEFAULT_MAX_AMOUNT_PER_PAYMENT`); Permit2 assets are
  NOT in the default table and need an explicit `spendControls.allowedAssets`
  opt-in with an atomic per-payment cap. Do not use `spendControls: false`.

## API key + pricing (Jason-only step)

- **The human — not the agent — must get the key:** open
  https://x402.celo.org, connect an EVM wallet, click **Create API key**,
  sign the message (no gas). "Sign in with GitHub" gets the mainnet free
  credits; "Skip" gives testnet free credits alone, and GitHub cannot be added
  later. Key looks like `x402_...`, shown once; provide as `X402_API_KEY`.
  "The agent's job begins after `X402_API_KEY` is set. If it is missing, stop
  and ask the human." — skill.md
- New accounts: **1,000 credits on testnet, up to 100 on mainnet** (free grant
  may require GitHub sign-in, one per GitHub account). One free credit covers
  one settlement. After that: gas at cost + 0.3% of the payment value (gas only
  when the asset has no USD price), from a prepaid balance topped up in USDC /
  USD₮ / USA₮, dollar for dollar. Deposits are final (cannot be withdrawn).
  Failed settlements are refunded in full. Settlements capped per account per
  day; paid accounts on a higher tier. — landing page + skill.md
- Live capabilities check: `curl https://api.x402.sepolia.celo.org/supported`
  (and `https://api.x402.celo.org/supported` on mainnet).

## Loops relevance

"x402 payments do not carry tags yet: register your PayTo address at sign-up
instead." — `resources/loops/page.md`. Seller prep for this build: PayTo
address generated (above); registration NOT done (needs Jason's wallet
sign-in on the dashboard + API key). No real funds involved in prep.
