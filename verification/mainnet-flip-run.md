# Caspir mainnet flip — consolidated run record

**Chain:** Celo mainnet (42220). **Loops close:** Monday 2026-12-07 10:00 WAT.
**Status: CLOSE COMPLETE.** The recorded mainnet run settled: Simeon Jude received
exactly the advance (1,463,719,612 raw cNGN). Settlement swept to 0/0. Nothing
has been filed with Loops yet — the form/video/Self items below are still Jason-only.

## Identities

| Role | Address |
|---|---|
| Owner/admin EOA | `0x32DBeA56742A41fBAE70252DCd46847720086c69` |
| Lender / Altana admin | `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` |
| Exporter | `0x98CcB63d6d1aE2CF3571a4B6615FD207c39e24F1` |
| Agent wallet (ERC-8004 agentWallet, session key, Accept signer) | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` |
| x402 PayTo | `0x4E9D977f5c38ed3725Cd3eE2Ccd9653d9c52ec37` |
| Taker | `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd` |
| **Recipient (independent, named by Jason 2026-12-07): Simeon Jude** | **`0x60fca230712c9b6aeedb96245d192198fc41ca9e`** |
| RECIPIENT-DEV (team-generated TEST recipient — never for a counted deployment/payout) | `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` |

**Agent-wallet rule (Jason, from the event form):** the agent wallet
`0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` stays the same for the whole event —
no `setAgentWallet` on mainnet, no replacement test on mainnet (replacement was
proven on Sepolia only). The score is tied to it.

**Tokens (Celo mainnet):** USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`;
cNGN `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f`;
Textile LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` (correct EIP-55
checksum — see the reactor-checksum note below);
ERC-8004 registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`.

## Tagging (ERC-8021)

- Loops-assigned code: **`celo_b836e07bbac8`** — the code Loops credits; in every
  mainnet tx suffix. Repo-derived code: `celo_b4f5e7ee7c29` =
  `codeFromRepo('etvjay/caspir')`, verified by recomputation. Provisional
  `celo_6da5a2dee2e2` (from `etvjay/scoped-celo`) is superseded for credit.
- One tagged client: `src/attribution/tagged-client.cjs` (viem `dataSuffix` on
  `createWalletClient`, multi-code Schema 0 suffix, assigned code first). Every
  mainnet send goes through it. Exception, named here: the Altana grant is
  relay-submitted and may not carry the suffix.
- Tag verified on-chain for every tx below via `decodeTag` / `decodeAttributionTag`.
  After the first tagged tx (the registration funding tx), `verifyTx` confirmed
  `celo_b836e07bbac8` on-chain; every subsequent tx was decoded the same way.

## (d) Mainnet ERC-8004 registration — DONE, 2026-12-07 ~08:20 WAT

