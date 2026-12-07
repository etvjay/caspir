# Evidence ledger — Scoped on Celo

Scope: every leg of the Scoped-on-Celo build, with the status and the tx hash /
test run / file that proves it, plus every BLOCKED / UNVERIFIED item with its
exact reason. Ground rule: **no number here is invented** — every tx hash,
rate, amount, and block below is copied from the evidence file named in its
row, or from a `cast` read run during Task 5.2 (noted as such). Mainnet
transactions now exist (Celo mainnet, chain 42220) and are recorded in the
Mainnet loop section below; tx hashes elsewhere are Anvil-fork txs (chain
42220, `http://127.0.0.1:8545`) unless labelled Sepolia (chain 11142220).

Fork note (Ruling 15): fork state is ephemeral. Deployments and registrations
do not survive an Anvil restart. The current fork is PID 1817 (started
23:55:37 WAT 6 Dec 2026); Task 5.2 verified it live at block 84,700,679.
Addresses and agentIds below are for THIS fork; a restart changes them.

## Mainnet loop — CLOSED 2026-12-07 ~08:46 WAT (live)

The mainnet loop is closed. Simeon Jude received exactly 1,463,719,612 cNGN
in close tx `0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855`
(block 84728836). The full record is `verification/mainnet-flip-run.md`;
per-leg records are `verification/mainnet-close.json`,
`verification/mainnet-swap.json`, `verification/mainnet-firm-quote.json`,
`verification/mainnet-verifier.json`, `verification/mainnet-settlement.json`
(+ `verification/mainnet-settlement-superseded.json`) and
`verification/altana-mainnet-grant.json`.

SUPERSEDED BY THIS SECTION — notes elsewhere in this ledger written before
2026-12-07 08:46 WAT that are no longer true (kept below as history, not
rewritten): "no mainnet transaction" (scope, now fixed above); "Mainnet
registration NOT done" (ERC-8004 section); "Firm quote BLOCKED" and "No
LimitOrderReactor swap has run anywhere" and "No payout to the named
independent recipient" (Textile section); tag "PROVISIONAL" (Attribution
section); "Wallets and funds — all UNFUNDED" (balances below). The fork and
Sepolia entries remain as rehearsal history.

