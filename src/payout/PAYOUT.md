# Textile FX payout — USDT -> cNGN (Phase 4, Task 4.2)

Code: `src/payout/textile.cjs` — `previewQuote()`, `getFirmQuote()`,
`executeSwap()`, `executePayout()`. The ERC-8021 tag helpers
(`appendAttributionTag()` / `decodeAttributionTag()` / `erc8021Suffix()` /
`tagCalldata()` / `decodeTag()` / `codeFromRepo()`) now live canonically in
`src/attribution/tag.cjs` (Task 4.3); `textile.cjs` only requires and
re-exports them. (Review M-3, 2026-12-07 01:03 WAT.)
Tests: `tests/payout.test.cjs` (11 pass; run `node --test tests/payout.test.cjs`).

Local Anvil fork only; no mainnet broadcast, no real funds. Textile has NO
Celo Sepolia corridor (only BSC 97 + Base Sepolia 84532) — no Sepolia
Textile leg was attempted.

## What was built

| Function | What it does |
|---|---|
| `previewQuote(amountUSDT)` | Live read-only RFQ v2 preview (`POST /v2/rfq/preview`, no key, no taker). Returns `{status, sellAmount, buyAmount, feeAmount, takerPays, rateRay, rateCngnPerUsdt, availableSellAmount, raw}`. Throws on `no_quote` / HTTP error. |
| `getFirmQuote(amountUSDT, {taker, takerProof, apiKey})` | Firm quote (`POST /v2/rfq/request`, 75 s timeout). **Refuses loudly without a taker + proof-of-control (or API key)** — see "Firm quote: BLOCKED" below. Returns `{rfqId, claimToken, status, sellAmount, buyAmount, feeAmount, takerPays, rateRay, rateCngnPerUsdt, expiresAt, orderDeadline, reactor, spender, taker, takerSignature, orders, transactions, raw}`. `includeAttribution` is left off so the appended ERC-8021 tag is the only one. |
| `executeSwap(quote, {executor})` | Validates the quote (present, not lapsed), appends the ERC-8021 tag to `transactions.swap.data`, hands `{to, data, value, chainId}` to the executor (the live session-key sender). Refuses without a firm quote, on a lapsed quote, and without an executor. |
| `executePayout({rpcUrl, settlement, lenderPrivateKey, terms, lenderSignature, agentSignature, proof})` | Settles via Task 4.1 `close()`: exactly `advance` cNGN to the recipient + the contract's whole USDT balance (the unspent excess) back to the lender. Refuses a lapsed quote before touching the chain; simulates `close()` first so an on-chain revert (Denied, WrongLenderSignature, AcceptNotCurrentDelegate, ...) surfaces with its reason and no state changes; returns `{txHash, blockNumber}`. |
| `erc8021Suffix(code)` / `appendAttributionTag(data)` / `decodeAttributionTag(data)` | ERC-8021 Schema 0 suffix: `[code ASCII][codesLength:1][schemaId 0x00][marker 0x8021 x8]`. Append refuses an already-tagged payload (indexers read only the last tag). |

Constants: chain 42220; USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`;
cNGN `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f`; LimitOrderReactor
`0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`; bound settlement
`0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94`; provisional ERC-8021 tag
`celo_6da5a2dee2e2` (17 ASCII chars; suffix
`0x63656c6f5f366461356132646565326532110080218021802180218021802180218021`).
Both tokens are 6 decimals. Taker fee on Celo: 2 bps, baked into the rate.

## Live RFQ preview evidence (read-only, exact API response)

`POST https://api.textilecredit.com/v2/rfq/preview`,
`{"chainId":42220,"sellToken":"0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e","buyToken":"0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f","sellAmount":"100000000"}`,
2026-12-07 00:41:58 UTC:

```json
{"data":{"status":"preview","sellAmount":"100000000","buyAmount":"146355108009","feeAmount":"19996","takerPays":"100000000","rateRay":"683133000003333009736633","routing":{"preferenceApplied":false,"restrictionApplied":false,"fallbackUsed":false,"targetMakerWallets":[],"preferredQuotesReceived":0,"openMarketQuotesReceived":0},"availableSellAmount":"24871388409"}}
```

- 100 USDT -> **146,355.108009 cNGN** (both legs 6 decimals), rate
  **1,463.55108009 cNGN/USDT**. `rateRay` 683133000003333009736633 is the
  sell-per-buy ray (100,000,000 / 146,355,108,009 x 1e27) — consistent.