- Mainnet agentId **10324**, registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`.
- Funding tx (lender → agent, 0.25 CELO):
  `0xa68241c48055772669d8b0b5a3e56ea5301f8d9b114bb66c4f825c44412ad96d`, block
  84727109, gas 23,090, cost 0.004675725 CELO.
- Register tx (from the agent wallet):
  `0xebb98ecc2510820c5e34b6e5799e9ace616dc535afccbe22722330a121d12cda`, block
  84727111, gas 662,304, cost 0.133123104 CELO.
- setAgentURI tx (from the agent wallet):
  `0xa3a7cf73039adca0a833c4e7e4ec8ddb87b673c3a932febd47343be3052eda5e`, block
  84727113, gas 315,559, cost 0.063427359 CELO.
- Total registration gas: 0.201226188 CELO (0.004675725 lender + 0.196550463 agent).
  Agent balance after: 0.053449537 CELO.
- Readback verified: `ownerOf(10324)` + `getAgentWallet(10324)` = agent wallet;
  `tokenURI(10324)` == disk `agent.json` (961 chars, equal). All three txs decode
  to tags `[celo_b836e07bbac8, celo_b4f5e7ee7c29]`.
- Side effect: the `upsertRegistration` filter (chainId 42220 + registry) deleted
  the fork entry (agentId 10310) from `agent.json`; the file now holds only Sepolia
  1252 + mainnet 10324. Sepolia on-chain URI is now stale vs disk; re-pointing
  Sepolia afterwards costs ~0.016 test CELO (follow-up, not on the mainnet path).
- Stale-read incident #1: the script's step-3 readback initially threw on a stale
  Forno read (lagging load-balanced node returned the pre-setAgentURI value); the
  state was correct and the hashes were recovered by scanning blocks 84726913–
  84727200. Script fixed with bounded readback retry (5×, 6s apart) + write state
  file before verification. State: `src/identity/.registration-mainnet.json`
  (gitignored). Commits: `2ac4f0d`, `d61969a`, `860e7ac`.

## (e) Altana mainnet grant — FAILED, 2026-12-07 ~08:40 WAT

- Relay error, verbatim: `AltanaError unknown: Invalid auth item nonce, expected 1,
  got 0. Try again; the debug log has the whole failure.` Same kind as the Sepolia
  failure (Sepolia: expected 6, then 10, got 0) — the relay prepares nonce 0 while
  the admin's on-chain nonce is 1 (lender mainnet nonce is 1 after the funding tx).
  Deterministic relay/SDK bug, not a funding issue; the re-quote had said
  `complete: true`, needed ≈23.6034 CELO, balance sufficient. **0 CELO spent on the
  grant.** Per the brief, the grant leg is STOPPED — do not retry with changed terms.
  Session stays DESIGNED-ONLY. **Lender-EOA close is the fallback** (proven on Sepolia).
- First grant attempt crashed on a BigInt serialization error in the output writer
  *after* the grant call returned; balances verified unchanged before the re-run, so
  the re-run was safe. Record: `verification/altana-mainnet-grant.json`, script
  `scripts/grant-altana-mainnet.cjs`, commit `35f6ee6`.
- Known limitation recorded with the grant: the session design's `close()` rule points
  at the dead-fork settlement `0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94`; a
  session-key close of the real mainnet settlement would need a fresh grant with the
  real settlement address. Moot while the grant fails.
- Altana mainnet re-quote (2026-12-07 07:14:30 UTC / 08:14 WAT, appended to
  `verification/altana-mainnet-quote.md`): `complete: true`, fee ≈1.4305 CELO,
  value ≈22.1729 CELO, needed ≈23.6034 CELO, lender balance 30.1065 CELO,
  `sufficient: true`.

## Groth16 verifier deployment — DONE, 2026-12-07 ~08:28 WAT

- Address: `0x6de72d84a3b6f8e9e053d4b97790613aa0fd4a01`.
  Deploy tx `0x2461a6c759d92d64bbae6b6c3cc7f65abcc0139d4cf8c2765ebff5a74c73b5bd`,
  block 84727346, gas 506,859, cost 0.101878659 CELO, from the lender via the
  tagged client.
- Bytecode sha256 `7a2bfb66d7ed4fdaf814750695384943b6536dc3ff8f9cd033e1872799d955ca` —
  identical to the committed build and the Sepolia deployment. Fresh proof at the
  1 USDT run economics (face 1,829,328,137 / advance 1,463,462,509, business 7,
  asset = real cNGN) verified on-chain (`liveOk` true, tampered false, prove
  ~4,970 ms). Tag decoded on the deploy tx.
- **Fixture-only zkey (single-operator setup), NOT a trusted setup — label it as
  such everywhere.**
- Stale-read incident #2: the deploy script's immediate `getCode` post-check hit
  the same stale-Forno issue (empty right after receipt; code live seconds later,
  2,095 bytes). Verified with a separate script `scripts/verify-verifier-mainnet.cjs`;
  deploy script fixed with bounded retry. Record: `verification/mainnet-verifier.json`,
  commit `180a02e`.

## Settlement deployment #1 — SUPERSEDED (wrong payout address, DO NOT USE)

- Settlement: `0x985e76237b6c3ea67ab01c80af1e2edf762206c3`.
  Deploy tx `0x436b8ec8d13a03c3215f8cbdfef3f54566dc12b06086853a6381c94f4eca8aaa`,
  block 84727912, gas 1,090,192, cost 0.219128592 CELO.
  setDelegateSource tx `0xbbe6801d3e0dc6848c4e6cfd90520114645c0d034bd87b5bbb644bda338608ef`,
  block 84727913, gas 73,480, cost 0.01476948 CELO.
  Both tagged `[celo_b836e07bbac8, celo_b4f5e7ee7c29]`.
- Verified: `currentDelegate()` = agent wallet, `delegateAgentId()` = 10324; config
  decoded from the deploy tx input and confirmed via storage slots 0–9 (governed =
  lender, lenderSigner = lender, verifier = `0x6de72d84…`, USDT, cNGN, issuerX/Y
  fixture values, business 7, maxInput 1,000,000,000). Deployed code sha256
  `451f82aec77e88068b57788d3d4822bef5f5e303ed89893df36f69cff1074786` — byte-identical
  to the Sepolia settlement.
- **The incident: the deployed `payout` is `0x60fca230712c9b6e9edb96245d192198fc41ca9e`,
  but Simeon Jude's named wallet is `0x60fca230712c9b6aeedb96245d192198fc41ca9e`.**
  They differ at string indices 17–18: deployed `…9b6e9e…`, named `…9b6aee…` — two
  adjacent characters transposed when the address was typed into the deploy command.
  Programmatically confirmed unequal (storage slot 1 + deploy-tx decode both give
  the deployed value). Both addresses hold 0 CELO; the deployed one is almost
  certainly an uncontrolled typo address.
- Payout is constructor-only and immutable — this settlement can never pay Simeon.
  **Do NOT close against it with the named recipient (it reverts), and do NOT close
  with the deployed address as recipient (it would pay cNGN to an address that is
  not Simeon's named wallet).**
- How the mismatch was found: the close pre-flight simulate reverted `Denied()`
  (see the close section); diagnosis eliminated Forno (Ankr + drpc also Denied),
  code mismatch (mainnet/Sepolia code byte-identical), and config (storage slots)
  before the programmatic address comparison exposed the two-character difference.
- The committed record `verification/mainnet-settlement.json` (commit `dbb1d5b`) was
  reconstructed by hand and carried the **named** address in its `payout` field —
  that field was WRONG vs the deployed contract. The file has since been overwritten
  by the redeployment (see below); the superseded deployment's record is preserved
  in `verification/mainnet-settlement-superseded.json`.
- Deploy-script lessons fixed in `scripts/deploy-settlement-mainnet.cjs`: `Config` is
  `private` — there is NO public `config()` getter (the first version threw on it);
  the config is now verified by decoding the constructor args from the deploy tx
  input; state is written before verification; verification reads have bounded
  retries. The script refuses to deploy with no recipient, RECIPIENT-DEV, a zero
  address, or any team wallet (refusals tested live).
- **Root-cause fix for the redeploy:** the recipient address was taken
  programmatically from `~/MEMORY.md` (the parent's own record) via
  `grep -o`, not re-typed, and the deployed payout was verified against it by exact
  string comparison. The close script gained an explicit payout guard: it reads
  storage slot 1 (payout) and compares it EXACTLY with the intended recipient before
  any funding, and throws on mismatch. Never compare 40-char hex addresses by eye.

## Settlement deployment #2 (the live one) — DONE, 2026-12-07 ~08:42 WAT

- Settlement: **`0x8a7255018e7b707a7d49ce052bbc9a5b884f2930`**.
  Deploy tx `0xa7ba34da4fb407046d508637aa58e43eae241e95a1b7018a74647f0d694d8da9`,
  block 84728573, gas 1,090,192, cost 0.219128592 CELO.
  setDelegateSource tx `0x7059ae593d36ada64b4ebcc4a757154260d7a90c82a6e0e636815c2c41f8d1d5`,
  block 84728575, gas 73,480, cost 0.01476948 CELO.
  Both tagged `[celo_b836e07bbac8, celo_b4f5e7ee7c29]`.
- Payout verified by exact comparison: storage slot 1 ==
  `0x60fca230712c9b6aeedb96245d192198fc41ca9e` (Simeon Jude) — `equals Simeon: true`.
  Delegate = agent wallet, agentId 10324. Record: `verification/mainnet-settlement.json`
  (overwritten by this deployment; the superseded one is in
  `verification/mainnet-settlement-superseded.json`).

## Textile firm quote + swap — DONE LIVE, 2026-12-07 07:35:52 UTC (08:35 WAT)

- Firm RFQ `rfq_o4sbOZkhtQ9hxPu9`, via `POST https://api.textilecredit.com/v2/rfq/request`
  with EIP-712 `TakerControl` proof of control (domain `{name: "Textile Taker Control",
  version: "1", chainId: 42220}`, type `TakerControl {taker, chainId, nonce: bytes32,
  issuedAt}`, fresh random 32-byte nonce, `issuedAt` = Unix ms; sent as
  `{nonce, issuedAt, signature}`). Spec fetched live from
  `https://docs.textilecredit.com/api/v2/authentication.html` and `.../rfq.html`
  (2026-12-07 07:33 UTC).
