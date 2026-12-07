# Submission package — Caspir (Celo mainnet loop closed)

**This package is prepared, NOT filed. No filing is made in this job; filing
is Jason-only.** It is the claims package for Caspir (invoice financing) on
Celo mainnet (chain 42220) for a Loops House "Agents Open for Business"
entry. Every claim below traces to an entry in `evidence/LEDGER.md` with a
tx hash or a test run; `tests/submission.test.cjs` enforces that
mechanically.

**The end-to-end loop closed on Celo mainnet on 2026-12-07 ~08:46 WAT.**
Proof → lender-signed quote → close → Textile conversion → exact cNGN
advance to the named independent recipient, Simeon Jude, in close tx
`0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855`
(block 84728836). The close ran by the lender EOA, not a session key,
because the Altana grant failed — that is stated, not hidden. The fork and
Sepolia legs below are rehearsals of the same loop.

## Claims — only what the ledger proves

| Claim | Status | Evidence |
|---|---|---|
| Mainnet end-to-end loop closed: Simeon Jude received exactly 1,463,719,612 cNGN (the advance); settlement ends 0 cNGN / 0 USDT; tag + nonce consumed | LANDED (mainnet) | Close tx `0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855` (block 84728836, gas 451,805); fund tx `0x143b901ceb877fcd0cb7345f65317b90ed77c8b1f02bda04780ca28fc93693d9` (block 84728632); `verification/mainnet-close.json` |
| Textile firm quote + swap FILLED on mainnet: 1 USDT → 1,463,719,612 cNGN, fee 199, rate 1,463.719612 cNGN/USDT; firm quote `rfq_o4sbOZkhtQ9hxPu9` spent/filled | LANDED (mainnet) | Swap tx `0x60d1d6cf13c30b51f680ce1768bb133bd85500ece99340c74e5dd54f341d518f` (block 84728191, gas 309,595); pre-approval tx `0xf205c3cb06bda1d31d5929c378c29456d9aec12cdaa793a8defbc624f494489d` (block 84728148); `verification/mainnet-swap.json`; `verification/mainnet-firm-quote.json` |
| Mainnet Groth16 verifier deployed; fresh 1 USDT proof verifies live on it, tampered signals fail; fixture-only zkey | LANDED (mainnet) | Create tx `0x2461a6c759d92d64bbae6b6c3cc7f65abcc0139d4cf8c2765ebff5a74c73b5bd` (block 84727346, gas 506,859); bytecode sha256 `7a2bfb66d7ed4fdaf814750695384943b6536dc3ff8f9cd033e1872799d955ca`, identical to the committed build; `verification/mainnet-verifier.json`; `tests/proof.test.cjs` |
| Mainnet ERC-8004 agentId 10324 registered; ownerOf + getAgentWallet = agent wallet `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` | LANDED (mainnet) | Register tx `0xebb98ecc2510820c5e34b6e5799e9ace616dc535afccbe22722330a121d12cda` (block 84727111); setAgentURI tx `0xa3a7cf73039adca0a833c4e7e4ec8ddb87b673c3a932febd47343be3052eda5e` (block 84727113); funding tx `0xa68241c48055772669d8b0b5a3e56ea5301f8d9b114bb66c4f825c44412ad96d` (block 84727109, 0.25 CELO); `src/identity/REGISTRATION.md`; `tests/identity.test.cjs` |
| Mainnet settlement `0x8a7255018e7b707a7d49ce052bbc9a5b884f2930` deployed with payout Simeon Jude; earlier settlement `0x985e76237b6c3ea67ab01c80af1e2edf762206c3` superseded (payout address transcription typo) and never closed against | LANDED (mainnet) | Deploy tx `0xa7ba34da4fb407046d508637aa58e43eae241e95a1b7018a74647f0d694d8da9` (block 84728573); setDelegateSource tx `0x7059ae593d36ada64b4ebcc4a757154260d7a90c82a6e0e636815c2c41f8d1d5` (block 84728575); superseded deploy tx `0x436b8ec8d13a03c3215f8cbdfef3f54566dc12b06086853a6381c94f4eca8aaa` (block 84727912); `verification/mainnet-settlement.json`; `verification/mainnet-settlement-superseded.json` |
| Attribution tag OPERATIVE: suffix `[celo_b836e07bbac8 (Loops-assigned), celo_b4f5e7ee7c29 (repo-derived from etvjay/caspir)]`; the close tx decodes to both codes | OPERATIVE | Close tx `0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855`; `src/attribution/TAG.md`; `tests/attribution.test.cjs` |
| Altana session DESIGNED-ONLY; mainnet grant FAILED — relay refused before any tx (`Invalid auth item nonce, expected 1, got 0`), 0 CELO spent, no session key; the close ran by the lender EOA (the fallback) | DESIGNED-ONLY | `src/authority/SESSION.md`; `tests/authority.test.cjs`; `verification/altana-mainnet-grant.json` |
| Self NOT used: session started, no passport scan ever done, no Self attestation exists, no Self agentId on any chain; Track 3 (Self Agent ID) is not enterable | NOT USED | Session `2f240d101fa4faf5465fa9495ab55172`, expires 2026-12-07T23:24:08Z; session binds a fresh key `0xD207ECAd8300070a4949Ba4cC8a5f8430E8968F5`, not the agent key; `src/identity/REGISTRATION.md`; `tests/environment.test.cjs` |
| Sepolia rehearsal closed: 1,463,462,509 stand-in TNGN to RECIPIENT-DEV (TEST/DEV ONLY) — not real cNGN, not a Textile conversion, not a counted payout | LANDED (Sepolia, rehearsal) | Close tx `0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701` (block 43336158); `verification/sepolia-run.md`; `tests/sepolia-run.test.cjs` |
| Fork close-side settlement pays the exact 160,000,000 cNGN advance and returns 25,000,000 USDT excess to the lender | LANDED (fork) | Close tx `0x66c229505b3efe6cc0f8231b9b9f2813ecaf31dede52ce12e9c83e4566f6d364` (block 84700592); `tests/payout.test.cjs`; `src/payout/PAYOUT.md` |
| Replacement control: denials revert for binding reasons (two pre-replacement, one post-rotation); the replacement agent closes with the same quote and proof, paying exactly 160,000,000 cNGN to RECIPIENT-DEV (TEST/DEV ONLY) | LANDED (fork) | Replacement close tx `0x54c617ebc6c21fcc7a54f09f7d583270d3d94ae2590a944528f8647f9cb197dc` (block 84700678); `evidence/replacement.md`; `tests/replacement.test.cjs` |
| Uniswap control quotes work (1 WCELO → 48,212 raw USDC; 0.1 CELO → 4,829 raw USDC); Uniswap settlement is BLOCKED by design — no USDT/cNGN pool, USDT/USDC pools have zero liquidity | BLOCKED (by design) | `tests/control-uniswap.test.cjs`; `src/payout/CONTROL.md` |

