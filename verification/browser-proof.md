# Browser-side Groth16 proving — verification

Date: 2026-12-07 ~04:40 WAT. Tooling: Node.js v24.22.1, snarkjs 0.7.6,
circomlibjs (fixture builder), the project's own artifacts in
`src/proof/` (invoice circuit, byte-identical to the Sepolia source).

## Verdict: EASY — the browser path needs no new proving technology

snarkjs 0.7.6 ships browser builds, and the project's proof uses
exactly the calls those builds expose. `groth16.fullProve(input,
wasm, zkey)` and `groth16.verify(vk, publicSignals, proof)` are the
same in Node and in the browser. A minimal page
(`verification/browser-proof.html`, evidence tooling, local only, not
a product surface) loads the shipped UMD bundle, fetches the same
wasm/zkey/verification key, and runs the same calls on the same
fixture input. No bundler, no proving server, no new dependency.

What is NOT verified: the page itself was NOT executed in a real
browser. No headless browser exists on this machine — no Chromium,
Chrome, or Firefox binary (`which` returns nothing), no
`~/.cache/ms-playwright`, and no jsdom/puppeteer/playwright in
`node_modules`. The DOM path (click → prove → verify in a browser)
is therefore NOT EXECUTED. What was executed is the same snarkjs
code path in Node with the same artifacts and the same calls, twice
(see timings below), plus static checks that the browser bundles
expose the APIs the page calls.

## Evidence: same calls, same artifacts, Node execution

`src/proof/proof.cjs` calls:

```js
groth16.fullProve(input, join(dir, 'invoice_js/invoice.wasm'),
  join(dir, 'invoice.zkey'), undefined, undefined, {singleThread: true});
groth16.verify(vk, publicSignals, proof);
```

Browser bundles present in `node_modules/snarkjs/build/`:

| File | Size | Exposes |
| --- | --- | --- |
| `snarkjs.min.js` (UMD, what the page loads) | 688,758 B | `groth16` global (checked: bundle text contains `groth16`) |
| `browser.esm.js` (ESM) | 537,250 B | exports `groth16`, `fullProve` present (checked) |

Timings — two runs of the full fixture path in Node
(`/tmp/browser-proof-timing.cjs`, `fixture({face: 100n, advance: 80n})`
→ `prove` → `verify`), same wasm/zkey as the page would fetch:

| Run | Fixture build | fullProve | Verify | Total | Verify result | Signals |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1,471 ms | 3,206 ms | 519 ms | 5,196 ms | true | 9 |
| 2 | 1,324 ms | 3,093 ms | 30 ms | 4,447 ms | true | 9 |

Proving takes ~3.1 s single-threaded on this machine; verification
is 30–519 ms (first-run warm-up). Total wall time under 6 s. A
browser run should be in the same order of magnitude — the WASM
execution is the same code — but that is an expectation, not a
measurement, until the page is run in a real browser.

## Download cost (what the browser must fetch)

| File | Size |
| --- | --- |
| `src/proof/invoice_js/invoice.wasm` | 3,322,893 B (~3.17 MiB) |
| `src/proof/invoice.zkey` | 5,386,560 B (~5.14 MiB) |
| `src/proof/verification.json` | 4,387 B |
| `node_modules/snarkjs/build/snarkjs.min.js` | 688,758 B (~673 KiB) |
| **Total first load** | **~9.7 MB** |

The zkey is the bulk of it. The page fetches the artifacts from the
repo over plain HTTP when served locally; in any real deployment the
wasm/zkey would be served from the employer's own host (they are
public proving parameters, not secrets), and cached after first load.

## The page

`verification/browser-proof.html` (local only, not published):

- Loads `../node_modules/snarkjs/build/snarkjs.min.js`.
- Fetches `../src/proof/invoice_js/invoice.wasm`,
  `../src/proof/invoice.zkey`, `../src/proof/verification.json`.
- Runs `snarkjs.groth16.fullProve` + `snarkjs.groth16.verify` on the
  FIXED test-vector input (face 100, advance 80, quote `0x1234`,
  fixed test secret — the same fixture `src/proof/proof.cjs` uses;
  values embedded as literals in the page) and reports prove/verify
  timings and the verify result.
- Serve from the repo root to run it:
  `python3 -m http.server 8123 --bind 127.0.0.1`, then open
  `http://127.0.0.1:8123/verification/browser-proof.html`.

## What the page does NOT do (integration still to build)

- It does not build the input from a private document. The input is
  a hardcoded test vector. The integration step: read the document
  locally in the page, compute the EdDSA-Poseidon attestation in-page
  (circomlibjs ships a browser build in `node_modules/circomlibjs/build/`),
  and call `fullProve` with the resulting input. Only the proof
  leaves the device; the document never does.
- It does not prove the payroll circuit — no payroll circuit exists
  yet (spec only, `docs/superpowers/plans/2026-12-07-payroll-compliance-document.md`).
  The same page shape applies: swap wasm/zkey/verification key and
  the input builder.

## Caveats

- **Fixture-only setup.** The zkey comes from a single-operator
  setup (see `src/proof/README.md`), NOT a trusted ceremony. A
  browser proof proves the statement under that fixture setup only.
  Never use it for real financing or real payroll.
- **Fixed test secret.** The page's input uses the project's fixed
  test-vector secret (same as `proof.cjs`). A real employer's page
  must use the employer's own secret, generated and held on the
  device, never shipped in the page.
- **Private input stays on the device.** The whole point of
  client-side proving is that the document never leaves the device.
  Any implementation that uploads the document to a proving server
  defeats the pattern and must be refused in review.
- **DOM path NOT EXECUTED.** No headless browser was available, so
  the page's click handler has not run. The verdict "easy" rests on
  (a) the shipped browser bundles exposing the exact APIs used,
  (b) the same calls executing in Node against the same artifacts,
  (c) the page referencing only those APIs and artifacts. Running
  the page in a real browser is the one-line remaining check.