- Quote: sellAmount 1,000,000 raw USDT (1 USDT), **buyAmount 1,463,719,612 raw cNGN**,
  feeAmount 199, takerPays 1,000,000, rate 1,463.719612 cNGN/USDT,
  expiresAt 2026-12-07T07:37:47Z (quote TTL 120,000 ms in the response). Note: this
  firm buyAmount (1,463,719,612) supersedes the preview estimate 1,463,462,509; the
  face for the close is therefore 1,829,649,515 (exactly 80%).
- Pre-approval tx (taker → reactor, 1,000,000 USDT):
  `0xf205c3cb06bda1d31d5929c378c29456d9aec12cdaa793a8defbc624f494489d`, block
  84728148, taker nonce 0, gas 54,241, cost 0.010921134 CELO, status success.
  (Recorded here because `verification/mainnet-swap.json` has `preApprovalTxHash: null`
  — the swap script did not persist it; recovered and verified by `cast tx`.)
  Its post-approval allowance re-read hit the stale-Forno issue again (read 0 though
  the approval had landed); script fixed with bounded retry. Stale-read incident #3.
- Swap tx (taker, via tagged client):
  `0x60d1d6cf13c30b51f680ce1768bb133bd85500ece99340c74e5dd54f341d518f`, block
  84728191, gas 309,595, cost 0.062228595 CELO, tags
  `[celo_b836e07bbac8, celo_b4f5e7ee7c29]`. Taker USDT 1,204,550 → 204,550 (spent
  exactly 1,000,000); taker cNGN 0 → 1,463,719,612 (exactly the quoted buyAmount).
  Submit `POST /v2/rfq/{id}/submit` (header `X-Rfq-Claim: claimToken`, body `{txHash}`)
  returned HTTP 200 status `submitted`; status `GET /v2/rfq/{id}` returned `filled`
  (filledAt 2026-12-07T07:35:49Z).
