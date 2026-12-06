# Textile FX — digest

Fetched 2026-12-06 23:47–23:48 WAT. All facts cite their source.

## Sources

- https://fx-docs.textilecredit.com/ (docs home; live docs host is
  https://docs.textilecredit.com/)
- https://docs.textilecredit.com/api/v2 (RFQ overview)
- https://docs.textilecredit.com/api/v2/authentication.html (API key / proof of control)
- https://docs.textilecredit.com/testnet.html
- https://app.textilecredit.com/
- Earlier pull: `resources/textile/textile-docs.md` (22:09 WAT)

## What it is

Non-custodial on-chain FX rail. "It swaps local-currency and asset-backed
stablecoins — cNGN, wARS, wBRL, BRS and BRLA, wMXN, wCOP and COPM, IDRX, ZARU
and ZARP, AUDD and AUDX, MYRC, JPYdf, nTZS, VGBP, VCHF, TESOURO, XAUt and XAUE
and tokenized NVDA — against USD stablecoins such as USDT, USDC and USDG.
Each swap solicits a firm quote for your size and settles in a single
transaction." — https://app.textilecredit.com/
"Textile never holds your funds or keys. Settlement runs through Uniswap's
audited limit-order contracts." — https://app.textilecredit.com/

Celo (42220) pairs (from the app FAQ): cNGN/USDT, wARS/USDT, wBRL/USDT,
wMXN/USDT, wCOP/USDT, COPM/USDT, IDRX/USDT, VGBP/USDT, VCHF/USDT, GD/USDT,
cNGN/GD, USAT/USDT, USDC/USDT, CELO/USDT, WETH/USDT. "Every pair trades both
ways." — https://app.textilecredit.com/

## RFQ API v2

Base URL: `https://api.textilecredit.com/v2`. OpenAPI at `GET /v2/openapi.json`,
no credential needed. — https://docs.textilecredit.com/api/v2

Endpoints:

| Call | Meaning |
|---|---|
| `POST /v2/rfq/preview` | Indicative price while the user types. Free, unlocked. |
| `GET /v2/rfq/levels` | Per-pair price ladder for aggregators. Free, unlocked. |
| `POST /v2/rfq/request` | Firm quote (signed orders + calldata), or `no_quote`. Keyless callers sign a challenge proving control of the taker; with an API key, just send the key. Makers solicited, block up to ~750 ms. You sign + broadcast `transactions.swap` with your own wallet. |
| `POST /v2/rfq/{id}/submit` | Tell Textile the tx hash. |
| `GET /v2/rfq/{id}` | Status, and settled amounts once it fills. |
| `POST /v2/rfq/{id}/cancel` | Give a quote back you decided not to take. |

Rules:

- **All-or-nothing.** A quote covers the whole amount; no partial fill. If
  makers together can't cover the full size you get `no_quote`. Several makers
  can be bundled into one quote (one `executeBatch`).
- **Firm quote TTL 60 seconds by default.** "Execute inside that window or ask
  for a new one. Nothing auto-refreshes."
- **Exact-output is native.** Ask for a `buyAmount`, makers price the sell side.
- **Quote bound to one wallet.** Only the named `taker` can fill it.
- **4 outstanding RFQs at a time**; over the cap you get `429 rate_limited`
  with `details.reason: outstanding_rfq_cap`.
- Amounts are strings in atomic units; rates are RAY-scaled (1e27) strings.
- Client timeout: set above ~75 s (worst case the server holds a request ~70 s).
  — https://docs.textilecredit.com/api/v2

## Authentication: API key vs proof of control

- "The RFQ endpoints don't need a login. A firm quote is signed to a single
  `taker` address and only that wallet can execute it on chain, so you need a
  **wallet**, not a credential." — https://docs.textilecredit.com/api/v2/authentication.html
- **API key:** a partner credential created in the app. "An API key replaces
  the wallet signature. Send `Authorization: Bearer <key>` and you never sign
  `TakerControl` and never send `takerProof`." It adds webhooks and your own
  rate-limit budget. How to get one: the docs page for key creation is reached
  from the app (wallet sign-in in the app); the task-listed path
  `/api/how-to-get-an-api-key.html` was NOT fetched as a separate page — the
  authentication page above is the fetched authority. Recorded as: key creation
  = in-app, wallet sign-in; exact subpage UNVERIFIED.
- **Proof of control (keyless):** `takerProof` = signature by the taker wallet
  over EIP-712 `TakerControl { taker, chainId, nonce, issuedAt }`, domain
  `{ name: "Textile Taker Control", version: "1", chainId }` (or the
  `Textile Proof of Funds` v2 variant, or `eip191` text for hardware wallets).
  `issuedAt` within 60 s of Textile's clock (5 min for eip191). "You only sign
  once per session: after the first proof verifies, requests for that wallet +
  chain go out without `takerProof` for about 12 hours" (the grant; bound to
  the caller that proved it). "Don't track the window client-side. Send the
  request unsigned; if the grant has lapsed you get `401`."
  — https://docs.textilecredit.com/api/v2/authentication.html
- This matches the build plan: the throwaway taker key
  (`wallets/taker.key`, `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd`) signs
  proof-of-control at run time; the firm quote is then executed by the
  Altana-scoped close.

## Testnet

- Sandbox on **two testnets only: BSC testnet (97, cNGN ↔ USDT) and Base
  Sepolia (84532, ZARU ↔ USDC, nTZS ↔ USDC)**. Taker fee 5 bps. RFQ size floor
  ~$0.01 notional (mainnet $1 corridor floor scaled down).
  — https://docs.textilecredit.com/testnet.html
- **There is NO Celo Sepolia testnet corridor.** "A test key works on chain 97
  and chain 84532, nowhere else. … Point a `tx_test_…` key at Sepolia, Celo
  Sepolia or any other testnet and you get a `400` saying that chain has no FX
  settlement contract." Test and live keys are isolated; a test integration can
  never touch real funds. — https://docs.textilecredit.com/testnet.html
- Test tokens need a person in a browser (cNGN faucet has a captcha; BNB faucet
  pays only a wallet holding 0.002 BNB on BSC mainnet, once per 24h).
  — https://docs.textilecredit.com/testnet.html
- Implication for this build: Textile flow testing on Celo happens on the Anvil
  fork against the mainnet reactor (read-only verification done) or not at all;
  the BSC-testnet sandbox cannot exercise the Celo USDT→cNGN corridor.

## Live RFQ evidence (already recorded, Phase 0)

RFQ preview 100 USDT → 146,246.46 cNGN at 1,462.46 cNGN/USDT, HTTP 200, levels
endpoint ~25,027 USDT depth, verified 2026-12-06 22:39 WAT (indicative only —
firm quote needs taker wallet + proof-of-control). See the plan's Decision
record and `resources/textile/textile-docs.md`.

## Loops relevance

Track 1 (Stablecoin Corridors) requires "at least one tagged Textile FX
conversion on Celo mainnet in a listed corridor, used in the product flow"
and "payments in a local stablecoin reach a recipient outside the team".
For Textile FX: "request quotes with your wallet (no API key needed) and
append your tag to `transactions.swap.data` before you send it; if you use a
Textile API key, leave `includeAttribution` off so your tag is the only one."
— `resources/loops/page.md`.