| Item | Evidence |
|---|---|
| ERC-8004 agentId 10324 registered (mainnet) | Funding tx `0xa68241c48055772669d8b0b5a3e56ea5301f8d9b114bb66c4f825c44412ad96d` (block 84727109, 0.25 CELO lender → agent); register tx `0xebb98ecc2510820c5e34b6e5799e9ace616dc535afccbe22722330a121d12cda` (block 84727111); setAgentURI tx `0xa3a7cf73039adca0a833c4e7e4ec8ddb87b673c3a932febd47343be3052eda5e` (block 84727113); total 0.201226188 CELO; readback ownerOf + getAgentWallet = agent wallet — `verification/mainnet-flip-run.md` |
| Groth16 verifier deployed (mainnet) | `0x6de72d84a3b6f8e9e053d4b97790613aa0fd4a01`, create tx `0x2461a6c759d92d64bbae6b6c3cc7f65abcc0139d4cf8c2765ebff5a74c73b5bd` (block 84727346, gas 506,859); bytecode sha256 `7a2bfb66d7ed4fdaf814750695384943b6536dc3ff8f9cd033e1872799d955ca`, identical to the committed build; fresh 1 USDT proof liveOk true, tampered false; fixture-only zkey — `verification/mainnet-verifier.json` |
| Settlement #2 deployed (live, mainnet) | `0x8a7255018e7b707a7d49ce052bbc9a5b884f2930`, deploy tx `0xa7ba34da4fb407046d508637aa58e43eae241e95a1b7018a74647f0d694d8da9` (block 84728573, gas 1,090,192); setDelegateSource tx `0x7059ae593d36ada64b4ebcc4a757154260d7a90c82a6e0e636815c2c41f8d1d5` (block 84728575); payout = Simeon Jude `0x60fca230712c9b6aeedb96245d192198fc41ca9e`; delegate = agent wallet, agentId 10324 — `verification/mainnet-settlement.json` |
| Settlement #1 SUPERSEDED (mainnet, DO NOT USE) | `0x985e76237b6c3ea67ab01c80af1e2edf762206c3`, deploy tx `0x436b8ec8d13a03c3215f8cbdfef3f54566dc12b06086853a6381c94f4eca8aaa` (block 84727912); payout carried a transcription typo `0x60fca230712c9b6e9edb96245d192198fc41ca9e` (`9b6e9e` vs Simeon's `9b6aee`); close reverted Denied against it; balances 0/0, no funds ever entered it — `verification/mainnet-settlement-superseded.json` |
| Textile firm quote + swap FILLED (mainnet) | Firm quote `rfq_o4sbOZkhtQ9hxPu9`: 1 USDT → 1,463,719,612 cNGN, fee 199, rate 1,463.719612, expired 2026-12-07T07:37:47Z; pre-approval tx `0xf205c3cb06bda1d31d5929c378c29456d9aec12cdaa793a8defbc624f494489d` (block 84728148); swap tx `0x60d1d6cf13c30b51f680ce1768bb133bd85500ece99340c74e5dd54f341d518f` (block 84728191, gas 309,595), status `filled`; taker USDT 1,204,550 → 204,550, cNGN 0 → 1,463,719,612 — `verification/mainnet-swap.json`, `verification/mainnet-firm-quote.json` |
| Mainnet close SETTLED | Fund tx `0x143b901ceb877fcd0cb7345f65317b90ed77c8b1f02bda04780ca28fc93693d9` (block 84728632, 0.016806816 CELO); close tx `0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855` (block 84728836, gas 451,805, 0.090812805 CELO, sender lender EOA — the Altana fallback); terms amountIn 1,000,000, advance 1,463,719,612, face 1,829,649,515, quote digest `0x6fec5c445f3524abbb58e8ca40b47638a05831af347c99e323cecc1ce0988ff6`; recipient cNGN 0 → 1,463,719,612 (gain == advance exactly); settlement 0 cNGN / 0 USDT; tag financed, nonce used, `Financed` event present; close tag codes `[celo_b836e07bbac8, celo_b4f5e7ee7c29]`; proof verified on the live mainnet verifier before use (50,002 ms) — `verification/mainnet-close.json` |
| Altana grant FAILED (mainnet) | Relay refused before any tx: `Invalid auth item nonce, expected 1, got 0`; 0 CELO spent, no session key, no grant tx — `verification/altana-mainnet-grant.json` |
| Balances after the run (mainnet, ~08:53 WAT) | Lender 29.191354 CELO (funded 30.106517, outflow 0.915163); agent 0.053450 CELO; taker 1.393656 CELO + 204,550 USDT — `verification/mainnet-flip-run.md` |
| Sepolia rehearsal (record, not the loop) | Recorded run closed tx `0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701` (block 43336158): exactly 1,463,462,509 stand-in TNGN to RECIPIENT-DEV (TEST/DEV ONLY); settlement 0/0 — `verification/sepolia-run.md`, `tests/sepolia-run.test.cjs` |

BLOCKED / UNVERIFIED (mainnet):
- **No live Altana session.** Grant failed on mainnet and Sepolia with the
  same relay error; the close ran by the lender EOA. A session-key-executed
  close remains unverified anywhere.
- **No Self attestation.** Session started, no scan, no agentId — Track 3
  not enterable.
- **No second mainnet run.** The close's tag is financed and its nonce is
  consumed; the firm quote is spent/filled.
- **No rescue function.** The settlement has no withdraw path; funds leave
  only through a successful `close()`.

## Groth16 verifier (80% proof) — LANDED (fork)

| Item | Evidence |
|---|---|
| Verifier deployed (current fork) | `0x7Cf4be31f546c04787886358b9486ca3d62B9acf`, create tx `0x5e4f3f204692f2435895bffe4f11cbe292c5e6ceab9c112ea259f99000b98120`, block 84700586, 2,095 bytes — `src/proof/DEPLOYMENT.md` |
| 80% proof verifies true | Fresh real proof (face 100, advance 80) → `true` on-chain; `tests/proof.test.cjs` (3/3) — `src/proof/DEPLOYMENT.md`, `verification/task1-verification.md` |
| Tampered signals rejected | Signal 8 → 4661 → `false`; 81% advance rejected at prove() time — `tests/proof.test.cjs`, `verification/task1-verification.md` |
| Fixture-only zkey, NOT a trusted setup | Single-operator setup; never use for real financing — `src/proof/DEPLOYMENT.md`, `src/proof/README.md` |

