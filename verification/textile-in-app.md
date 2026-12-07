# Textile FX in the app — verification record

Date: 2026-12-07. App: `ui/app/` (Vite + React + wagmi/viem, Celo mainnet).
Deal loop is now Create → Prove → Quote → Accept → **Convert (Textile FX)** → Fund → Close.

## What was built

**Convert leg** (`ui/app/src/pages/NewDeal.tsx`, after Accept, before Fund).
The lender's connected wallet is the taker: it holds the USDT, signs
proof-of-control, requests the firm quote, approves the reactor, swaps,
and receives the cNGN that funds the settlement. The leg follows the
app's existing patterns: TxRunner (simulate, then sign one step at a
time), shaped-dot status pills, plain-words errors, no key held by the
app. A clearly-labelled skip ("Already hold the cNGN — skip
conversion") preserves the old funding path and records the skip on the
deal. `ui/app/src/lib/textile.ts` is the leg's module; `ui/app/src/lib/deals.ts`
records `rfqId`, `swapTx`, and status `"converted"`.

- **Indicative rate, live.** `previewQuote` POSTs `/rfq/preview`
  (no taker, no key) and shows `1 USDT ≈ X cNGN` with the fee, plus
  the taker's USDT / cNGN / CELO balances read live.
- **Firm quote, two paths.** Live: the wallet signs EIP-712
  `TakerControl { taker, chainId, nonce, issuedAt }`, domain
  `{ name: "Textile Taker Control", version: "1", chainId: 42220 }`
  (fresh random 32-byte nonce per request, `issuedAt = Date.now()`),
  then `POST /rfq/request`. Pasted: the firm-quote JSON from the repo
  script (`scripts/firm-quote-and-swap-mainnet.cjs`). Both paths go
  through `validateFirmQuote` before anything is built: taker matches
  the connected wallet, sell amount equals the deal's amountIn, buy
  amount > 0, takerPays in range, firm rate within 2× of the
  indicative rate, reactor = spender = swap target = Textile
  LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`,
  approval (if any) targets USDT, swap value is 0, and the quote's own
  `expiresAt` leaves > 10 s of life. A lapsed quote is never executed.
- **Swap, two transactions, both tagged.** Approval first
  (`approvalActionsFor`: sufficient allowance → none; zero → approve;
  nonzero-but-short → reset to 0, then approve — USDT rejects
  approve(nonzero → nonzero)), then the reactor `executeBatch` swap.
  Both are separate TxRunners so each runner's steps stay stable while
  it runs; each step simulates before the wallet is asked, and the swap
  step re-checks the quote clock in both simulate and send. Every send
  carries the ERC-8021 suffix via viem `dataSuffix`
  (`TEXTILE_TAG_SUFFIX`, byte-identical to the canonical
  `src/attribution/tagged-client.cjs` `DATA_SUFFIX` — tested).
- **Received cNGN verified on chain.** After the swap confirms, the
  taker's cNGN balance is re-read and must have risen by exactly
  `buyAmount`; the read is retried (bounded, 5× 6 s) because Forno
  reads have gone stale before. A mismatch fails the leg with an
  explicit "do not fund" message. `submitSwap` / `fetchQuoteStatus`
  are best-effort only — the on-chain balance is the truth.
- **Funding model preserved.** The settlement is funded with exactly
  the advance in cNGN, as in the recorded run (funding tx
  `0x143b901c…`, block 84728632); the taker's leftover USDT stays in
  the taker wallet and `close()` returns 0 USDT. See
  `src/contracts/FUNDING_MODEL.md`.

## Findings while building (all fixed, all tested)

1. **CORS blocks direct browser calls.** Verified 2026-12-07:
   `OPTIONS https://api.textilecredit.com/v2/rfq/preview` with
   `Origin: https://etvjay.github.io` → 404, no CORS headers; a live
   preview POST → HTTP 200 with a valid preview body and no
   `Access-Control-Allow-Origin`. The published static site therefore
   cannot call the API from the browser at all. The app calls the
   same-origin `/textile` path; in dev and `vite preview` a middleware
   in `ui/app/vite.config.ts` forwards it to the live API, and on the
   published site the app takes a pasted firm quote instead.
2. **Vite's built-in http-proxy does not work on this network.**
   Its direct TLS dial to `api.textilecredit.com` fails with `EPROTO
   wrong version number` — it ignores the egress proxy. The middleware
   uses `globalThis.fetch` (undici), which honours the proxy env vars,
   and works (verified live through `vite preview`: 1 USDT →
   1,469,059,849 raw cNGN).
3. **Parser/shape mismatch (real bug).** `parseFirmQuote` accepted
   only the API's nested shape (`{ quote, transactions }`), but the
   repo script writes a flat record
   (`verification/mainnet-firm-quote.json`) — which is what the paste
   path takes. Pasting the script's own JSON would have been rejected.
   The parser now accepts both shapes (rfqId/claimToken at the
   envelope level, amounts inside `quote` or at top level), matching
   `src/payout/textile.cjs` exactly.
4. **Silent paste with no wallet (real bug).** `usePastedFirm` /
   `acceptFirmQuote` returned silently when no wallet was connected,
   so the click did nothing. Both now set a plain-words error:
   the quote is bound to one taker wallet and must be checked against
   the connected one.
5. **Validation gap found by the compiler.** `validateFirmQuote`
   parsed the quote's `spender` but never checked it; it now requires
   spender = the reactor.

## What works (verified)

- `npm run build` (tsc + vite): green. `ui/shared/scripts/check-tokens.mjs`: PASS (51 tokens, no colour literals outside token blocks in 24 files).
- Node tests `tests/textile-in-app.test.cjs`: **12/12 pass**, including two live tests:
  - preview parsing from the live body captured 2026-12-07
    (1 USDT → 1,469,461,452 raw cNGN, fee 199, `availableSellAmount`
    21,219,187,217); no_quote and zero-amount refused.
  - TakerControl message shape (domain, types, fresh nonce) and
    signature recovery with a throwaway test key.
  - `parseFirmQuote` on the recorded flat quote
    (`rfq_o4sbOZkhtQ9hxPu9`, 1 USDT → 1,463,719,612 raw cNGN) and on
    the nested API shape; `parseFirmQuoteJson` on the script's JSON.
  - `validateFirmQuote`: the recorded (expired) quote is refused;
    the same quote with expiry moved +2 h passes; wrong taker,
    wrong reactor, zero buy amount, wrong sell amount, and a 2×-off
    rate are all refused.
  - `approvalActionsFor`: zero → [approve]; sufficient → [];
    nonzero-but-short → [reset, approve].
  - `encodeApprove` equals the recorded approval calldata byte for
    byte; tag suffix equals the canonical `DATA_SUFFIX`.
  - Live preview from the real API (best-effort): rate in the sane
    band (1,469.06 at run time).
  - Live Forno `eth_call` simulations (best-effort, via cast):
    approval simulates to `true`; the recorded swap calldata reverts
    `SignatureExpired(1796629067)` — exactly as expected for a
    spent/filled order.
- Browser test `ui/verification/textile-in-app-browser.mjs` (Playwright,
  `vite preview` on 4173): **8/8 pass** — real browser proof (3.2 s),
  quote and accept legs advance on pasted dummy signatures, the
  indicative rate loads live through the proxy (1 USDT ≈ 1,469.16
  cNGN at run time), taker gating shown with no wallet, paste without
  a wallet explains the taker check, "Request a firm quote" disabled
  without a wallet, 0 JS page errors. Console errors are only the two
  known VM artifacts (D8 `frame-ancestors` meta notice;
  `ERR_TUNNEL_CONNECTION_FAILED` to Forno — headless Chromium on this
  VM cannot reach external HTTPS). Result JSON and screenshot in
  `ui/verification/textile-in-app-browser.json` /
  `textile-in-app-convert.png`.
- Full repo suite: 87 tests, 59–60 pass, 26–27 fail — every failure is
  pre-existing and unrelated (dead Anvil fork,
  `ECONNREFUSED 127.0.0.1:8545`, plus live Sepolia reads); zero
  failures in `textile-in-app.test.cjs`. No regression from this work.

## Limits copy

Per Jason's correction (2026-12-07): the app carries **no limits
section at all** — institutions show what works. The "Not part of
this deal" section was removed from `NewDeal.tsx` and the "What is
not wired here" / "Honest limits" section from `Home.tsx` (with its
header comment updated). Untested status lives in this record, not in
the app. (The parallel landing rework, commit `1bb3174`, stripped
limits from the landing and Help pages; the NewDeal/Home strip in this
commit completes it.)