## What is NOT claimed

- **No live Altana session.** The session is DESIGNED-ONLY; the mainnet
  grant was refused by the relay and the Sepolia grant the same way.
  The recorded mainnet close was executed by the lender EOA, not a
  session key. A session-key-executed close remains unverified anywhere.
- **No Self proof-of-human.** Self was not used at all. A session was
  started, but no passport scan was ever done, no Self attestation
  exists, and there is no Self agentId on any chain. The current
  session binds a fresh key, not the ERC-8004 agent key — DO-NOT-SCAN-YET.
- **No trusted setup.** The verifier is fixture-only (single-operator
  zkey). The mainnet run used it at 1 USDT with Jason's approval, so the
  risk stayed inside the run size.
- **No second mainnet run.** The close's tag is financed and its nonce
  is consumed; re-running the close would revert. The firm quote
  `rfq_o4sbOZkhtQ9hxPu9` is spent/filled — no firm quote is available
  for a new run.
- **RECIPIENT-DEV is not the independent recipient.** It is a
  team-generated TEST/DEV address
  (`0xC933D26230F9D2124b315b037c71d7DC7271EFBF`). The mainnet payout went
  to Simeon Jude (`0x60fca230712c9b6aeedb96245d192198fc41ca9e`), named by
  Jason as the independent recipient. A payout to RECIPIENT-DEV does not
  satisfy the Loops independent-user rule and must never be presented
  as one.
- **The Sepolia run is not the loop.** It used a stand-in TNGN token
  (no cNGN on Sepolia), a team-generated test recipient, a preview
  quote (no Sepolia Textile corridor), and a lender-EOA close. It
  rehearses the shape; the mainnet run is the loop.
- **The superseded settlement is not the settlement.** Deployment
  `0x985e76237b6c3ea67ab01c80af1e2edf762206c3` carries a payout-address
  transcription typo (`9b6e9e` vs Simeon's `9b6aee`); the close reverted
  Denied against it, its balances are 0/0, and it must never be closed
  against or paid.

## What is still missing for a filing (all Jason-only unless noted)

- **Independent recipient** — DONE, named: Simeon Jude
  (`0x60fca230712c9b6aeedb96245d192198fc41ca9e`), paid exactly
  1,463,719,612 cNGN in the mainnet close. Explicit consent wording
  for the submission's "Named user" field is still open.
- **Funded taker + firm Textile quote** — DONE. The taker
  (`0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd`) was funded with 1.2 USDT
  + ~1.48 CELO; the firm quote `rfq_o4sbOZkhtQ9hxPu9` was obtained and
  the swap filled. No firm quote is available for a new run.
- **Altana session grant** — NOT DONE. The mainnet grant failed
  (`Invalid auth item nonce, expected 1, got 0`); the close used the
  lender-EOA fallback. A session-key close needs the relay fixed or a
  fresh grant.
- **Self passport scan + linked-mode re-init** — NOT DONE. Jason scans
  the Self QR with the Self app ONLY after the session is re-initialised
  in linked mode with his human wallet address, so the attested key
  aligns with agentId 10324 (the current session binds a fresh key; a
  scan now would attest a distinct identity — DO-NOT-SCAN-YET).
  Track 3 is not enterable as things stand.
- **Loops-assigned tag** — DONE. `celo_b836e07bbac8` is in the suffix of
  every mainnet tx, alongside repo code `celo_b4f5e7ee7c29`; the close
  tx decodes to both.
- **Public repo** — DONE. https://github.com/etvjay/caspir, public,
  default branch `main` on GitHub (local branch `master`).
- **Video and form** — STILL MISSING. The demo video is being
  storyboarded; the Loops project is not created and nothing has been
  filed. The submission also still needs, from Jason: display name,
  payout wallet, team contacts, founder/project X handles, and
  confirmation he follows @Celo and @CeloDevs on X.

## Filing window

Loops closes Mon 7 Dec 10:00 WAT (09:00 Europe/London). Nothing has
been filed yet. The mainnet loop closed 2026-12-07 ~08:46 WAT (close
block 84728836), so the filing, if Jason chooses to make it, carries a
closed mainnet run — not a labelled partial port.