BLOCKED / UNVERIFIED: none on the fork. The ORIGINAL deployment
`0x9c65f85425c619A6cB6D29fF8d57ef696323d188` (create tx
`0xed38885be7fed2aa5ad8fce93dd73f76fac2683a6966c68287b5529b4b17b4cd`, block
84695562) is on the dead Anvil PID 3367 — it has no code on the current fork
and must not be used.

## ERC-8004 identity — LANDED (fork + Sepolia)

| Item | Evidence |
|---|---|
| agentId 10310 registered (current fork) | Register tx `0x8c09b151352052a275d952fffa65cc267e0e2a1ec78aa924ff2b89b9b16182c4`, block 84700584, from the agent key; setAgentURI tx `0x27f7fa1929366f2a9c40864c603a188b31368903924009aa49f72f2019861adb`, block 84700585 — `src/identity/REGISTRATION.md` |
| owner + agentWallet = agent key | `ownerOf(10310)` and `getAgentWallet(10310)` both return `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` — verified by `cast` in Task 5.2 on the live fork; `src/identity/REGISTRATION.md`, `tests/identity.test.cjs` |
| Registry | `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` (Celo mainnet deployment, chain 42220) — `src/identity/REGISTRATION.md` |

BLOCKED / UNVERIFIED:
- **Sepolia identity LANDED 2026-12-07 ~05:05 WAT** (was BLOCKED, Ruling
  12): agent key funded with 1 Sepolia CELO (transfer `0x503c36cb…`),
  registered as agentId `1252` on registry
  `0x8004A818BFB912233c491871b3d84c89A494BD9e` (register tx
  `0xef06faff…`, block 43332109; setAgentURI tx `0xa7cfc30f…`, block
  43332111; total 0.04882 CELO; balance 0.95118 CELO). Full record:
  `verification/sepolia-registration.md`. The faucet agent-key flow is
  STILL blocked: it needs a MAINNET registration with our wallet set;
  our fork registration is not on real mainnet, and neither is the
  Sepolia one. Never sign for agentId 2 (its challenge returns a
  different wallet, `0x1be93C700dDC596D701E8F2106B8F9166C625Adb`).
- **Mainnet registration NOT done**: needs Jason's explicit approval for
  that exact tx + funds. No mainnet tx exists.
- agentId 10308 (register tx
  `0x79ab8576ab39f8f66302de81520441b5d4e6d035a345f27b33593f66b9b463c2`, block
  84695564) is on the dead fork PID 3367 — superseded by 10310 on the
  current fork.
- `totalSupply()` on the fork registry reverts (cause UNVERIFIED, proxy /
  implementation quirk); nothing depends on it.

## Self Agent ID — STARTED (scan Jason-only)

| Item | Evidence |
|---|---|
| Session started | Session `2f240d101fa4faf5465fa9495ab55172`, stage `handoff_opened`, created 2026-12-06T23:24:08Z, expires 2026-12-07T23:24:08Z; SelfAgentRegistry `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` — `src/identity/REGISTRATION.md` |
| Session binds a FRESH key, not the agent key | Session agent `0xD207ECAd8300070a4949Ba4cC8a5f8430E8968F5` ≠ ERC-8004 agent key `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` — `src/identity/REGISTRATION.md` |
| Registry address + code on the fork | SelfAgentRegistry `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` verified present on the fork — `tests/environment.test.cjs` |

BLOCKED / UNVERIFIED:
- **Passport scan Jason-only and DO-NOT-SCAN-YET** (Ruling 14): a scan now
  would attest the fresh session key, a distinct identity from agentId
  10310. Whether Loops requires the same key for both is UNVERIFIED.
  Resolution needs Jason's human wallet address to re-init in linked mode
  and align keys.
- Whether the Self Hub honours the 1440-minute TTL is UNVERIFIED (re-init
  with the default 30-minute TTL immediately before scanning if the scan
  fails as expired).