- **Reactor checksum bug found and fixed**: `src/payout/textile.cjs` carried
  `0xA9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` (bad EIP-55 checksum); correct is
  `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` (verified via viem `getAddress`).
  Fixed in `textile.cjs` (uncommitted at last check) and worked around in the swap script.
- Taker funding correction (parent, 2026-12-07 08:32 WAT): **do NOT fund the taker
  from the lender** — Jason already sent CELO to the taker himself. Taker holds
  ~1.4836 CELO + 1.20455 USDT (verified: CELO 1,472,691,048,971,306,029 wei after the
  approval gas; USDT 1,204,550 raw before the swap). The earlier lender→taker
  transfer instruction is superseded and was never executed.
- Funding-model decision for the close: fund the settlement with **only the advance
  cNGN**. amountIn (1,000,000) was fully spent on the conversion, so unspent USDT = 0;
  the taker's leftover 0.20455 USDT was never part of amountIn and stays in the taker.
  The close refunds 0 USDT (`_payout` only transfers USDT if balance > 0).

## Close — DONE, 2026-12-07 07:46:45 UTC (08:46 WAT)

- Script: `scripts/close-mainnet.cjs` (lender-EOA fallback). Design: terms amountIn
  1,000,000, advance = firm buyAmount from `verification/mainnet-swap.json`, recipient
  Simeon, deadline now+3600s, fresh random 256-bit nonce; fresh Groth16 proof (face =
  ceil(advance/0.8), business 7, asset = real cNGN, bound to on-chain `quoteDigest`,
  invoiceId `20261207003n`), verified on the live mainnet verifier first; lender signs
  Quote + agent signs Accept (EIP-712 domain `InvoiceClose`/`1`/42220/settlement,
  types `Quote(uint256 amountIn,uint64 advance,address recipient,uint64 deadline,uint256 nonce)`
  and `Accept(bytes32 quote,uint256 invoiceTag)`); **pre-flight simulate must revert
  with `PayoutFailed` and nothing else** (check order proves every binding check passes
  before funding); only then fund (taker → settlement, exactly advance cNGN),
  re-simulate, send via tagged lender client, verify payout.