## Still untested

- **The wallet-gated browser path.** Connecting the lender wallet in
  a browser, requesting a firm quote live, and running the approval +
  swap runners through to the post-swap balance verification has not
  been exercised in a browser — headless Chromium here has no wallet.
  The Node tests cover the same logic (parse, validate, build,
  simulate). A mock injected provider was considered and not built;
  the honest test is Jason's own browser with the lender wallet.
- **A real swap.** Textile has no Sepolia corridor, so a live swap
  test can only happen on Celo mainnet with real USDT. No swap has
  run from the app; the only swap that exists is the recorded script
  run (`0x60d1d6cf…`, block 84728191, filled). Do not claim otherwise.
- **Submit/status from the browser.** `POST /rfq/{id}/submit` and
  `GET /rfq/{id}` share the CORS limitation: they work through the
  dev/preview proxy and fail on the published site, where the leg
  falls back to the on-chain balance read. That fallback is the
  verification either way.
- **The ~12 h TakerControl grant.** The app signs a fresh proof for
  every firm-quote request, so the grant is never relied on; it has
  not been tested.
- **Pre-quote approval.** The script approves before requesting the
  quote so the approval never eats the 60 s window; the app approves
  after the quote arrives (the amount is only known then). A slow user
  can lapse the quote and must request a fresh one — the leg refuses
  lapsed quotes rather than executing them. Pre-approving the known
  amountIn before requesting is a possible follow-up, not needed for
  the wiring.

