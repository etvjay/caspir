# Textile FX docs

- **Source URLs:**
  - https://fx-docs.textilecredit.com (landing / "What is Textile FX?")
  - https://docs.textilecredit.com/api/v2/ (Textile FX API v2 · RFQ overview)
- **Fetched:** 2026-12-06 22:09 WAT (pages crawled 2026-12-06 21:09 UTC)
- **App URL:** https://app.textilecredit.com
- **API base URL:** https://api.textilecredit.com/v2
- **Saved by:** Task B, Celo documentation resources pull

---

## Part 1 — What is Textile FX? (fx-docs.textilecredit.com)

Textile FX is an instant FX rail for stablecoins. It moves value between non-USD assets (cNGN, wARS, wBRL, ZARU, ZARP, IDRX, AUDD, MYRC, JPYdf, VGBP, VCHF, TESOURO, XAUt and the other live corridor tokens below) and USD stablecoins (USDT, USDC and USDG), fully on-chain.

Moving money between a currency and dollars is normally slow and expensive. Correspondent banks, OTC desks, multi-day settlement. Textile FX replaces that with request-for-quote per corridor. You name a size, makers price it, and the swap clears in a single on-chain transaction.

Live corridors today:

| Chain | Corridors |
| --- | --- |
| BNB Smart Chain (56) | cNGN ↔ USDT |
| Ethereum (1) | cNGN ↔ USDT, wBRL ↔ USDT, BRS ↔ USDT, AUDD ↔ USDT, AUDX ↔ USDT, MYRC ↔ USDT, ZARP ↔ USDT, ZARU ↔ USDT, JPYdf ↔ USDC, XAUt ↔ USDT, XAUE ↔ XAUt, WETH ↔ USDT |
| Base (8453) | cNGN ↔ USDC, ZARU ↔ USDC, ZARP ↔ USDC, nTZS ↔ USDC, TESOURO ↔ USDC |
| Celo (42220) | cNGN ↔ USDT, wARS ↔ USDT, wBRL ↔ USDT, wMXN ↔ USDT, wCOP ↔ USDT, COPM ↔ USDT, IDRX ↔ USDT, VGBP ↔ USDT, VCHF ↔ USDT, G$ ↔ USDT, cNGN ↔ G$, USAT ↔ USDT, USDC ↔ USDT, CELO ↔ USDT, WETH ↔ USDT |
| Polygon (137) | BRLA ↔ USDT, TESOURO ↔ USDT |
| Robinhood Chain (4663) | NVDA ↔ USDG |

## Two ways to use it

**Traders** swap one stablecoin for the other at a firm quote for the size they typed. Or name your own rate with a limit order and wait for a maker to take it. See the trader guide.

**Fillers** are bot operators who answer those quote requests. They price both sides of a corridor, traders execute against their quotes, and they earn the spread they set. See the filler guide.

## Why it is different

**Instant.** Value lands in your wallet in the same transaction you submit. No waiting on a counterparty.

**Transparent.** Every rate and fee is on-chain and verifiable. The effective rate, fee included, is shown before you commit.

**Open.** Anyone with a wallet can trade. Filling is open at the contract level, and the filler program is onboarding operators now.

## Where to start

| You want to | Go to |
| --- | --- |
| Convert a live corridor asset to USDT or USDC (or back) | How to swap |
| Set your price and wait | How to place a limit order |
| Run a bot and earn the spread | How to become a filler |
| Understand the mechanics first | How it works |
| Evaluate the technology | Protocol overview |

The app lives at app.textilecredit.com.

## Not the other Textile

Textile FX isn't Textile at textile.io, the decentralized data company behind Tableland and Basin that merged with 3Box Labs in February 2025. Same name, different company. We're not affiliated with them and weren't part of that merger.

---

## Part 2 — Textile FX API v2 · RFQ (docs.textilecredit.com/api/v2/)

You name a pair, an exact size, and the wallet that will settle. Textile asks the market makers online on that corridor to price that size, then returns one firm quote you can execute. By default that is every maker on the corridor; preferred or restricted wallets narrow who is asked. If nobody covers the full amount, you get a clear no-quote.

The public Swap page uses the same request. Any partner API key reaches it.

```
POST /v2/rfq/preview       → indicative price while the user types. Free, unlocked.
GET  /v2/rfq/levels        → per-pair price ladder for aggregators. Free, unlocked.
POST /v2/rfq/request       → keyless callers sign a short challenge proving they
                             control the taker; with an API key, just send the key.
                             We solicit makers and block for up to ~750ms
                             ← a firm quote (signed orders + calldata), or no_quote
      you sign + broadcast transactions.swap with your own wallet
POST /v2/rfq/{id}/submit   → tell us the tx hash
GET  /v2/rfq/{id}          → status, and the settled amounts once it fills
POST /v2/rfq/{id}/cancel   → give a quote back you decided not to take
```

IMPORTANT — **An API key replaces the wallet signature.** Send `Authorization: Bearer <key>` and you never sign `TakerControl` and never send `takerProof`. The challenge exists for callers with no credential, like the connect-only swap page. See Proof of control.

Non-custodial throughout. We never sign, never hold funds, never touch your keys.

## What makes it different