- Fee **19,996 raw = 0.019996 USDT** (~2 bps; exact 2 bps would be 20,000).
- `takerPays` = 100,000,000 = the full sell amount.
- Maker depth at this size: `availableSellAmount` 24,871,388,409 raw
  (~24,871.39 USDT).
- **Expiry: none.** A preview carries no `expiresAt` — it is indicative
  only, not a promise; the firm quote TTL is 60 s by default. Do not treat
  a preview rate as executable.
- Re-check 00:48:47 UTC: buyAmount 146,326,191,187, rate 1,463.26191187,
  same fee 19,996, depth 24,687,960,695 — the live rate moves; the preview
  is a snapshot, not a lock.
- Below the $1 corridor floor (`sellAmount: "1"`): the API answers
  `{"status":"no_quote","reason":"no_valid_quote"}` (HTTP 200).
- 1 USDT preview, 2026-12-07 ~03:35 UTC (04:35 WAT): sellAmount 1,000,000
  → buyAmount 1,463,462,509 raw = **1,463.462509 cNGN**, fee 199 raw =
  0.000199 USDT, rate **1,463.462509 cNGN/USDT**. **RUN SIZE** (Jason's yes
  2026-12-07 04:36 WAT): the funded run converts 1 USDT; advance = the
  firm-quote cNGN for 1 USDT (≈1,463.46 at this preview), face = advance /
  0.8 (≈1,829.33 cNGN). Above the $1 corridor floor (sellAmount 1 raw →
  no_quote).

## Firm quote: BLOCKED (Jason-only)

No firm quote was attempted and none exists. `getFirmQuote()` without a
taker wallet + proof-of-control (or a Textile partner API key) throws:

> `FIRM_QUOTE_BLOCKED: a firm quote needs the taker wallet holding USDT
> plus the ~12h proof-of-control taker signature (or a Textile partner API
> key). No taker wallet/signature was supplied, and no firm quote is
> attempted unfunded. Jason-only at run time: fund the taker wallet with
> USDT and sign Textile Proof of Funds, then retry with
> { taker, takerProof }.`

Why: a firm request locks real maker inventory for the named taker and the
venue checks that wallet holds the sell token (proof of funds). The taker
wallet is `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd`
(`wallets/taker.key`, unfunded, Jason-only). The firm-quote request/response
parsing is implemented and unit-tested against a stubbed RFQ response
(`tests/payout.test.cjs`, "parses a firm quote from a stubbed RFQ
response"), but the live firm path is UNVERIFIED until a funded taker
signs. To run live (Jason-only): fund the taker wallet with USDT (+ CELO
for gas), sign Textile Proof of Funds, then call `getFirmQuote(amount,
{ taker, takerProof })` and execute within the 60 s quote TTL.

## Fork execution vs simulation — read this before trusting the fork run

- **NOT executed on the fork: the Textile swap.** There is no live firm
  quote (BLOCKED above) and no live Altana session (DESIGNED-ONLY, Task
  3.1 — the live grant is BLOCKED, relay `insufficient_funds`, needs
  ~22.76 CELO, has 0), so no LimitOrderReactor swap ran anywhere in this
  task. `executeSwap()` refuses without a firm quote and without an
  executor; the tag-append is proven only against an injected executor
  (labelled simulated in the tests). The fork run below proves the
  close-side settlement given converted balances, not the swap.
- **EXECUTED on the fork: the close-side settlement.** The settlement was
  funded with converted cNGN + unspent USDT only, and `close()` settled
  it on the Anvil fork (PID 1817, block 84,700,592). Full-flow test:
  `tests/payout.test.cjs`, "full-flow close on the fork settles the
  funding-model gate".
- **SIMULATED (stubbed): the firm-quote parse and the swap send.** The
  stubbed-RFQ test proves parsing/expiry handling; the injected-executor
  test proves the tag is appended before sending. Neither proves a live
  quote or a live swap.

## Funding-model gate evidence (on-chain, fork)

Economics (src/contracts/FUNDING_MODEL.md): `amountIn` 100 USDT, advance
160 cNGN = 80% of face 200 cNGN. The settlement was funded with 170 cNGN
converted + 25 USDT unspent excess; the 75 USDT spent on the conversion is
absent by construction (the Textile swap that would spend it did not run —
see above). Correction (review I-1, 2026-12-07 00:54 WAT): the funding does
NOT mirror the conversion outcome the preview prices — the fixture is
75 USDT spent → 170 cNGN, while the live preview prices 100 USDT →
~146,355 cNGN at 1,463.55 cNGN/USDT with a ~0.02 USDT fee. The fork funding
is a fixture sized to exercise the funding-model gate (exact advance +
excess return), not a conversion at the preview rate.

Close tx: `0x66c229505b3efe6cc0f8231b9b9f2813ecaf31dede52ce12e9c83e4566f6d364`,
block 84,700,592. `Financed` event: tag
`0x1e119f67dd92c876bb181e7b93f20e62af8e71f3c2f39b0f5114a0820e030d00`,
quote
`0x2f6fa786fbc65f4eeb4464eb6e4dc055b0dbe975d44831a2d067b00a8b3c62f1`,
recipient `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` (configured payout,
Anvil account 2 — TEST account), advance 160,000,000. Verified
independently with `cast logs` after the test run.

After the close (asserted in-test, all three gate conditions hold):
- recipient cNGN gain = exactly **160,000,000** (the advance, no more);
- lender USDT gain = **25,000,000** = `amountIn` 100,000,000 minus the
  75,000,000 spent — NOT the full `amountIn` (an over-refund would have
  been a funding-model violation; the test asserts the gain is strictly
  less than `amountIn`);
- contract USDT balance after the close = **0** (whole balance swept).

Note: the fork settlement (`0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94`,
the Task 3.2 bound deployment) currently holds 170,000,000 cNGN +
25,000,000 USDT. That is the RECIPIENT-DEV refusal test's setup funding (it re-funds
to absolute balances, then the close is refused, so nothing moved) — not
a payout. Re-running the suite re-funds to absolute balances each time.