- An earlier 30-minute session (`287bda2da6083bccf7c6181cce2d14ba`) was
  superseded and expired unscanned.

## Altana session — DESIGNED-ONLY (live grant BLOCKED)

| Item | Evidence |
|---|---|
| Session designed, allowlist + cap + expiry | Allowlist: settlement `close` (`0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94`, selector `0x187ec212`) + Textile LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` (to-only) + USDT `transfer`/`approve` only; spend cap exactly the advance per token per day; 24h expiry; one-step revoke — `src/authority/SESSION.md`, `tests/authority.test.cjs` (8/8) |
| KeyStore present on fork | `0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c`, 8,756 bytes — `src/authority/SESSION.md` |

BLOCKED / UNVERIFIED:
- **Live grant BLOCKED**: relay refused before any transaction —
  `AltanaError insufficient_funds: Not enough CELO for the registration:
  needs about 22.755482 CELO, you have 0 CELO` (attempted 2026-12-07
  00:56 WAT). No tx was sent, no funds moved. To grant live (Jason-only):
  fund the wallet with ~23 CELO on Celo mainnet, then grant with the lender
  signer as explicit admin. The SDK has no Anvil-fork mode (hardcoded real
  relay + public RPC), so no live grant can ever land on the fork.
- **KeyStore registration NOT REGISTERED** — no grant executed.
- Live grant/revoke paths and `execute()` under a live grant are
  UNVERIFIED until a funded mainnet grant.
- USDT transfer recipient is NOT constrained by the allowlist (only the
  spend cap bounds misdirection); the allowlist cannot express per-quote
  binding — that is `close()`'s job (`src/contracts/BINDING.md`).

## Textile payout (USDT→cNGN) — PARTIAL

| Item | Evidence |
|---|---|
| Live RFQ preview (read-only, no tx) | `POST /v2/rfq/preview`, 2026-12-07 00:41:58 UTC: 100 USDT → **146,355.108009 cNGN** at **1,463.55108009 cNGN/USDT**, fee **0.019996 USDT** (~2 bps), maker depth ~24,871.39 USDT; no preview expiry (indicative only). Re-check 00:48:47 UTC: rate 1,463.26191187 — the live rate moves. Parsing covered by `tests/payout.test.cjs` — `src/payout/PAYOUT.md` |
| Fork close-side settlement EXECUTED | Close tx `0x66c229505b3efe6cc0f8231b9b9f2813ecaf31dede52ce12e9c83e4566f6d364`, block 84700592, to `0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94`: recipient (Anvil account 2, `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`) +exactly 160,000,000 cNGN; lender +25,000,000 USDT (amountIn 100,000,000 minus 75,000,000 spent — not the full amountIn); contract USDT 0 — `src/payout/PAYOUT.md`, `tests/payout.test.cjs` (11/11) |
| Funding-model gate holds | Exact advance + excess return, no over-refund — `src/payout/PAYOUT.md` |

BLOCKED / UNVERIFIED:
- **Firm quote BLOCKED (Jason-only)**: `getFirmQuote()` refuses without a
  funded taker wallet + ~12h proof-of-control signature (or a Textile
  partner API key). Taker `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd` is
  unfunded (0 CELO on mainnet, verified via Forno in Task 5.2). No firm
  quote was attempted and none exists.
- **No LimitOrderReactor swap has run anywhere** — live or fork. The
  tag-append is proven only against a stubbed executor (labelled
  simulated). The fork run proves the close-side settlement given converted
  balances, not the swap.
- The fork funding fixture (75 USDT spent → 170 cNGN) does NOT mirror the
  live preview (100 USDT → ~146,355 cNGN); it is sized to exercise the
  funding-model gate, not a conversion at the preview rate.
- **No payout to the named independent recipient** (still TBD). The fork
  close pays the deployment's configured payout, Anvil account 2 — a TEST
  account. A counted payout needs a redeploy with payout set to the
  independent recipient.
- Textile has NO Celo Sepolia corridor (only BSC 97 + Base Sepolia 84532)
  — no Sepolia Textile leg was attempted.
- The live firm-quote + live session swap path is implemented but
  UNVERIFIED end to end until a funded run.

## Attribution tag (ERC-8021) — PROVISIONAL

| Item | Evidence |
|---|---|
| Tag derived | `celo_6da5a2dee2e2` from candidate entry repo `etvjay/scoped-celo` via `codeFromRepo` (`"celo_" + sha256("etvjay/scoped-celo").hex.slice(0, 12)`); derivation independently verified by sha256sum — `src/attribution/TAG.md`, `src/attribution/tag.cjs`, `tests/attribution.test.cjs` (7/7) |
| Fork probe tx decodes to the tag | Probe tx `0x0f19c49c015d17add223eea9395f96373a832d18d3261deaf07c86f19d33fc1c`, block 84700605, status success; `decodeTag` returned `celo_6da5a2dee2e2` — `tests/attribution.test.cjs` (proves the decode; the test generates a fresh probe tx each run, so this hash is recorded in the Task 4.3 report, not in the test file) |

BLOCKED / UNVERIFIED:
- **PROVISIONAL — NOT credited until the Loops-assigned code is in the
  suffix.** The tag is self-serve (no organiser-issued code needed), but
  BUILDERS.md warns a Loops-assigned code at registration MUST be in the
  suffix or txs won't be credited. The final code MUST be re-derived from
  the actual public repo once Jason creates it; a code from the wrong repo
  name tags transactions that credit nobody.
- No live Textile swap exists to tag; the swap-leg tag is proven only via
  a simulated executor.
- `decodeTag` reads only outer tx input; bundler/relayer inner txs decode
  null by design (inner decoder out of scope).

## Replacement control — LANDED (fork)

| Item | Evidence |
|---|---|
| Denial (a): advance above the bound reverts | Advance 170,000,000 vs proof-bound 160,000,000 (80% of face 200,000,000), fresh lender + agent signatures → tx `0x9a47958183f99e5ef7113feb4c2d80e64c0322923f92c823d72e49340e72ef82`, block 84700674, receipt status 0x0 (reverted), reason `WrongQuoteHash` — `evidence/replacement.md`; status verified by `cast` in Task 5.2 |
| Denial (b): quote outside the proof hash reverts | Fresh nonce (quote digest differs from the proof-bound digest), same advance/recipient/deadline/proof → tx `0x1dba9a31363ef037046f9d39b59bdfad6df8efe351f4dd7f615cfb3488e3fe82`, block 84700675, status 0x0, reason `WrongQuoteHash` — `evidence/replacement.md` |
| Rotation via real ERC-8004 | `setAgentWallet(agentId, newWallet, deadline, signature)` with EIP-712 `AgentWalletSet` proof from the new wallet; rotation tx `0xfca966346ca1894ebb40733aa5c5b958c604c8f39044844c4da1e2c5882abfac`, block 84700676; agentId 10310 unchanged; delegate source not re-pointed — `evidence/replacement.md` |
| Denial (c): rotated-out agent reverts | Accept signed by the pre-replacement agent → tx `0x94cd48d2c2c1cfa8b27b706f05e4a51b3858c98cd41bfc324015782ee7a27bff`, block 84700677, status 0x0, reason `AcceptNotCurrentDelegate` — `evidence/replacement.md` |
| Replacement close pays the exact advance | Same quote + proof, new delegate's Accept → tx `0x54c617ebc6c21fcc7a54f09f7d583270d3d94ae2590a944528f8647f9cb197dc`, block 84700678, status 0x1, tag `celo_6da5a2dee2e2`; exactly **160,000,000 cNGN to RECIPIENT-DEV (TEST/DEV ONLY)**; **25,000,000 USDT excess to the lender**; contract USDT 0 — `evidence/replacement.md`; status verified by `cast` in Task 5.2 |
| Delegate restored after the run | Rotate-back tx `0x3c945f89ca49aef90e71e83c62d769e73f016504b07990f6c46e3adde2041173`, block 84700679 — `evidence/replacement.md` |
| Fresh deployment for the trace | Settlement `0x262e2b50219620226c5fb5956432a88fffd94ba7`, verifier `0xC32609C91d6B6b51D48f2611308FEf121B02041f`; `currentDelegate()` verified as the agent wallet before rotation — `evidence/replacement.md` |
| Bound deployment (reference) | `0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94`, create tx `0x36fb04520795996311e36566389eb8a5650722e90d5cc14439d92491faf17dc0`, block 84700590; `setDelegateSource` tx `0xdcf61bf56441aa7d038b70e4ac2f336fd3a12fd705ef61e2c1c63f4d63a27e03`, block 84700591; `currentDelegate()` = agent wallet — verified by `cast` in Task 5.2; `src/contracts/DEPLOYMENT.md`, `src/contracts/BINDING.md`, `tests/replacement.test.cjs` (7/7) |

Two runs, one trace — correction: the Task 5.1 evidence exists in TWO
on-chain runs of the same trace (the suite self-deploys on every run).
`evidence/replacement.md` records the LATEST run (blocks 84700674–84700679,
cited above). That latest run is a REGENERATED run of the same trace, NOT
the run recorded at the reviewed Task 5.1 commit `87eb896` — that one is the
EARLIER run below (replacement close `0x6b920f8d…`, block 84,700,665). The
ledger cites the latest run as the recorded trace; the label "Task 5.1
recorded run" must not be read as the run from commit `87eb896` (review I-1,
2026-12-07 01:40 WAT). `src/contracts/DEPLOYMENT.md` records the EARLIER run
(settlement `0xbee6ffc1e8627f51ccdf0b4399a1e1abc5165f15`; denials
`0x98ce8cd5863ee19d1dbc7db51daa57fa16a5c8e6c4078c859e8e66fa2d3a8db3`,
`0xe190912f738e1a0644cc686a6976a4c8807fca46440e04d5c52c86cc455f6b91`,
`0x074d6a7d71abd918a7698d7bda7dbb7cd293b201b1ba28ef2f0c43c78d086c18`;
rotation `0x6838e9e9fd3508440267acb44540d4c2380e2ebe9f86a21ac9c6bcf89fe3aa9d`;
replacement close `0x6b920f8ddafaa0b6c1b60653c3863e673f61c127473a468a46fd0f7cdd082511`,
block 84,700,665). Both runs exist on the fork (verified by `cast` in Task
5.2); both paid the same amounts to the same TEST/DEV recipient. The ledger
cites the latest run as the recorded trace. Fork cNGN balances are
cumulative across repeated test runs (RECIPIENT-DEV held 960,000,000 cNGN
= 6 × 160,000,000 at the first Task 5.2 check, and 1,280,000,000 = 8 ×
160,000,000 after this task's two full-suite re-runs — each run pays
160,000,000 once) — the per-run figure is 160,000,000, not the balance.

**Regeneration warning: `evidence/replacement.md` is rewritten by every
`npm test` run.** `tests/replacement.test.cjs` self-deploys a fresh
settlement + verifier and overwrites the file with the new run's addresses
and tx hashes (this task's two full-suite runs regenerated it twice — latest
close `0x435f17f12daef06195c6ff8c5746e84308bbff73bf149f803a9179f721690d49`,
block 84700704 — and it was restored with `git checkout` afterwards). The
hashes cited in this ledger are the Task 5.1 recorded run, which remains
on-chain at blocks 84700674–84700679 and verifiable by `cast` regardless of
what the file currently holds after a later test run. Do not "fix" this
ledger to match a regenerated file — the ledger pins the reviewed run.

BLOCKED / UNVERIFIED:
- **Altana session grant NOT run** (DESIGNED-ONLY, see above). The close was
  executed by the test harness (lender EOA via `executePayout`), not a
  session key. What the control proves is the on-chain binding in `close()`.
  A session-key-executed close remains unverified until a funded mainnet grant.
- **Textile firm quote / swap NOT run** (BLOCKED, see above).
- **No payout to an independent recipient.** RECIPIENT-DEV is a
  team-generated TEST/DEV address. No payout to it is presented anywhere as
  an independent-recipient payout.
- Superseded deployments (DO NOT USE): `0x33E45b187da34826aBCEDA1039231Be46f1b05Af`
  (unbound close, no binding checks) and
  `0x0c626FC4A447b01554518550e30600136864640B` (fail-open build) —
  `src/contracts/DEPLOYMENT.md`.

## Uniswap settlement — BLOCKED (by design)

| Item | Evidence |
|---|---|
| No USDT/cNGN pool exists | `getPool` returns the zero address at fee 500, 3000, 10000; `quoteExactInputSingle` USDT→cNGN reverts — `src/payout/CONTROL.md`, `verification/task1-verification.md` |
| USDT/USDC pools exist but have zero liquidity | Fee 500 `0x2392AE4Ba6Daf181CE7343d237b695CdF525E233`, fee 3000 `0x9AfAc41cbd701a184a74475Aa8BDcda6a1a564a1` — `liquidity() → 0`; every quote reverts — `src/payout/CONTROL.md`, `verification/task1-verification.md` |
| Control leg works (quoter + RPC path) | 1 WCELO → **48,212 raw USDC** (0.048212); 0.1 CELO → **4,829 raw USDC** (0.004829) on the fork, block 84,700,605 — `src/payout/CONTROL.md`, `tests/control-uniswap.test.cjs` (3/3) |

BLOCKED / UNVERIFIED: the Uniswap settlement leg is dead by design (Decision
record, `docs/superpowers/plans/2026-12-06-scoped-celo-unified.md` lines
13–15; Ruling 1). CELO→USDC is a control/fallback + fee-path leg only — it
pays no local currency and scores zero on Track 1. There is deliberately no
swap function in `src/payout/uniswap-control.cjs`; the control leg executes
no swap, spends nothing, signs nothing, broadcasts nothing. Do not implement
a Uniswap settlement leg without new liquidity.

## Wallets and funds — all UNFUNDED

| Wallet | Address | Mainnet balance (verified via Forno in Task 5.2, read-only) |
|---|---|---|
| Agent key | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` | 0 CELO |
| Taker | `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd` | 0 CELO |
| Lender | `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` | 0 CELO |