- **All-or-nothing.** A quote covers your whole amount. There is no partial fill: if makers together can't do the full size, you get `no_quote` rather than a smaller trade. When no single maker can cover you, Textile bundles several into one quote (one `executeBatch`).
- **The price is held, briefly.** A firm quote is a real signed order with a hard expiry, 60 seconds by default. Execute inside that window or ask for a new one. Nothing auto-refreshes.
- **Exact-output is native.** Ask for a `buyAmount` and makers price the sell side.
- **The quote is bound to one wallet.** Only the `taker` you name can fill it. Nobody can front-run or steal it, and you can't hand it to another wallet.
- **No credential required.** A wallet is enough to quote and settle, including maker steering — no key, no login. The firm request does take one wallet signature (proof of control) proving you hold the `taker` you name, because it locks real maker inventory for that wallet — one signature covers about 12 hours of requests. An API key replaces that signature and adds webhooks and a rate-limit budget of your own.

## Base URL

```
https://api.textilecredit.com/v2
```

## Timing

Per-corridor settings, not constants. Current defaults:

|  | Default | Meaning |
| --- | --- | --- |
| Reply budget | 750 ms default, up to 10 s | How long we wait for makers before answering you |
| Quote TTL | 60 s | Cap on how long a firm quote may live |
| Preferred wait | 250 ms | Head start for your preferred wallets before the rest are asked |

`POST /v2/rfq/request` normally answers inside the reply budget: 750 ms on most corridors, and up to 10 s on one quoted by a custodied signer, where a round trip to an MPC custodian is seconds rather than milliseconds.

The budget is not the whole deadline. Before the reply clock starts, the venue reads token decimals on chain, which is uncached on the first request for a corridor and budgeted 60 s. Add the reply budget and the admission grace and the worst case the server will hold a request is about **70 s**. That case is rare — the reads are cached after the first request — but it is reachable, so set your client timeout above it. **75 s** is safe everywhere. A shorter timeout does not cancel anything: the venue still solicits, the makers still sign, and you discard a firm quote that was on its way.

## Concurrency

You may hold **4 outstanding RFQs** at a time. A firm quote occupies a slot for as long as it is executable. A solicitation is a free option on a maker's inventory, so the cap covers the option's whole life, not just the request. The slot frees when the swap fills or the signed order's deadline passes. Over the cap you get `429 rate_limited` with `details.reason: outstanding_rfq_cap` and, when live quotes hold all your slots, a `retryAfterMs` telling you when the next one frees. See the outstanding-RFQ cap.

## Conventions

- **Amounts are strings** in atomic units, base-10, no decimals. `"1000000"` is 1 USDT. JSON numbers can't hold a uint256 losslessly.
- **Rates** are RAY-scaled (1e27) strings.
- **Addresses** are standard EVM addresses. Lowercase is fine; we normalize.
- **Timestamps** are ISO-8601 UTC.
- **Every response** carries an `X-Request-Id` header. Quote it when you report a problem.

## Machine-readable spec

`openapi-v2.json` describes every endpoint and schema. It's also served live at `GET /v2/openapi.json`, no credential needed.

## Next

- Authentication: the claim token, proof-of-control signing, and what an API key adds.
- RFQ endpoints: preview, request, execute, submit, status — includes a full TypeScript walkthrough.
- For aggregators: price ladder (`GET /rfq/levels`) and router-as-taker quoting.
- Webhooks: terminal events.
- Errors & limits: codes, the outstanding-RFQ cap, rate limits.

---

## Extra context from related live pages (same fetch session)

From the Celo docs "Agentic DeFi on Celo" page (docs.celo.org/build/agents/defi): Textile's FX API is the worked example. For firm FX quotes, either a Textile API key or a wallet signature. Textile's test keys work only on BNB Smart Chain testnet and Base Sepolia, not on Celo Sepolia, so FX runs on mainnet with small amounts. Live Celo corridors include cNGN, wARS, wBRL, wCOP, wMXN, IDRX, USDC, CELO and G$ against USD₮; the current list and the token addresses are in Textile's address book. Amounts are strings in base units, and rates are scaled by 1e27. Endpoints: `POST /rfq/preview` (none, indicative), `GET /rfq/levels?chainId=42220` (none, price ladder), `POST /rfq/request` (API key or wallet signature, firm quote), `POST /rfq/{id}/submit` (`claimToken` in `X-Rfq-Claim` header or the creating API key), `GET /rfq/{id}` (status and settled amounts). The response carries `rfqId`, a one-time `claimToken`, `quote.takerPays`, `quote.reactor`, `quote.expiresAt` and `transactions.swap`.

From the Textile testnet page: sandbox on BSC testnet (97, cNGN ↔ USDT) and Base Sepolia (84532, ZARU ↔ USDC, nTZS ↔ USDC), taker fee 5 bps, size floor ~$0.01 notional on testnet vs $1 on mainnet. Test keys cannot touch mainnet; live keys cannot touch testnets.

## Key takeaways (how quotes work)

- RFQ, not AMM: you name pair + exact size + taker wallet; makers price it; one firm all-or-nothing quote (or `no_quote`); 60 s TTL; bound to the named taker wallet; execute via `transactions.swap` calldata you sign and broadcast yourself.
- No API key needed to quote/settle: a wallet signature (proof of control, ~12 h validity) suffices; an API key replaces it and adds webhooks + own rate-limit budget.
- Celo corridors (42220): cNGN, wARS, wBRL, wMXN, wCOP, COPM, IDRX, VGBP, VCHF, G$, USAT, USDC, CELO, WETH ↔ USDT, plus cNGN ↔ G$.
- App: app.textilecredit.com. Testnet sandbox exists but not on Celo Sepolia.