- **Attempt 1 (against settlement #1):** the pre-flight simulate reverted `Denied()`
  instead of `PayoutFailed` (raw `0xe3372e2d`, confirmed on Forno, Ankr, and drpc).
  The script correctly STOPPED before funding — settlement #1 still holds 0 cNGN / 0
  USDT, tag/nonce unconsumed, and the taker still held the full 1,463,719,612 cNGN.
  Control experiment: the identical minimal-terms simulate (amountIn=1, advance=1,
  dummy sigs/proof) on the **Sepolia** settlement reverts `WrongLenderSignature` — i.e.
  it passes the Denied guard there — while on mainnet it reverted `Denied`. Same code,
  same sender key; the difference was the recipient-vs-payout mismatch (see the
  settlement #1 incident above).
- **Attempt 2 (against settlement #2, invoiceId 20261207002n):** the pre-flight
  simulate PASSED (all binding checks green), the funding tx landed — taker →
  settlement, exactly 1,463,719,612 cNGN, tx
  `0x143b901ceb877fcd0cb7345f65317b90ed77c8b1f02bda04780ca28fc93693d9`, block
  84728632, taker nonce 2, cost 0.016806816 CELO — but the script's immediate
  post-funding balance read returned 0 (stale-Forno incident #4) and the script
  threw before writing the final record. No funds were lost: the settlement held
  the advance, the taker held 0 cNGN, and the tag/nonce were unconsumed. The funding
  tx hash was recovered by scanning the taker's transactions.
- **Attempt 3 (against settlement #2, invoiceId 20261207003n):** the script was made
  idempotent for the already-funded state (pre-check accepts settlement cNGN == advance,
  skips re-funding, reuses the recovered funding tx; bounded retry on the post-funding
  balance read; partial record written after funding; bounded retry on the post-close
  verification reads). The pre-flight simulate SUCCEEDED — expected, because the
  settlement already held the advance. The close was sent and landed.
- **Close tx:** `0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855`,
  block 84728836, gas 451,805, cost 0.090812805 CELO, status success, from the lender
  via the tagged client. Tags decoded on the close tx input:
  `[celo_b836e07bbac8, celo_b4f5e7ee7c29]`.
- **Payout verified on-chain:**
  - Simeon Jude cNGN: 0 → **1,463,719,612** (exactly the advance; gain == advance).
  - Settlement after: 0 cNGN, 0 USDT (fully swept).
  - `financed(tag)` = true, `usedQuote(nonce)` = true.
  - `Financed` event present: block 84728836, tag
    `0x1cf64f7c5d85ca75d53a67ce8796c04a05a5613f7ba55631b9dd3a568e7556a9`
    (= decimal `13099952729110806093590040313341500821220551162107029374779417861913350330025`,
    independently recomputed from the record), quote
    `0x6fec5c445f3524abbb58e8ca40b47638a05831af347c99e323cecc1ce0988ff6`
    (= the on-chain `quoteDigest`), recipient Simeon, advance 1,463,719,612.
  - Terms: amountIn 1,000,000, advance 1,463,719,612, recipient Simeon,
    deadline 1796633135 (2026-12-07 08:45:35 UTC), nonce
    `112218075562459886729988509627449383591390836787434985079024784482565003548546`,
    face 1,829,649,515, invoiceId 20261207003.
  - Proof: prove ~50,002 ms, `localOk` true, `liveOk` true (verified on the live
    mainnet verifier before sending).
  - Record: `verification/mainnet-close.json` (closedAtUtc 2026-12-07T07:46:45.208Z).
- Note: the close script's process did not exit cleanly after writing the final
  record (snarkjs worker pool keeps node alive; the runtime then restarted it and
  reported no confirmed final result). The record on disk is complete and every
  value in it was independently re-verified on-chain afterwards (receipt, Financed
  event, balances, tag decode, financed/usedQuote). Do not re-run the close: the
  tag is financed and the nonce is consumed — a re-run would revert
  `TagAlreadyFinanced` / `NonceAlreadyUsed`.

## Spend tally (mainnet, CELO)

Lender funded 30.106517077497402272 CELO (Jason sent 30 CELO + pre-existing ~0.1065).
Final balances (verified 2026-12-07 ~08:53 WAT): lender 29.191354, agent 0.053450,
taker 1.393656.

| Leg | Payer | Cost (CELO) |
|---|---|---|
| Registration funding tx (gas) | lender | 0.004675725 |
| Registration register + setAgentURI (gas) | agent | 0.196550463 |
| Registration funding (value lender → agent) | lender | 0.250000000 |
| Verifier deploy | lender | 0.101878659 |
| Settlement #1 deploy + setDelegateSource | lender | 0.233898072 |
| Settlement #2 deploy + setDelegateSource | lender | 0.233898072 |
| Close (lender-EOA) | lender | 0.090812805 |
| Textile pre-approval | taker | 0.010921134 |
| Textile swap | taker | 0.062228595 |
| Close funding (taker → settlement) | taker | 0.016806816 |
| **Lender total outflow** (gas 0.665163333 + 0.25 transfer) | | **0.915163333** |
| **Agent total gas** | | **0.196550463** |
| **Taker total gas** (from Jason's taker CELO) | | **0.089956545** |

Reconciliation: lender 30.106517 − 29.191354 = 0.915163 ✓; agent 0.25 − 0.196550 = 0.053450 ✓;
taker 1.483612 − 1.393656 = 0.089956 ✓. Total mainnet spend stays well within the
~30.11 CELO funded. The Altana grant spent 0 CELO.

## Stale-read lesson (observed four times on 2026-12-07)

Forno is load-balanced and a read immediately after a receipt can hit a lagging node
returning pre-tx state (registration tokenURI, verifier `getCode`, taker allowance,
post-funding settlement balance). Always use bounded retries (5×, 6s apart) on
post-receipt reads, and write tx hashes to disk before verification steps. The close
script now does this at every post-receipt read and writes a partial record after funding.

## What is still gated / needs Jason before a submission can be filed

- **Self linked-mode re-init + passport scan** (DO-NOT-SCAN-YET until re-init; the
  current session binds a fresh key, not the agent key).
- **Demo video** (long pole — no video file exists in the workspace, only the script).
- **The Loops form / filing** itself (nothing filed; Loops closes 10:00 WAT today).
- Hosting / GitHub Pages status: a separate hosting agent was creating the public repo
  `etvjay/caspir` + Pages — confirm it is live before filing.
- D4–D6 UI mediums: unanswered fix offer (separate UI track; HEAD `1a3a111` at last check).
- Sepolia on-chain URI is stale vs disk `agent.json` (re-pointing costs ~0.016 test CELO;
  follow-up only, not on the mainnet path).
- The `verification/mainnet-swap.json` `preApprovalTxHash: null` gap is recorded above
  (tx recovered and verified here); the swap script should persist it on the next run.

## Record index

- `verification/mainnet-flip-checklist.md` — items (a)–(k), the flip plan.
- `verification/altana-mainnet-quote.md` + `verification/altana-mainnet-quote.json` — grant re-quotes.
- `verification/altana-mainnet-grant.json` — grant failure (verbatim relay error).
- `verification/mainnet-verifier.json` — verifier deployment.
- `verification/mainnet-settlement.json` — settlement #2 (live).
- `verification/mainnet-settlement-superseded.json` — settlement #1 (typo payout, DO NOT USE).
- `verification/mainnet-firm-quote.json` — firm Textile RFQ.
- `verification/mainnet-swap.json` — swap + submit/filled.
- `verification/mainnet-close.json` — the settled close.
- `src/identity/.registration-mainnet.json` — registration state (gitignored).
- Scripts: `scripts/register-mainnet.cjs`, `scripts/grant-altana-mainnet.cjs`,
  `scripts/deploy-verifier-mainnet.cjs`, `scripts/deploy-settlement-mainnet.cjs`,
  `scripts/firm-quote-and-swap-mainnet.cjs`, `scripts/close-mainnet.cjs`;
  tagged client `src/attribution/tagged-client.cjs`.

## Cautions carried forward

- Do NOT close against settlement `0x985e7623…` (superseded, typo payout) and do NOT
  pay the deployed typo address `0x60fca230712c9b6e9edb96245d192198fc41ca9e` — it is
  not the wallet Jason named. The two addresses differ only at characters 17–18
  (`9b6e9e` vs `9b6aee`); always compare addresses programmatically, never by eye.
- Do NOT re-run the close: the tag is financed and the nonce is consumed.
- Do NOT claim the Altana session is live anywhere; it is designed-only/blocked on
  both chains. Do NOT claim a firm Textile quote exists for any new run — the one firm
  quote (`rfq_o4sbOZkhtQ9hxPu9`) is spent/filled. Do NOT claim the verifier uses a
  trusted setup — fixture-only.
- Do NOT claim the S5 Sepolia close was tagged — it is untagged; only the Job 2 probe
  tx `0x68ccbe7a…` carries a decodable tag on Sepolia. Do NOT claim the Space's in-app
  loop is real — it is simulated in-page.
- Do NOT rotate the mainnet agentWallet after registration; no `setAgentWallet` on mainnet.
- Do NOT use orphan Sepolia agentId 1253. Do NOT use Celo USDC `...6A8cEE16` or Sepolia
  registry `0x043DaCac…` as ERC-8004.
