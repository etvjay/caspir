# Altana MAINNET session-grant fee quote — read-only

Quoted 2026-12-07 05:23:25 UTC (06:23 WAT). Script:
`scripts/quote-altana-mainnet.cjs` (committed). Raw response:
`verification/altana-mainnet-quote.json` (BigInts serialized as `"<digits>n"`).

## What was done (and what was NOT)

- Altana client for Celo mainnet (chain 42220, relay
  `https://relay.altana.network`), production wallet created
  counterfactually with the lender signer as admin — address computation
  only, no transaction.
- One call: `client.quoteGrantSession(...)`. Per the SDK
  (`node_modules/@altananetwork/sdk/dist/quoteSession.d.ts`): "The quote
  runs the same planning as grantSession... with every write replaced by
  a quote: the relay's `prepareCalls` for relayed legs, a gas estimate
  for direct registry transactions. Nothing is signed or sent."
- **No signature was requested or produced. No transaction was sent. No
  funds moved.** Lender and agent mainnet balances were 0 before the
  call (read-only `cast balance`, Forno) and are still 0 after it.
- The quote was obtained WITHOUT a funded wallet — the relay answered
  with the structured quote plus the shortfall; it did not refuse to
  answer for lack of funds.

## Quoted session design

- Wallet (counterfactual) = admin address:
  `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` (lender EOA).
- Session key: agent `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`.
- Spend cap: exactly the advance — run size 1 USDT = `1,000,000` raw
  USDT (6 decimals), per day.
- Allowlist: settlement `close()` + Textile LimitOrderReactor
  `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` + USDT `transfer` /
  `approve` ONLY. Expiry 24h.
- NOTE: the settlement address in the quoted permissions is the
  dead-fork deployment `0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94` —
  no mainnet settlement exists yet; it is replaced with the real
  mainnet deployment address at flip time. The quoted fee legs are the
  registration + session-key legs, whose cost does not depend on the
  allowlist's `to` addresses (INFERENCE — labelled as such, not a relay
  statement).

## The quote — verbatim

`complete: false`. One line, one balance (3,389 ms):

```json
line: chainId 42220, kind "account", payer 0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78,
  feeToken 0x0000000000000000000000000000000000000000 (native CELO),
  fee: ABSENT, value 10998578983595319484 wei, needed 10998578983595319484 wei,
  neededFromRelay false,
  reason: "Not enough CELO for the registration: needs about 21.997157 CELO, you have 0 CELO. Add CELO on Celo."
balance: chain 42220, CELO, 0 held vs 10998578983595319484 needed, sufficient false
```

## Breakdown — what the ~22 CELO is

The relay's own total: **~21.997157 CELO** (the `reason` string). The
line's `needed` is **10.998578983595319484 CELO** — exactly half of it
(2 × 10.998578983595319484 = 21.99715796719064). That is the
first-grant structure from the SDK types: a wallet's FIRST registry
write is two sequential intents — the root (admin) key registration
(`initialRegisterKey`) and then the session key's `registerKey`, which
"cannot be quoted until the root key exists, so it is priced as the
root's: one key each, at the same fee."

What each key costs — SDK source
(`node_modules/@altananetwork/sdk/dist/internal/keystore.js`):
`KeyStoreController.getRegistrationFeeInWei()` is "oracle-driven: it
converts a USD fee (currently **$0.50**) through Chainlink's ETH/USD
feed — `registrationFeeUSD * 10**feedDecimals / ethPrice` — so the wei
amount moves inversely with the ETH price on every oracle round",
and "the controller requires `msg.value >= fee` **at inclusion**."

So, per key at quote time: $0.50 → **~10.9986 CELO**. Two keys:
**~21.997157 CELO** (≈ $1.00 at the quote-time price).

Cross-checks:

- On-chain controller read, same session (read-only `cast call`
  `getRegistrationFeeInWei()` on KeyStoreController
  `0x47bA5fc2A5b0CcB24BA3fAC9D4B59400eE9fd1D6`):
  **9,998,708,166,904,835,895 wei ≈ 9.9987 CELO per key** — i.e. two
  keys ≈ **19.9974 CELO right now**. The fee FELL ~9% between the
  quote (05:23 UTC) and the controller read, because CELO's price
  rose; $0.50 × 2 at ~$0.05/CELO is ~20 CELO. The fee moves on every
  oracle round — re-quote at run time, do not treat 21.997 as fixed.
- Earlier grant attempts (2026-12-07 00:52 / 00:56 WAT): relay said
  "needs about 22.732702 / 22.755482 CELO" — the same $1.00 total at a
  slightly lower CELO price. Consistent, not a different fee.
- Altana explorer (digest, 2026-12-06): "Celo key registrations
  costing ~10.2–10.9 CELO each" — matches the ~10–11 CELO per-key
  figure here.

## What is NOT in this quote — read before funding

- `fee` is ABSENT from the line and `complete` is **false**. Per the
  SDK types: "False when a line carries no fee: the real cost is then
  higher than the lines add up to. A first grant's cache legs are
  `deferred`, priced once the registry write lands; any other fee-less
  line failed and says why." This line failed (the shortfall) and says
  why. The relay's own service fee and the transaction gas are NOT
  priced in this quote — the true grant cost is **~21.997 CELO PLUS
  gas/relay costs**, unpriced here.
