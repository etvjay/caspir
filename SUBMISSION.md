# Submission package — Scoped on Celo (labelled partial port)

**This package is prepared, NOT filed. No filing is made in this job; filing
is Jason-only.** It is a labelled partial port of etvjay/scoped
(invoice financing) to Celo mainnet (chain 42220) for a Loops House "Agents
Open for Business" entry. Every claim below traces to an entry in
`evidence/LEDGER.md` with a tx hash or a test run; `tests/submission.test.cjs`
enforces that mechanically. Nothing here is a mainnet claim: no mainnet
transaction was sent, no real funds were spent, and every tx hash cited is an
Anvil-fork tx.

**There is no end-to-end claim in this package.** No payout has gone to a
named, consented, independent recipient, and no end-to-end loop
(proof → quote → Altana-scoped close → Textile conversion → exact cNGN
advance to the independent recipient) has run. What ran is recorded per leg
below.

## Claims — only what the ledger proves

| Claim | Status | Evidence |
|---|---|---|
| Groth16 80% proof verifies on the fork; tampered public signals are rejected | LANDED (fork) | Create tx `0x5e4f3f204692f2435895bffe4f11cbe292c5e6ceab9c112ea259f99000b98120` (block 84700586); `tests/proof.test.cjs`; `src/proof/DEPLOYMENT.md` |
| ERC-8004 agentId 10310 registered on the fork; owner and agentWallet are the agent key `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` | LANDED (fork) | Register tx `0x8c09b151352052a275d952fffa65cc267e0e2a1ec78aa924ff2b89b9b16182c4` (block 84700584); `src/identity/REGISTRATION.md`; `tests/identity.test.cjs` |
| Self Agent ID session started (scan Jason-only, DO-NOT-SCAN-YET — the session binds a fresh key `0xD207ECAd8300070a4949Ba4cC8a5f8430E8968F5`, not the agent key) | STARTED | Session `2f240d101fa4faf5465fa9495ab55172`, expires 2026-12-07T23:24:08Z; `src/identity/REGISTRATION.md`; `tests/environment.test.cjs` |
| Altana session designed (allowlist, exact-advance spend cap, 24h expiry); live grant BLOCKED — relay refused for insufficient funds | DESIGNED-ONLY | `src/authority/SESSION.md`; `tests/authority.test.cjs` |
| Textile RFQ preview prices 100 USDT → 146,355.108009 cNGN at 1,463.55108009 cNGN/USDT (read-only, indicative only) | PARTIAL | `src/payout/PAYOUT.md`; `tests/payout.test.cjs` |
| Fork close-side settlement pays the exact 160,000,000 cNGN advance and returns 25,000,000 USDT excess to the lender | LANDED (fork) | Close tx `0x66c229505b3efe6cc0f8231b9b9f2813ecaf31dede52ce12e9c83e4566f6d364` (block 84700592); `tests/payout.test.cjs`; `src/payout/PAYOUT.md` |
| Attribution tag `celo_6da5a2dee2e2` is PROVISIONAL; a fork probe tx decodes to it | PROVISIONAL | Probe tx `0x0f19c49c015d17add223eea9395f96373a832d18d3261deaf07c86f19d33fc1c` (block 84700605); `tests/attribution.test.cjs`; `src/attribution/TAG.md` |
| Replacement control: denials revert for binding reasons (two pre-replacement, one post-rotation); the replacement agent closes with the same quote and proof, paying exactly 160,000,000 cNGN to RECIPIENT-DEV (TEST/DEV ONLY) | LANDED (fork) | Replacement close tx `0x54c617ebc6c21fcc7a54f09f7d583270d3d94ae2590a944528f8647f9cb197dc` (block 84700678); `evidence/replacement.md`; `tests/replacement.test.cjs` |
| Uniswap control quotes work (1 WCELO → 48,212 raw USDC; 0.1 CELO → 4,829 raw USDC); Uniswap settlement is BLOCKED by design — no USDT/cNGN pool, USDT/USDC pools have zero liquidity | BLOCKED (by design) | `tests/control-uniswap.test.cjs`; `src/payout/CONTROL.md` |

## What is NOT claimed

- **No end-to-end loop.** The independent recipient is still TBD. The only
  payouts on record went to RECIPIENT-DEV (`0xC933D26230F9D2124b315b037c71d7DC7271EFBF`),
  a team-generated TEST/DEV address, and to Anvil test account 2
  (`0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`). A payout to RECIPIENT-DEV
  does not satisfy the Loops independent-user rule and must never be
  presented as one.
- **No live Textile swap.** No firm quote exists and no LimitOrderReactor
  swap has run anywhere. The fork settlement proves the close side given
  converted balances, not the swap.
- **No live Altana session.** The session is DESIGNED-ONLY; the live grant
  was refused by the relay. Recorded closes were executed by the lender EOA
  via the test harness, not a session key.
- **No mainnet transaction.** All wallets are unfunded on mainnet.
- **No trusted setup.** The verifier is fixture-only (single-operator zkey).
- **No Sepolia leg except identity.** Sepolia ERC-8004 registration
  landed 2026-12-07 (agentId `1252`); every other Sepolia leg is unbuilt.
- **No credited attribution.** The tag is PROVISIONAL until the
  Loops-assigned code is in the suffix and the entry repo exists.

## What is missing for a filing (all Jason-only unless noted)

- **Independent recipient** — a named, consented, independent recipient
  outside the team; the settlement must be redeployed with payout set to
  them (constructor-only, no setter).
- **Funded taker + firm Textile quote** — fund the taker wallet
  (`0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd`) with USDT (+ CELO for gas),
  sign the ~12h Textile proof-of-control, obtain a firm quote, and execute
  within its 60 s TTL.
- **Altana session grant** — fund the wallet with ~23 CELO on Celo mainnet
  and grant the session with the lender signer as admin.
- **Self passport scan + linked-mode re-init** — Jason scans the Self QR
  with the Self app ONLY after the session is re-initialised in linked
  mode with his human wallet address, so the attested key aligns with
  agentId 10310 (the current session binds a fresh key; a scan now would
  attest a distinct identity — DO-NOT-SCAN-YET, Ruling 14).
- **Loops-assigned tag code** — re-derive the ERC-8021 tag from the actual
  entry repo and put the Loops-assigned code in the suffix, or the txs will
  not be credited.
- **Public repo** — create the entry repo (determines the final tag code) and
  publish this code there.
- **Video and form** — record the demo video and file the Loops form.
- A tagged EOA tx to the named, consented, independent recipient — the
  precondition for any end-to-end claim. There is none yet.

## Filing window

Loops closes Mon 7 Dec 10:00 WAT; per the plan, no labelled partial port is
filed after 08:00 WAT Mon 7 Dec. This package does not file anything. If Jason
chooses to file, he files this labelled partial port as-is — with the missing
items above stated, not hidden — and only before 08:00 WAT Mon 7 Dec.
