# Sepolia evidence record — Scoped-on-Celo (assembled, task S6)

**Network:** Celo Sepolia ONLY, chain 11142220, RPC `https://celo-sepolia.drpc.org`.
No mainnet anything, no real funds. **Date assembled:** 2026-12-07 ~06:20–06:30 WAT.
**Scope:** this file assembles the S1–S5 Sepolia work into one evidence record.
It deploys nothing, signs nothing, spends nothing, and re-runs no test.
Every claim cites its source report or record (file + section); anything
without a cited source is marked UNVERIFIED. The fork evidence is separate
and untouched: `evidence/LEDGER.md`, `evidence/SUBMISSION.md`,
`evidence/replacement.md`.

## Honest limits (read first — these apply to every Sepolia claim below)

- **Not a closed loop.** Textile has NO Celo Sepolia corridor
  (mainnet-only), so there is no USDT → cNGN conversion on Sepolia.
  The recorded run settles in the stand-in TNGN ("Sepolia Test Naira"),
  NOT real cNGN. (S5 report, "Honest limits"; S1b report §"What is
  BLOCKED / UNVERIFIED".)
- **Not a counted or independent payout.** The recorded payout goes to
  RECIPIENT-DEV `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` (TEST/DEV
  only). The independent recipient is still TBD. (S5 report §6;
  `verification/sepolia-run-trace.md`, "Honest limits".)
- **Not a session-key close.** The recorded close was executed by the
  lender EOA (documented Altana fallback). The Altana session is
  BLOCKED on Sepolia and on mainnet, so no session key exists.
  (S5 report §3 req 6; S3 report §3 req 4.)
- **Fixture-only verifier.** The Groth16 verifier is built from a
  fixture-only zkey (single-operator setup), not a trusted setup —
  never use it for real financing. (S1 report §2; S5 report "Honest
  limits".)
- **Full suite is NOT green.** `npm test` is 53 pass / 16 fail / 1 skip;
  all 16 failures are fork-dead (dead Anvil, `ECONNREFUSED 127.0.0.1:8545`),
  no-regression verified against pre-Sepolia `a74b06a`. (S4 report §2;
  `verification/sepolia-checks.md` §5.)
- What the Sepolia work proves is the per-quote binding (S2/S4) plus the
  exact-advance payout mechanics (S5) against live Sepolia contracts.

## 1. Deployments (Celo Sepolia)

| Contract / entry | Address | Create / register tx | Block | Gas | Cost (CELO) | Source |
|---|---|---|---|---|---|---|
| Groth16Verifier (fixture-only zkey) | `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` | `0x63cff26fa7e9ca92030db04ed679474bcd8a66ce5353c3cf961ac94d02e8e063` | 43333399 | 506,019 | 0.02530095 | S1 report §2; `src/proof/DEPLOYMENT.md` |
| Sepolia Test Naira (TNGN stand-in, "Sepolia Test Naira", 6 decimals, 100,000 minted to lender) | `0x3D9B49d4730eB8882c793d7750187B74eE26fb88` | create `0x61fb8b68d0a0e0ca7fecb84cec994049aca9745d8fd93e49123cd97b285f60db`; mint `0xa12ea7cac15142e51c9fafb5039410f45a4e8b2cd8c607d84ee7bdb5ce78314c` | 43333908 / 43333908 | 441,309 / 68,332 | 0.02548205 (create 0.02206545 + mint 0.0034166) | S1b report §3; `src/contracts/DEPLOYMENT.md` |
| InvoiceCloseCelo settlement | `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` | create `0xe6dc69217ec0b465dc76131f150ed9e69773ae4364749718eae9f53caa9498af`; setDelegateSource `0xc5b13fe5fe9c6db3462ad79df66897eb20094682daeaf52229a104d1cee7090e` | 43333939 / 43333940 | 1,089,336 / 72,644 | 0.05809900 (create 0.05446680 + setDelegateSource 0.00363220) | S1b report §4; `src/contracts/DEPLOYMENT.md` |
| ERC-8004 registry ("AgentIdentity") | `0x8004A818BFB912233c491871b3d84c89A494BD9e` | — (pre-existing) | — | — | — | `verification/sepolia-registration.md`; S1b report §5 |

Settlement config as deployed (S1b report §4–§5; verified by config
storage slots 0–5, `cast storage`): governed / lenderSigner = lender
`0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78`; payout = RECIPIENT-DEV
`0xC933D26230F9D2124b315b037c71d7DC7271EFBF` (TEST/DEV only); verifier =
Sepolia verifier above; usdt = real Sepolia USDT
`0xd077A400968890Eacc75cdc901F0356c943e4fDb` (name "Tether USD", symbol
live `"USD₮"`, 6 decimals); cngn = TNGN stand-in above; issuer fixture,
business 7, maxInput 1,000,000,000; delegate source = registry above /
agentId **1252**.

**ERC-8004 registration (Sepolia agentId 1252):** register tx
`0xef06faff0c3b9d4669ac58d6889685159ad6ab08263ac9314859a49aebeb0db4`
(block 43332109), setAgentURI tx
`0xa7cfc30f6eb16f02c5a8d6f84035e22b58772bb703568b4cbc50a117b642885b`
(block 43332111), total 0.04882 CELO; `ownerOf(1252)` /
`getAgentWallet(1252)` = agent wallet
`0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`; `tokenURI(1252)` matches
the `data:` URI of `src/identity/agent.json` on disk (973 chars).
(`verification/sepolia-registration.md`; plan Phase 2 amendment
2026-12-07 ~05:05 WAT.)

**Orphan agentId 1253 — NOT the run's agentId.** A clean-checkout
comparison in S4 unintentionally minted a duplicate agentId **1253**
(register `0x7e11bc06f14cc7adc769ceec83de283bb42700ec1e68f87c92e2aca942ab6b4f`,
block 43335733; setAgentURI `0xf252c4a55afd5e504fe3bee7d7cf9e39b327cf64d3f266df367a0cb952b99439`,
block 43335735; cost 0.04796691 CELO). Per Ruling 20 (coordinator,
`progress.md`): 1253 is an ORPHAN — same owner (agent wallet) and the
same tokenURI document as 1252 except the Sepolia registration entry
names agentId 1253, nothing points at it (no delegate source,
settlement, or test). LEAVE IT: no cleanup tx. AgentId 1252 is untouched
(re-verified after the incident). **S5 and any filing must name 1252
explicitly, never 1253.** (S4 report §7; `verification/sepolia-checks.md` §6.)

**S1 settlement BLOCKED, then resolved by S1b.** The first settlement
deployment attempt (S1) reverted in simulation — the constructor
requires code at the USDT and cNGN addresses and the hardcoded mainnet
USDT/cNGN have no code on Sepolia (`call to non-contract address
0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`, 0 gas spent). Resolved under
coordinator Ruling 19 (OPTION 1): real Sepolia USDT for the USDT leg +
labelled TNGN stand-in for the cNGN leg, with USDT/CNGN env overrides
added to `Deployment.s.sol` (mainnet defaults preserved);
`InvoiceCloseCelo.sol` unchanged, byte-identical to the fork build.
(S1 report §3; S1b report §2–§4; `progress.md` Ruling 19.)

## 2. Checks + tests per suite

All suites run live against Sepolia (viem / `cast` against drpc
Sepolia), except the full-suite fork-dependent tests noted below.
No test in this section re-runs a broadcast in S6; figures are the
S4/S5 runs as recorded.

| Suite | Result | What it proves | Source |
|---|---|---|---|
| Identity (Sepolia) | **2/2 PASS** | `ownerOf(1252)` / `getAgentWallet(1252)` = agent wallet; `tokenURI(1252)` == disk `agent.json` (973 chars); `registerAgent()` sent no tx (idempotency no-op) | S4 report §1 Identity; `verification/sepolia-checks.md` |
| Proof (Sepolia) | **1/1 PASS** | Fresh Groth16 proof (face 200,000,000 / advance 160,000,000, 80%, business 7, asset = uint160(TNGN)) verifies against the LIVE Sepolia verifier; tampered signals (signals[8] = 4661) fail; proof generation ~4,713 ms; read-only `eth_call`s, 0 spend | S4 report §1 Proof; `src/proof/sepolia-check.cjs`; `tests/sepolia-proof.test.cjs` |
| Authority — per-quote binding | **7/7 PASS** (S2, re-run 7/7 in S4) | Denials (a) advance 170M vs proof-bound 160M → `WrongQuoteHash`; (b) fresh nonce → `WrongQuoteHash`; (c) Accept from rotated-out agent → `AcceptNotCurrentDelegate`; correct-close probe passes binding, reverts `PayoutFailed` ONLY (empty settlement); delegate rotated out and back, readback verified | S2 report §3–§4; S4 report §1 Authority; `verification/sepolia-binding.md` |
| Authority — Altana session | **3/3 PASS** (test records the BLOCKED outcome) | Relay fee quote says the wallet CAN pay (0.455109640049648322 CELO + 1.042302 Sepolia USDC vs 3.9526 CELO + 20 USDC held); grant refused before any tx, deterministically, twice identically: `Invalid auth item nonce, expected 6, got 0` (S3; S4 re-run: expected 10, got 0 — the "expected" moved with the lender's tx count, as the wrong-chain-nonce diagnosis predicts). 0 CELO spent. Session DESIGNED-ONLY. | S3 report §3; S4 report §1 Authority; `verification/sepolia-altana.md`; `src/authority/SESSION.md` |
| Payout (deployment) | **4/4 PASS** | Verifier code + live proof check; settlement code, delegate bound to Sepolia agent 1252, fresh tag/nonce unused, usdt/cngn config = real Sepolia USDT + TNGN stand-in; TNGN stand-in name/symbol/decimals + 100,000 minted to lender | S1b report §8; S4 report §1 Payout; `tests/sepolia-deploy.test.cjs` |
| Recorded run | **5/5 PASS** | See §3 below | S5 report §1, §8; `verification/sepolia-run-trace.md` |
| Full `npm test` | **53 pass / 16 fail / 1 skip (70 tests)** — NOT green | All 16 failures are fork-dead (`ECONNREFUSED 127.0.0.1:8545`, dead Anvil; 6 are the replacement-test cascade). No-regression VERIFIED by clean-checkout comparison against pre-Sepolia `a74b06a`: the clean-checkout run first failed 18 tests (the same 16 fork-dead + the 2 Sepolia identity tests failing on missing gitignored keys, `ENOENT /tmp/s4-clean/wallets/agent.key`); after the keys were copied, the identity tests passed 2/2 on the pre-Sepolia code and the 16 fork-dependent failures are identical, so the no-regression conclusion stands. The 1 skip is by design (`authority.test.cjs` live probe, gated on `ALTANA_LIVE_PROBE=1`). | S4 report §2 (as corrected by the S4 review fix loop, commit `7af93e4`); `verification/sepolia-checks.md` §5; raw traces `verification/s4-*.log` / `s4-*.txt` |

Binding re-run txs (S4 authority re-run, run start block 43335442,
fresh nonce `1796619429927`): denial (a) `0x7837d754…` block 43335450,
gas 70,190; denial (b) `0x97979887…` block 43335452, gas 70,190; denial
(c) `0xbc4b0c79…` block 43335455, gas 70,126; probe `0x0d19b767…` block
43335463, gas 332,150 (`PayoutFailed`); rotation `0xf0eedc03…` block
43335454; rotate-back `0xb4217f32…` block 43335465. (S4 report §1
Authority; `verification/sepolia-binding.md` now records this run;
the S2 trace is preserved in git commit `2d07454`.)

## 3. Recorded run (S5) — per-leg table

Source: `verification/sepolia-run-trace.md` (written by the passing
test, commit `982e5e0`); S5 report §3–§4. Run start block 43336145.
Economics: amountIn 1,000,000 raw (1 USDT); face 1,829,328,137 raw;
advance 1,463,462,509 raw (80% of face = 1,463,462,509.6 ≥ advance);
business 7; asset uint160(TNGN stand-in); fresh nonce `1796620133634`;
fresh tag `3653462144775029696539141870670799995472323142835448910185303990296268158485`;
quote digest `0x4a0f5359b9493d5e3cf1ae29eeff306d03fb8c013763952a6fedf83b4c43ae2a`;
proof generated fresh (7,120 ms) and verified against the live Sepolia
verifier before any broadcast.

| Leg | Tx | Block | Gas used | Cost | Outcome |
|---|---|---|---|---|---|
| Proof | off-chain (generated fresh for these economics; verified against the live Sepolia verifier before use, 7,120 ms) | — | — | 0 | verifies on live verifier |
| Quote + Accept | off-chain EIP-712 (lender-signed Quote, agent Accept by the current delegate; quote digest `0x4a0f5359b9493d5e3cf1ae29eeff306d03fb8c013763952a6fedf83b4c43ae2a`) | — | — | 0 | signed by lender + agent wallet |
| Funding | `0x32da1af9e93f81cd2452b19cd207582ec52fd5c5b3b2c0fff4a000bbfe93fdce` | 43336157 | 51,627 | 0.00258140 CELO | lender → settlement, exactly `1,463,462,509` raw TNGN |
| Close (lender EOA fallback) | `0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701` | 43336158 | 413,973 | 0.02069906 CELO | status `success` — settled |
| Payout | (in the close tx) | 43336158 | — | — | recipient +exactly `1,463,462,509` raw TNGN; settlement 0 TNGN / 0 USDT after |

Post-run verification (independent `cast` reads, block 43336178;
S5 report §3 req 7; re-confirmed by S6 read-only spot checks, §6):
recipient TNGN after = 1,463,462,509 raw (before 0, delta exactly the
advance); settlement TNGN = 0; settlement USDT = 0 (excess leg returned
0 — the settlement held 0 USDT); lender TNGN after = 98,536,537,491 raw
(= 100,000,000,000 − 1,463,462,509 exactly); `financed(tag)` = true;
`usedQuote(nonce)` = true; `currentDelegate()` still = agent wallet.
Close receipt logs: TNGN Transfer settlement → RECIPIENT-DEV, amount
1,463,462,509; `Financed` event carrying the same quote digest
`0x4a0f5359…` as a topic. No USDT Transfer log exists.

The close was executed by the lender EOA
`0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` (the governed caller) —
the documented Altana fallback, NOT a session-key close. (S5 report
§3 req 6.)

TDD discrimination (S5 report §1): the sabotage run
(`S5_SKIP_FUNDING=1`) left the settlement empty and the close reverted
`PayoutFailed` — close tx `0x0cc65729ef438ef5c955fd1d8bf629e2fc535fe5360c9a546497f8b5620908ec`,
block 43336097, gas 332,186, status 0, revert signature `0x3b1ab104`
(`cast sig "PayoutFailed()"` match), tag/nonce unconsumed afterwards.
Record gap, honestly noted in S5 report §6: the sabotage run's exact
"1 pass, 4 fail" summary line scrolled out of the captured tail; the
RED evidence that matters (tx hash, revert reason, unconsumed
tag/nonce) was recovered independently from chain data.

## 4. Per-leg status (Sepolia)

| Leg | Status | Evidence |
|---|---|---|
| ERC-8004 registration | **LANDED** | agentId 1252, register tx `0xef06faff…` block 43332109, setAgentURI tx `0xa7cfc30f…` block 43332111; `verification/sepolia-registration.md` |
| Groth16 verifier (80% proof) | **LANDED** | `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486`, block 43333399; live `verifyProof` true for the real proof, false for tampered signals; fixture-only zkey — never for real financing |
| Settlement (InvoiceCloseCelo) | **LANDED** | `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C`, block 43333939; delegate bound to registry + agentId 1252; config = real Sepolia USDT + TNGN stand-in |
| Per-quote binding | **LANDED** | S2 7/7 + S4 re-run 7/7; denials revert for binding reasons with real tx hashes; correct-close probe passes binding, reverts only at the empty payout |
| Altana session | **BLOCKED** | Sepolia relay: `Invalid auth item nonce, expected 6, got 0` (S3; expected 10 on S4 re-run) — deterministic, before any tx, NOT a funding refusal (quote says the wallet can pay). Mainnet relay: `insufficient_funds`, needs ~22.76 CELO. Session DESIGNED-ONLY everywhere. |
| Textile conversion (USDT→cNGN) | **BLOCKED** | NO Celo Sepolia corridor — firm quote + swap NOT RUNNABLE on Sepolia (mainnet-only). Only indicative previews verified (latest: 1 USDT → 1,463.462509 cNGN, fee 0.000199 USDT). |
| Recorded payout | **LANDED** (stand-in, TEST/DEV only) | Close `0x9b7511b4…` block 43336158, status 1; exactly 1,463,462,509 raw TNGN to RECIPIENT-DEV; settlement ends 0 TNGN / 0 USDT; tag + nonce consumed. NOT real cNGN, NOT a counted/independent payout. |

## 5. Spend reconciliation (whole Sepolia job)

Re-arithmetic-checked in S6 from the per-task reports (S1 §"Headline",
S1b "Total spend", S2 §5, S3 §5, S4 §3, S5 §5):

| Task | Spend (CELO) |
|---|---|
| S1 (verifier only; settlement attempt 0 spent) | 0.02530095 |
| S1b (TNGN 0.02548205 + settlement 0.05809900) | 0.08358105 |
| S2 (green 0.03217 + sabotage RED 0.01661) | 0.04878 |
| S3 (grant refused at prepare time) | 0 |
| S4 (binding re-runs 0.03217624 + 0.03217804 + unintended 1253 mint 0.04796691) | 0.11232119 |
| S5 (green 0.02328047 + sabotage RED 0.01660963) | 0.03989010 |
| **Total** | **0.30987329 ≈ 0.30987** |

0.02530095 + 0.08358105 + 0.04878 + 0 + 0.11232119 + 0.03989010 =
0.30987329 CELO. ✓ (Each task's spend was reconciled against balance
deltas / receipt gas figures in its own report.)

Balances after S5 (Sepolia test CELO; S5 report §5): owner ~0.8937,
agent ~0.88808, lender ~3.85847. Nonces: lender 17, agent 10.
Lender TNGN after S5: 98,536,537,491 raw (finite minted supply — one
more 1 USDT run at these economics is affordable from the minted
100,000 TNGN, but there is no mint path in scope). (S5 report §7.)

## 6. S6 read-only spot checks (this task, no tx sent)

`cast` against `https://celo-sepolia.drpc.org`, 2026-12-07 ~06:20 WAT:

| Check | Result | Matches |
|---|---|---|
| Chain ID | 11142220 | S1–S5 pre-flight |
| Settlement code | present (3,659 bytes per S1b; `cast code` output 7,321 chars incl. `0x` prefix) | S1b report §5 |
| Verifier code | present (2,095 bytes per S1; `cast code` output 4,193 chars incl. `0x` prefix) | S1 report §2 |
| Recipient (RECIPIENT-DEV) TNGN balance | 1,463,462,509 raw | S5 report §3 req 7 |
| Lender TNGN balance | 98,536,537,491 raw | S5 report §3 req 7 |
| Settlement TNGN balance | 0 | S5 report §3 req 7 |
| `financed(run tag 3653462144775029696539141870670799995472323142835448910185303990296268158485)` | true | S5 report §3 req 7 |
| `usedQuote(run nonce 1796620133634)` | true | S5 report §3 req 7 |
| `currentDelegate()` | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (agent wallet) | S5 report §3 req 7 |
| Close receipt `0x9b7511b4…` | block 43336158, gas 413,973, status 1 (success); logs: TNGN Transfer settlement → RECIPIENT-DEV amount `0x…0573aaa6d` (= 1,463,462,509) + `Financed` with quote digest `0x4a0f5359…` as topic | S5 report §3 req 7 |
| Funding receipt `0x32da1af9…` | block 43336157, gas 51,627, status 1 (success); log: TNGN Transfer lender → settlement amount 1,463,462,509 | S5 report §3 req 5 |

## 7. Review status

| Task | Implementer status | Review verdict |
|---|---|---|
| S1 | PARTIAL (verifier live, settlement blocked by constructor) | Spec **FAIL (PARTIAL)**, Quality **PASS** — `sepolia-task-S1-review.md` (failure is a wrong brief assumption, not implementer error; settlement leg later delivered by S1b) |
| S1b | DONE | Spec **PASS**, Quality **PASS**, no fix loop — `sepolia-task-S1b-review.md` |
| S2 | DONE — PASS | Spec **PASS**, Quality **PASS**, no fix loop — `sepolia-task-S2-review.md` |
| S3 | DONE — BLOCKED (relay nonce refusal) | Spec **PASS**, Quality **PASS**, no fix loop — `sepolia-task-S3-review.md` |
| S4 | DONE — PASS on all four Sepolia suites | Spec **PASS**, Quality **PASS**, fix loop docs-only applied (commit `7af93e4`: precise no-regression wording — clean-checkout run first failed 18, not 16 — and 1253 tokenURI wording) — `sepolia-task-S4-review.md` (review landed during S6, commit `71414ca`) |
| S5 | DONE — PASS (recorded run settled) | Spec **PASS**, Quality **PASS**, no fix loop — `sepolia-task-S5-review.md` (review landed during S6, commit `4d2a388`; two Minors only — M-1 RED-run summary line not captured, M-2 revert reason simulation-derived — both already honestly recorded in §8 below) |

All S1–S5 reviews are now in. No review is pending.

## 8. What is BLOCKED / UNVERIFIED

- **Altana session (both chains) — BLOCKED.** Sepolia: deterministic
  relay nonce refusal (S3/S4); mainnet: `insufficient_funds`,
  needs ~22.76 CELO. The wrong-chain-nonce diagnosis is INFERRED,
  not proven (S3 report §7): the refusal and its determinism are
  proven; the mechanism is the best-supported explanation. Whether a
  fresh (nonce-0) admin EOA would grant is UNTESTED and out of bounds
  for S3 (needs Jason's explicit decision as a new task).
- **Textile conversion on Sepolia — BLOCKED (by design).** No Celo
  Sepolia corridor; firm quote + swap are mainnet-only.
- **Full suite — NOT green.** 53/70, all 16 failures fork-dead,
  no-regression verified (S4 report §2). A green full suite needs a
  live Anvil, which S4 was told not to restart.
- **S4/S5 reviews — both DONE** (S4: Spec PASS, Quality PASS, docs-only
  fix loop applied, commit `7af93e4`; S5: Spec PASS, Quality PASS, no fix
  loop, commit `4d2a388`).
- **S2 sabotage RED-run tx hash — NOT RECORDED** (S2 report §7):
  cost reconciled via the lender balance delta; no state consumed.
- **S5 RED-run "1 pass, 4 fail" summary line — NOT CAPTURED** (S5
  report §6): RED evidence recovered independently from chain data.
- **Revert reasons in S2/S5 — surfaced by post-hoc simulation, not
  from receipts** (receipts carry no reason string; cross-checked by
  receipt status 0 and `cast sig` matches). (S2 report §7; S5 report §6.)
- **Not attempted anywhere in S1–S5:** Self passport scan; faucet
  agent-key flow; signing any challenge for any agentId other than
  Sepolia 1252; Anvil restart; `agent.json` rewrite; mainnet anything.

## Sources

- S1 report: `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S1-report.md`
- S1b report: `…/sepolia-task-S1b-report.md`
- S2 report: `…/sepolia-task-S2-report.md`
- S3 report: `…/sepolia-task-S3-report.md`
- S4 report: `…/sepolia-task-S4-report.md`
- S5 report: `…/sepolia-task-S5-report.md`
- Reviews S1/S1b/S2/S3/S4/S5: `…/sepolia-task-S{1,1b,2,3,4,5}-review.md`
  (all in — see §7)
- Records: `verification/sepolia-registration.md`,
  `verification/sepolia-funding.md`, `verification/sepolia-binding.md`,
  `verification/sepolia-altana.md`, `verification/sepolia-checks.md`,
  `verification/sepolia-run-trace.md`
- Ledger: `.superpowers/sdd/2026-12-06-scoped-celo-unified/progress.md`
  (Rulings 18/19/20)
- Plan: `docs/superpowers/plans/2026-12-06-scoped-celo-unified.md`
- S6 read-only spot checks: §6 above (command output, this task)