## Recipient

The named, consented, independent recipient is **still TBD**. The fork
close pays the deployment's configured payout, Anvil account 2
(`0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`) — a fork TEST account, NOT
an independent recipient and NOT RECIPIENT-DEV. `close()` enforces the
recipient on-chain (`t.recipient != config.payout` reverts `Denied`); a
counted payout to the independent recipient needs a redeploy with payout
set to that recipient.

RECIPIENT-DEV (`0xC933D26230F9D2124b315b037c71d7DC7271EFBF`) is a TEST/DEV
address only. The refusal test proves `close()` will NOT pay it on this
deployment: `executePayout` with recipient RECIPIENT-DEV reverts
(`Denied`, surfaced by the pre-send simulation) and its cNGN balance is
unchanged by the refusal — the test asserts a zero DELTA, not an absolute
zero (corrected 2026-12-07 01:45 WAT per final-branch review M-2: later
Task 5.1 runs legitimately paid it 160,000,000 cNGN per run, 1.28B
cumulative per the LEDGER, so the absolute balance is not 0). No payout to
RECIPIENT-DEV is presented anywhere as an independent-recipient payout.

## Replay key: the circuit tag, not the nonce

`close()` consumes the circuit tag (Poseidon over issuer + invoiceId) on a
successful close. A second close with the same invoiceId reverts
`TagAlreadyFinanced` on the persistent fork, even with a fresh quote nonce —
the tag is the replay key. The fork full-flow test therefore uses a fresh
invoiceId per run (`1029384756n + Date.now()` ms, commit `42c34a4`); any
future fork test reusing the fixture invoiceId against this deployment hits
the same revert. (Review M-2, 2026-12-07 00:54 WAT.)

## Session (Task 3.1)

DESIGNED-ONLY. No live grant exists; the live grant/revoke paths are
UNVERIFIED until a funded mainnet grant. Nothing in this task grants a
session, executes as the session key, or claims one did. The spend cap
(exactly the advance, per token per day) bounds what a session key may
move; it does not enforce the only-unspent-USDT forwarding — the
full-flow test above is the gate for the forwarding itself.

## What is NOT done (explicit)

- No firm quote obtained (BLOCKED, Jason-only — see above).
- No LimitOrderReactor swap executed live or on the fork (no firm quote,
  no live session).
- No payout to the named independent recipient (TBD; needs a redeploy
  with payout set to that recipient).
- No mainnet broadcast, no real funds, no Sepolia Textile leg (no Celo
  Sepolia corridor exists).
- The live firm-quote + live session swap path (`getFirmQuote` with a
  funded taker, `executeSwap` with a live session executor) is
  implemented but UNVERIFIED end to end until a funded run.
