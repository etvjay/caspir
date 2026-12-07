# Caspir — the app

The in-browser app for the scoped close on Celo mainnet. The product
name comes from `ui/shared/config.js` (`PRODUCT_NAME`, decided by
Jason 2026-12-07: **Caspir** — Casper-the-ghost: the document is
invisible like a ghost, only the proof appears). “Scoped” stays as
product vocabulary (scoped key, scoped close), never as the product
name. Nothing here renames the repo, the files, or the ERC-8021 tag.

## Run it

```sh
npm ci
npm run dev     # http://localhost:5173
npm run build   # type-checks, builds to dist/ with base "./"
npm run preview # serves dist/
```

`predev`/`prebuild` copy the Groth16 proving artifacts from
`src/proof/` into `public/proof/` (invoice.wasm 3.17 MiB +
invoice.zkey 5.14 MiB + verification.json, ~9.7 MB first load).
`public/proof/` is gitignored — the artifacts live once in
`src/proof/` and are never committed twice. `node_modules/` and
`dist/` are not committed.

## What is live vs disabled

**Live on Celo mainnet (chain 42220, RPC `https://forno.celo.org`):**

- Home checklist ticks itself from live reads: wallet, chain, CELO,
  contract code, current delegate (agent 10324), recorded run's tag
  financed.
- New deal, end to end: the Groth16 proof is generated in the
  browser (snarkjs `fullProve`, ~3 s, lazy-loaded artifacts with a
  progress bar) and verified locally against `verification.json`
  before any broadcast; the lender signs the EIP-712 Quote; the
  current delegate — read live first, a rotated-out agent is refused
  — signs the EIP-712 Accept; funding and close are simulated first
  (a failing simulation says so in plain words and the wallet is
  never asked), then signed one step at a time, each receipt read
  back, payout + excess verified by re-reading balances. Every
  transaction carries the ERC-8021 attribution suffix
  `[celo_b836e07bbac8, celo_b4f5e7ee7c29]` via viem's `dataSuffix`
  (same encoding as `src/attribution/tagged-client.cjs`). Every deal
  is recorded in this browser only (localStorage).
- Verify: paste a tag, nonce, or tx hash; the page re-reads
  `financed(tag)`, `usedQuote(nonce)`, balances, `currentDelegate`.
- The document never leaves the device. Only the proof and its 9
  public signals do.

**Disabled / labelled, not silently missing:**

- **Textile firm quote + swap: NOT wired.** The recorded swap (1 USDT
  → 1,463.719612 cNGN) was run by script, not from this app. A deal
  here funds from cNGN the lender already holds.
- **Altana session: NOT LIVE.** The mainnet grant failed before any
  transaction (relay nonce bug, 0 spent). Recorded closes ran from
  the lender EOA; this app's close does the same.
- **No Self scan.** No passport scan happens in this app.
- **Fixture-only verifier.** The Groth16 verifier is built from a
  single-operator fixture zkey, not a trusted setup. Never use it
  for real financing. The app's issuer key is the repo's fixed
  test-vector secret for the same reason.
- **No live end-to-end deal has run from this app.** The recorded
  mainnet run was executed by script; the app's deal loop targets
  the same settled contracts, but nothing here claims a deal has
  already run from the app.
- **Sepolia is rehearsal only.** The Sepolia run (agent 1252, TNGN
  stand-in) is shown in the app only in clearly labelled rehearsal
  notes; no live path touches Sepolia.

## Wallet path

**wagmi 2 + RainbowKit 2 (shipped).** The RainbowKit build worked and
its WalletConnect setup did not block: with
`VITE_WALLETCONNECT_PROJECT_ID` set, the default wallet list
(WalletConnect + injected) is used; without it, the modal lists
installed (EIP-6963) wallets only and the CSP names no WalletConnect
origin. The app never holds a key — every signature happens in the
visitor's wallet.

## Notes for the next agent

- All facts (name, addresses, evidence, limits, zk framing) come from
  `ui/shared/config.js` — import it, never type a hash from memory.
  `src/shared.d.ts` types the shared JS modules.
- Tokens are a verbatim copy of `ui/shared/tokens.css`
  (`src/tokens.css`); light is the default theme here (the shared
  `boot.js`, copied to `public/boot.js`, applies `wl-theme` before
  first paint). If the tokens change, re-copy both files.
- Backdrop is the shared ledger-motif scene (`ui/shared/scene.js`),
  mounted behind the main panel; the New Deal legs feed it through
  `setAppLegs()` — beads turn green only on a confirmed read.
- CSP is generated at build time in `vite.config.ts` (connect-src:
  self + the Forno RPC, WalletConnect origins only when configured). No inline script, no CDN.
- Motion is CSS transitions/keyframes only, on the token durations.
  A leg stays dashed/pending until its on-chain read-back confirms
  it.
- The DOM path for in-browser proving (click → prove → verify in a
  real browser) is exercised by this app — it was NOT executed before
  (verification/browser-proof.md). The verification agent should run
  it in a real browser.
