# Real-invoice proof test — Groth16 proof from document figures, workspace + browser

Date: 2026-12-07 ~09:52–10:05 WAT. Proof test ONLY — no mainnet transaction,
no signing, no spending, no Textile quote/swap, no close, no new deal on
chain, no submission/project update.

## Verdict: PASS on both legs

A Groth16 proof over the real invoice's face value (NGN 5,412,625) with the
$1 test advance (1,463,719,612 raw cNGN) generates and verifies in workspace
Node AND in a real browser — in the live app's own proof path, after fixing
the two errors Jason hit there (plus two further CSP errors they were
masking). The same proof verifies read-only against the deployed mainnet
verifier. Tampered signals are rejected.

## The invoice (read from the file, not assumed)

Source: `workspace/user/files/classroom_sample_invoice_4_bpj4.pdf`
SHA-256: `81d580c4ff7588f6c217895801f0f477920bba45d2e9f810176c8c7fbef6e2f1`

- Supplier: Cedarline Workplace Supply Ltd, Abuja (billing@cedarline.example)
- Invoice: INV-2026-1187, issued 07 Dec 2026, due 21 Dec 2026, Net 14 days
- Lines: 10x ergonomic mesh chair NGN 185,000 = 1,850,000; 8x workstation
  desk NGN 240,000 = 1,920,000; 15x pedestal NGN 78,000 = 1,170,000;
  delivery/installation NGN 95,000
- Subtotal NGN 5,035,000; VAT 7.5% NGN 377,625; TOTAL NGN 5,412,625
- Advance received 05 Dec 2026: NGN 1,500,000. Balance due NGN 3,912,625
- Delivery note DN-2026-442, delivered 04 Dec 2026 (10/10, 8/8, 15/15)
- Customer name blank (account CUS-0042)