## Real-swap test plan (needs Jason's yes + funds)

1. Lender wallet holds 1 USDT + ~0.2 CELO for gas. Connect it in the
   browser at the published app (after this ships) or in local dev.
2. Create the deal (same figures as the $1 proof test), prove in the
   browser, paste the lender's Quote and the delegate's Accept
   signatures.
3. In Convert: check the live indicative rate, then "Request a firm
   quote" (one wallet signature, no cost). Confirm the firm quote
   shows the expected amounts and a live expiry.
4. Run the approval runner (1 step: approve the reactor for 1 USDT;
   2 steps if a stale nonzero allowance needs a reset first), then
   the swap runner. Watch: approval tx confirms, swap tx confirms,
   the Convert section reports the wallet's cNGN rose by exactly the
   quoted `buyAmount`.
5. Fund the settlement with exactly the advance, close, read back
   (`financed`, `usedQuote`, recipient +advance, settlement 0/0).
6. Abort and do not fund if: the quote lapses before the swap, the
   firm rate is > 2× off the indicative rate, any simulation fails,
   or the received cNGN ≠ `buyAmount` exactly. A lapsed quote means
   request a fresh one — never execute a lapsed quote.
7. Record the run the same way as the recorded run (quote JSON, swap
   tx, close tx, blocks, read-back) before any further step.

## Files

- `ui/app/src/lib/textile.ts` (new) — RFQ client, TakerControl,
  parse/validate, approval actions, submit/status.
- `ui/app/src/pages/NewDeal.tsx` — Convert leg, fund re-gated on it,
  limits section removed.
- `ui/app/src/pages/Home.tsx` — limits section removed, header
  comment updated.
- `ui/app/src/lib/chain.ts` — `allowance` added to `ERC20_ABI`.
- `ui/app/src/lib/deals.ts` — `rfqId`, `swapTx`, status `"converted"`.
- `ui/app/vite.config.ts` — fetch-based `/textile` middleware
  (dev + preview); vite http-proxy blocks removed.
- `tests/textile-in-app.test.cjs` (new) — 12 Node tests.
- `ui/verification/textile-in-app-browser.mjs` (new) — 8 browser checks.
- `ui/verification/textile-in-app-browser.json`, `textile-in-app-convert.png` — browser evidence.