No mainnet tx anywhere. Faucets UNCLAIMED: CELO (code PM2M4C) and USDT
(code QXO4ND) claim attempts were BLOCKED — FaucetDrops pages are JS apps
with no address field (drip only to a browser-connected wallet); faucets
active until ~10:00 WAT Mon 7 Dec. No faucet exists for cNGN, IDRX, or any
wFIAT — only via Textile conversion. No private key or mnemonic is recorded
in this repo (`wallets/` and `*.env` are gitignored).

## Task 5.2 verification (this task, 2026-12-07 ~02:30–02:45 WAT)

Fresh `cast` reads against the live fork (PID 1817, block 84,700,679,
chainId 42220), all recorded above where they apply:

- Replacement-trace txs (latest run): denials status 0x0, replacement close
  status 0x1, all to settlement `0x262e2b50219620226c5fb5956432a88fffd94ba7`.
- Earlier-run txs (`0x6b920f8d…` close, `0x6838e9e9…` rotation): status 0x1,
  to `0xbee6ffc1e8627f51ccdf0b4399a1e1abc5165f15` / the registry.
- 4.2 close tx `0x66c22950…`: status 0x1, block 84700592, to `0xA21DDc…`.
- 4.3 probe tx `0x0f19c49c…`: status 0x1, block 84700605.
- `currentDelegate()` on `0xA21DDc…` = agent wallet;
  `ownerOf(10310)` = `getAgentWallet(10310)` = agent wallet.
- Code present: verifier `0x7Cf4be31…` (2,095 bytes), settlement
  `0xA21DDc…` (3,659 bytes), both 5.1 deployments (3,659 / 2,095 bytes).
- Mainnet (Forno, read-only): agent, taker, lender all 0 CELO.
- Last tx on the fork at the time of the cast checks was the
  replacement-trace rotate-back, block 84700679. This task's two full-suite
  re-runs afterwards advanced the fork to block 84,700,705 (the replacement
  test self-deploys on every run) and regenerated `evidence/replacement.md`
  twice; the file was restored to the Task 5.1 recorded version with
  `git checkout` — see the regeneration warning in the Replacement control
  section above.
- Full suites run in this task (fresh, after the docs were written):
  `npm test` 48 pass / 0 fail / 1 skipped (49 tests); `forge test
  --fork-url http://127.0.0.1:8545` 19 passed / 0 failed. The 1 skip is the
  pre-existing Altana live-grant probe (`ALTANA_LIVE_PROBE=1`).