**HONESTY FLAG — read this first:** the document is marked TRAINING COPY /
CLASSROOM SAMPLE. Its footer states: "FICTIONAL TRAINING SCENARIO |
Supplier, customer account, references, contact details and transaction
are invented" and "This document is not a valid tax invoice, accounting
record, proof of payment or demand for funds." It is a realistic sample
document used to test the pipeline on real-shaped figures. It is NEVER a
genuine commercial invoice and must not be presented as one. The genuine
commercial invoice (Simeon's business) comes later.

## Proof mapping (nothing else invented)

| Field | Value | Source |
| --- | --- | --- |
| face | 5,412,625,000,000 raw cNGN (NGN 5,412,625 x 10^6) | invoice TOTAL |
| advance | 1,463,719,612 raw cNGN | $1 test size (run-1 $1 advance figure; no new swap/quote) |
| invoiceId | 20261187 | digits of INV-2026-1187 |
| business / asset | 7 / 8 (Node) | fixture placeholders, same as proof.cjs |
| asset (app) | cNGN token address as bigint | app's own rule (asset = cNGN) |
| quote | 0x1234 (Node) / locally computed deal digest (app) | fixture placeholder in Node; the app always binds the real deal terms |
| secret | fixed test-vector secret (32 bytes of 0x0c) | fixture only |

- The invoice's own "advance received NGN 1,500,000" is a customer payment
  already made. It is NOT the financing advance tested here. Keep them distinct.
- Advance is 0.027% of face — well under the 80% cap. Cap check:
  5 x advance = 7,318,598,060 <= 4 x face = 21,650,500,000,000.
- Circuit: `src/proof/invoice.circom`, fixture-only zkey (single-operator
  setup, NOT a trusted ceremony). A proof under this setup proves the
  statement only under that fixture setup. Never use it for real financing.

## Leg 1 — workspace Node

Script: `/tmp/real-invoice-proof-node.cjs` (uses `src/proof/proof.cjs`
`fixture()` + `prove()` + `verify()`). Output: `verification/real-invoice-proof.json`.

| Step | Time |
| --- | --- |
| fixture build (EdDSA sign) | 1,332 ms |
| fullProve (single-threaded) | 3,283 ms |
| local verify | 899 ms |
| local verify result | true |

Public signals (9): tag
`11772846961908079781520875440387653924144069108218540602979527603086871702441`,
dealBinding
`1825001650021045692004337585317652069083206371075262263215769956622140461304`,
issuerX `14055244305785228081133285362552340461524792130245357136176820361743972525916`,
issuerY `303932848471108007452083691844520979836913019261148595334393175411257875235`,
business `7`, asset `8`, advance `1463719612`, quoteHi `0`, quoteLo `4660`.

Note: the Node process did not exit cleanly after writing the record (the
snarkjs worker pool keeps it alive — same behaviour as the mainnet close
script). The record on disk is complete; the process was terminated.

## Leg 2 — mainnet verifier, read-only

Script: `/tmp/real-invoice-mainnet-check.cjs`. `eth_call` only — no transaction.
Verifier: `0x6de72d84a3b6f8e9e053d4b97790613aa0fd4a01`.

- `verifyProof` (real proof): **true**
- `verifyProof` (tampered signal[8] = 4661): **false**
- Checked at block 84732965, 2026-12-07T08:55:24Z. Recorded in
  `verification/real-invoice-proof.json` under `mainnetCheck`.

## Leg 3 — browser, evidence page (UMD bundle)

Page: `verification/browser-proof-real.html` — the `browser-proof.html`
evidence page with the input swapped to the real invoice figures (same
snarkjs UMD bundle, same wasm/zkey). Served from the repo root, driven by
Playwright + Chromium.

| Run | proveMs | verifyMs | verify | signals |
| --- | --- | --- | --- | --- |
| 1 | 3,482 | 205 | true | 9 |
| 2 | 3,348 | 133 | true | 9 |
| 3 | 3,487 | 210 | true | 9 |
| 4 | 4,049 | 143 | true | 9 |

The UMD bundle path worked on the first run, with the same real inputs —
the browser leg was never blocked by proving itself.

## Leg 4 — browser, live app proof path (the errors Jason hit, fixed)

Jason tried the live app's proof path (`#/deals/new`) and hit two errors.
Reproduced both in headless Chromium against the built app
(`ui/app/dist`, served gzipped like GitHub Pages), then fixed and
re-verified. Driver: `/tmp/repro-app-proof.mjs` (Playwright 1.65.2).

### Error 1 — `Buffer is not defined`

- **Reproduced:** pre-fix run ended with proveError `Buffer is not defined`;
  no proof, no public signals.
- **Root cause:** snarkjs 0.7.6's browser ESM build (`build/browser.esm.js`,
  180 `Buffer` references) and ffjavascript expect a global `Buffer`.
  Browsers don't have one; Vite does not polyfill Node globals; the app
  had no shim. The UMD bundle path is unaffected (it ships its own shim),
  which is why the evidence page worked while the app failed.
- **Fix:** `npm install buffer` (6.0.3); new `ui/app/src/polyfills.ts`
  (`globalThis.Buffer = Buffer` from the `buffer` package); imported
  first in `ui/app/src/main.tsx`, before anything that loads snarkjs.

### Error 2 — `Loaded 8.31 MiB of 3.77 MiB`

- **Reproduced:** pre-fix run showed `Loaded 8.31 MiB of 3.78 MiB`
  (3.78 here vs 3.77 live — gzip level differs; same mechanism).
- **Root cause:** the live server gzips the artifacts. Verified live:
  wasm `content-length: 1,029,582`, zkey `2,921,847`, vk `2,130`
  (sum 3,953,559 bytes = 3.77 MiB) — all with `content-encoding: gzip`.
  `fetch` transparently decompresses the stream, so the reader yields
  DECOMPRESSED bytes (wasm 3,322,893 + zkey 5,386,560 = 8,709,453 bytes
  = 8.31 MiB) while `src/lib/proof.ts` `fetchWithProgress` used the
  `content-length` header as the total. Loaded counted decompressed
  bytes; total counted compressed bytes.