- For scale, the Sepolia quote (complete=true) carried fee legs of
  0.455109640049648322 CELO + 1.042302 Sepolia USDC on top of its
  registration value — i.e. roughly $1 of gas/relay cost there. The
  earlier mainnet grant attempts quoted ~22.73–22.76 CELO total, about
  0.74 CELO above today's registration-only figure — consistent with
  gas/relay costs of roughly that size, though CELO price movement
  across the ~5.5h gap confounds the comparison (INFERENCE).
- The exact total must be re-quoted at grant time; the figure moves
  with the oracle on every round.

## Recoverability verdict — what comes back afterwards

- **The ~$1.00 registration fee (in CELO) is SPENT, not recoverable.**
  It is paid as `msg.value` to the KeyStore registration calls — the
  controller requires `msg.value >= fee` at inclusion — and there is
  no refund or deposit mechanism for it in the SDK or KeyStore. The
  SDK's own comment on the same fee: a `registerKey` carrying it to
  the wrong place "would burn that fee" — it is consumed once sent,
  not held. Each key registration costs $0.50 once, forever; a later
  grant to the same wallet does not re-pay the root registration.
- Gas spent on the grant transactions: SPENT (normal gas).
- Any relay service fee (unpriced in this quote): SPENT if charged.
- **Recoverable: everything left in the wallet above what the grant
  consumes.** The lender wallet keeps any unspent CELO; the admin
  (lender key) can send it back to Jason's own wallet with a plain
  transfer afterwards (a fraction of a CELO in gas). Same for the
  USDT side: the advance goes to the recipient by design, and any
  excess USDT returns to the lender automatically in the `close()`
  flow.
- Bottom line for Jason's question ("can we acquire the CELO back
  afterwards?"): the ~20–22 CELO of registration fees is gone — it
  buys the two key registrations. The gas buffer comes back. So of
  the ~30 CELO, expect roughly 20–23 CELO consumed and roughly 7–10
  CELO recoverable afterwards, with the exact split set by the
  oracle price at grant time.

## Exact funding number for Jason

- **For the Altana grant alone: send ~23 CELO** to the lender
  `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` — that covers the
  ~20–22 CELO registration at current prices plus margin for oracle
  movement (the controller requires `msg.value >= fee` AT INCLUSION,
  so fund slightly above the quote). Re-quote immediately before
  funding; if CELO's price has risen, fewer CELO are needed.
- **For the whole flip, the ~30 CELO estimate stands**: ~23 for the
  grant + ~7 gas buffer across the mainnet registration, deployments,
  swap, and close. (Sepolia evidence: the whole Sepolia job cost
  ~0.31 test CELO; mainnet gas runs ~4× Sepolia's, so ~1–2 CELO of
  gas for the other txs — the 7 is generous.)
- **1 USDT** to the taker
  `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd` is unchanged (run size
  1 USDT → advance ≈1,463.46 cNGN).

## What remains open

- The grant itself: needs funding + Jason's explicit approval for the
  exact tx (checklist item (e)). Nothing here authorises it.
- The unpriced relay fee / gas (`complete: false`) — resolved only by
  the grant attempt itself.
- The session-key-executed close is still unverified anywhere.
- The Sepolia grant refusal (relay auth-item nonce) is a different
  failure from the mainnet funding refusal — a mainnet grant must be
  verified by its own attempt, not assumed from Sepolia.
- The quoted permissions carry the dead-fork settlement address as a
  placeholder (see above); the real mainnet settlement address is set
  at deployment time.

## Commands used

```bash
# Balances before (read-only, Forno mainnet) — lender 0, agent 0
cast balance 0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78 --rpc-url https://forno.celo.org
cast balance 0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17 --rpc-url https://forno.celo.org
# Quote (read-only, nothing signed or sent)
node scripts/quote-altana-mainnet.cjs
# On-chain registration fee right now (read-only)
cast call 0x47bA5fc2A5b0CcB24BA3fAC9D4B59400eE9fd1D6 "getRegistrationFeeInWei()(uint256)" --rpc-url https://forno.celo.org
# Balances after — lender 0, agent 0 (nothing moved)
```

## Re-quote 2026-12-07 08:14 WAT (07:14:30 UTC) — pre-flip, funded

Lender funded with 30 CELO (Jason, 2026-12-07 ~08:09 WAT). Fresh quote
immediately before the flip (script `scripts/quote-altana-mainnet.cjs`,
2,325 ms; raw response overwrote `verification/altana-mainnet-quote.json`):

- `complete: true`
- fee: 1,430,458,933,751,249,958 wei ≈ **1.4305 CELO**
- value: 22,172,949,002,217,294,898 wei ≈ **22.1729 CELO**
- needed: 23,603,407,935,968,544,856 wei ≈ **23.6034 CELO**
- balance: 30,106,517,077,497,402,272 wei ≈ **30.1065 CELO**, `sufficient: true`
- Lender balance re-verified by `cast balance` (Forno) at block 84726913:
  30,106,517,077,497,402,272 wei — matches the quote's balance exactly.
- Spare after the grant at this quote: ~6.5 CELO for the registration,
  verifier deployment, and settlement deployment.

Operative tag for the flip (see `src/attribution/tagged-client.cjs`):
assigned code `celo_b836e07bbac8` FIRST, repo-derived
`celo_b4f5e7ee7c29` (codeFromRepo `etvjay/caspir`) second, in one
multi-code Schema 0 suffix on every mainnet tx sent through the tagged
client. Exception: the Altana grant is relay-submitted and may not carry
the suffix — recorded in `verification/mainnet-flip-run.md`.