- **Fix:** `fetchWithProgress` takes an `expectedTotal`; `proveInBrowser`
  passes the known decompressed sizes (`ARTIFACT_SIZES`). The header is
  only a fallback when no expected total is given.

### Two further errors the first two were masking

Fixing Buffer and the progress bar exposed the next blockers in turn —
each was fixed the same way (fix, rebuild, re-run):

3. **WASM CSP:** `WebAssembly.compile(): ... violates CSP ... 'unsafe-eval'
   is not an allowed source ... script-src 'self'`. The app's CSP
   (`ui/app/vite.config.ts`) had `script-src 'self'` with no WASM
   allowance. Fix: `script-src 'self' 'wasm-unsafe-eval'` — the narrowest
   allowance for `WebAssembly.compile()`; no JavaScript `eval()` is
   permitted. No test pins the CSP string (checked).
4. **Blob-worker CSP:** `Creating a worker from 'blob:...' violates CSP ...
   'worker-src' was not explicitly set, so 'script-src' is used as a
   fallback`. snarkjs spawns proving workers from Blob URLs; with
   workers blocked, `fullProve` hung with no error and no completion
   (150 s poll timeout, 4 blocked-worker console errors). Fix:
   `worker-src 'self' blob:` — the blob only wraps the app's own bundled
   worker code.

### App proof after all fixes

Run 4 (09:02:49 UTC), real invoice figures typed into `#/deals/new`
(face 5412625000000, advance 1463719612, invoice id 20261187):

- Progress: **Loaded 8.31 MiB of 8.31 MiB** (correct total)
- **Proved in 3.5 s, verified locally in 204 ms against verification.json:
  valid**
- Tag identical to the Node proof:
  `11772846961908079781520875440387653924144069108218540602979527603086871702441`
- Public signals differ from Node's only where the app binds the real deal
  terms: dealBinding (real quote digest, not 0x1234), asset = cNGN address
  as bigint (`1407324542456370011626326325912502461863695948367`), quoteHi/Lo
  from the real digest. issuerX/issuerY, business (7) and advance
  (1463719612) match Node exactly.
- Console: only the pre-existing D8 warning (`frame-ancestors` in
  `<meta>` is ignored). No page errors.

**Not covered in this run:** after the proof, `NewDeal` does live chain
reads (quoteDigest, financed, usedQuote, currentDelegate) against Forno.
Headless Chromium on this VM cannot reach external HTTPS (egress proxy),
so those reads are unmeasurable here — the same known limitation as the
earlier UI verification. The proof leg itself does not depend on them.

## Files changed (this task)

- `verification/real-invoice-proof-test.md` (this file)
- `verification/real-invoice-proof.json` (Node proof + mainnet check)
- `verification/browser-proof-real.html` (evidence page, real inputs)
- `ui/app/src/lib/proof.ts` (progress totals use known decompressed sizes)
- `ui/app/src/main.tsx` (polyfills import first)
- `ui/app/src/polyfills.ts` (new — Buffer shim)
- `ui/app/vite.config.ts` (CSP: `wasm-unsafe-eval`, `worker-src 'self' blob:`)
- `ui/app/package.json`, `ui/app/package-lock.json` (`buffer@6.0.3`)

`ui/app/dist/` is gitignored and rebuilt from source; the live site still
serves the pre-fix build until republished via `ui/scripts/build-publish.py`.

## What this does NOT prove

- The invoice is a training sample, not a genuine commercial invoice.
  Nothing here makes it genuine; a real Simeon invoice still has to arrive.
- The zkey is fixture-only. A browser proof under it is a pattern demo,
  not financing-grade evidence.
- No lender quote, no Textile swap, no close, no deal on chain. The app
  proof binds a locally computed quote digest; no lender signed anything.
- The issuer key is still the fixed test-vector secret. A real run needs
  the issuer's own key, generated and held on the issuer's device.
