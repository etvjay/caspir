# Review — Sepolia task S5: recorded Sepolia run

**Reviewer:** independent review (coordinator-dispatched), 2026-12-07 ~06:25 WAT.
**Scope:** commits `5b5dba3`, `982e5e0`, `d342d06` (parent `a45256d`), per
`.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S5-review-brief.md`.
**Method:** read the report, the brief, and `verification/sepolia-run-trace.md`;
checked every claim against (a) the diff of the three commits and (b) live
READ-ONLY RPC against `https://celo-sepolia.drpc.org` (chain 11142220) via
viem read calls and receipt inspection. `tests/sepolia-run.test.cjs` was NOT
re-run (a re-run is a new funded run). Nothing was signed, spent, or
broadcast. Working tree untouched except this file (verification scripts were
run from `/tmp` via a transient copy that was deleted afterwards;
`git status` clean at the end of review).
**Note on HEAD:** the repo HEAD at review time is `665c3f8` (coordinator
"S5 DONE-PASS … dispatch S5 review + S6" commit on top of `d342d06`); the
three commits under review are unchanged at their cited hashes.
**Note on tracking:** `.superpowers/` is gitignored (`.gitignore:7`), but
its S5 files are tracked via force-add (as with the S3/S4 reviews); this
review file likewise needs `git add -f` to commit.

## Verdicts

- **Spec verdict: PASS** — all 8 brief requirements met, with on-chain evidence.
- **Quality verdict: PASS** — test, trace, and report are sound; the two
  disclosed record gaps are honest and compensated (see Findings).
- **Fix loop needed: NO.**

## 1. Commits and diff — verified

| Commit | Matches report table | Files |
|---|---|---|
| `5b5dba3` test: failing Sepolia recorded run (TDD RED) | Yes | `tests/sepolia-run.test.cjs` (+625) |
| `982e5e0` test: Sepolia recorded run passes 5/5 + trace | Yes | `verification/sepolia-run-trace.md` (+100) |
| `d342d06` docs: S5 report | Yes | `.superpowers/sdd/…/sepolia-task-S5-report.md` (+276) |

- `git diff --stat a45256d..d342d06`: exactly those 3 files, 1,001 insertions,
  0 deletions. No other file touched.
- `InvoiceCloseCelo.sol` untouched; `agent.json` untouched; no fork test
  touched. No mainnet chain ID (`42220`) anywhere in the diff; the only
  chain ID in any write path is `11142220`, and the only RPC is the Sepolia
  drpc URL. No mainnet relay in any write path.
- No secrets / key material in the diff: no `wallets/` content, no `*.key`
  file, no 64-hex private key. The test reads keys at run time only
  (`tests/sepolia-run.test.cjs:214`, `loadKey` from `wallets/<name>.key`);
  key values appear nowhere in the committed files.
- `agentId 1252` everywhere the run's agent is named; `1253` appears only
  as "NOT the orphan 1253" / "never the orphan 1253" (report, test
  assertion message, trace) — Ruling 20 respected.

## 2. On-chain verification (live RPC, block 43336309 at review)

All figures below were re-read by this reviewer from drpc Sepolia, not
copied from the report.

### Green close `0x9b7511b4…` — CONFIRMED

- Receipt: status `success`, block **43336158**, gasUsed **413,973**,
  effectiveGasPrice 50,001,000,000 wei (50.001 gwei), cost
  20,699,063,973,000,000 wei = **0.02069906 CELO** ✓.
- Sender (tx `from`): lender EOA `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` ✓;
  `to` = settlement `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C`; tx nonce 16.
- Logs (exactly 2, no USDT log):
  1. TNGN `Transfer` (topic `0xddf252ad…`): settlement →
     RECIPIENT-DEV `0xC933D26230F9D2124b315b037c71d7DC7271EFBF`, data
     `0x…0573aaa6d` = **1,463,462,509** ✓.
  2. `Financed` from the settlement: topic[1] =
     `0x0813c94a9647ba6a720ff7936b0ddda725a2000fb94507e8b6b64bd1a43eb615`
     = the green run tag
     `3653462144775029696539141870670799995472323142835448910185303990296268158485`
     (verified by converting the decimal tag to hex) ✓; topic[2] = quote
     digest `0x4a0f5359b9493d5e3cf1ae29eeff306d03fb8c013763952a6fedf83b4c43ae2a` ✓;
     topic[3] = recipient ✓; data `0x…0573aaa6d` = advance 1,463,462,509 ✓.
- Decoded close calldata (independent decode by reviewer): amountIn
  `1,000,000`, advance `1,463,462,509`, recipient RECIPIENT-DEV, deadline
  `1796706533`, nonce **`1796620133634`**, signals[0] = green tag ✓.
  The on-chain success also corroborates the off-chain claims that the
  lender quote signature, the agent Accept signature, and the Groth16
  proof all verified: `WrongLenderSignature`, `AcceptNotCurrentDelegate`,
  and `InvalidProof` would each have reverted the close.

### Funding `0x32da1af9…` — CONFIRMED

- Receipt: status `success`, block **43336157**, gasUsed **51,627**,
  effectiveGasPrice 50.001 gwei, cost 2,581,401,627,000,000 wei =
  **0.00258140 CELO** ✓. Sender lender EOA, tx nonce 15, `to` = TNGN.
- Log: single TNGN `Transfer` lender → settlement, data `0x…0573aaa6d` =
  **1,463,462,509** ✓.

### RED close `0x0cc65729…` — CONFIRMED

- Receipt: status **`reverted` (0)**, block **43336097**, gasUsed **332,186**,
  effectiveGasPrice 50.001 gwei, cost 16,609,632,186,000,000 wei =
  **0.01660963 CELO** ✓. Sender lender EOA, tx nonce 14. No logs (revert).
- Decoded calldata (independent decode by reviewer): amountIn `1,000,000`,
  advance `1,463,462,509`, recipient RECIPIENT-DEV, deadline **`1796706476`**,
  nonce **`1796620076910`**, signals[0] =
  `2565252874447415924722933676548014092972820420525141684697603913520181771692`
  — exactly the RED terms/tag the report states ✓.
- Revert reason `PayoutFailed`: the selector cross-checks —
  `keccak256("PayoutFailed()")` first 4 bytes = **`0x3b1ab104`**, matching the
  report's `cast sig` claim (verified by this reviewer with viem, since
  `cast` is not installed on this VM). The reason itself is **not** in the
  receipt (reverted receipts carry no reason string); it comes from the
  test's post-hoc `simulateContract` path, exactly as the report discloses
  (§6) and the test implements (`tests/sepolia-run.test.cjs:449`). The
  reason is therefore corroborated by selector + simulation method + status
  0, not directly observed in the receipt — correctly labelled, see Finding M-2.

### Post-run state — CONFIRMED (read at block 43336309)

| Check | On-chain now | Report claim | Result |
|---|---|---|---|
| Recipient TNGN | **1,463,462,509** raw | 1,463,462,509 (before 0) | ✓ |
| Settlement TNGN | **0** | 0 | ✓ |
| Settlement USDT | **0** | 0 | ✓ |
| Lender TNGN | **98,536,537,491** raw | 98,536,537,491 (= 100,000,000,000 − 1,463,462,509) | ✓ |
| `financed(greenTag)` | **true** | true | ✓ |
| `usedQuote(1796620133634)` | **true** | true | ✓ |
| `financed(redTag)` | **false** | false (revert consumed nothing) | ✓ |
| `usedQuote(1796620076910)` | **false** | false | ✓ |
| `currentDelegate()` | agent wallet `0xfae2217e…` | agent wallet | ✓ |
| `delegateAgentId()` | **1252** | 1252 | ✓ |
| `getAgentWallet(1252)` | agent wallet | agent wallet | ✓ |
| Lender CELO now | 3,858,473,442,167,927,356 wei | report post-run figure, exact | ✓ |
| Lender nonce now | **17** (txs 14, 15, 16 — one per leg) | 14 → 17 | ✓ |
| Agent CELO now | 0.888083061706 | 0.88808306, unchanged | ✓ |
| Agent nonce now | **10**, unchanged | unchanged | ✓ |
| Owner CELO now | 0.893700199998380023 | 0.89370020, unchanged | ✓ |

### Spend reconciliation — re-arithmeticked, CONFIRMED to the wei

- RED: 332,186 × 50,001,000,000 = 16,609,632,186,000,000 wei = 0.01660963 CELO ✓
- Funding: 51,627 × 50,001,000,000 = 2,581,401,627,000,000 wei = 0.00258140 CELO ✓
- Green close: 413,973 × 50,001,000,000 = 20,699,063,973,000,000 wei = 0.02069906 CELO ✓
- Green subtotal: 23,280,465,600,000,000 wei = **0.02328047 CELO** ✓
- Task total: 39,890,097,786,000,000 wei = **0.03989010 CELO** ✓, under the
  ~0.1 CELO stop.
- Lender balance delta: 3,898,363,539,953,927,356 − 3,858,473,442,167,927,356
  = 39,890,097,786,000,000 wei ✓ — this also corroborates the report's
  pre-flight lender balance (3.89836354 CELO) arithmetically.
- Timeline is coherent: manual pre-flight block 43336031 < RED close
  43336097 < trace "block at run start" 43336145 < funding 43336157 <
  close 43336158. (The two different "start" blocks are two different
  moments — manual pre-flight vs the in-test capture — not a contradiction.)

### Run economics — CONFIRMED

- 0.8 × 1,829,328,137 = 1,463,462,509.6 ≥ 1,463,462,509 ✓.
- 0.8 × 1,829,328,136 = 1,463,462,508.8 < 1,463,462,509 ✓ — the brief/report
  claim that face 1,829,328,136 would have failed is arithmetically correct.
- `0x573aaa6d` = 1,463,462,509 ✓ (both Transfer logs and both Financed data).

## 3. Per-requirement judgement (brief's 8 requirements)

1. **Failing test first — DONE.** `tests/sepolia-run.test.cjs` (625 lines,
   commit `5b5dba3`) is the end-to-end run test with the `S5_SKIP_FUNDING=1`
   sabotage path; the RED run's material facts (reverted close tx, gas,
   decoded terms/tag, unconsumed tag/nonce) are independently confirmed
   on-chain above. The "1 pass, 4 fail" count itself is not recoverable
   from a saved log — see Finding M-1.
2. **Pre-flight (read-only) — DONE.** The test's pre-flight asserts chain,
   delegate registry/agentId, `currentDelegate()` = agent wallet,
   `getAgentWallet(1252)` = agent wallet, settlement 0/0, lender TNGN
   exactly 100,000,000,000, and fresh tag/nonce unconsumed — and stops
   (asserts) rather than re-pointing if the delegate is wrong. Post-run
   reads confirm the delegate never moved.
3. **Fresh proof, verified against the LIVE Sepolia verifier before use —
   DONE, adequate.** `buildRunClose` (`tests/sepolia-run.test.cjs:314-317`)
   calls `verifyProof` on the live verifier `0xe1b0A5055…` and asserts `true`
   before any signing or broadcast, inside the pre-flight test — i.e.
   before any tx exists. The in-test verification is the evidence, as the
   brief anticipates; it is adequate because (a) the code path is
   unconditional (no flag skips it), (b) the recorded `liveVerify: true`
   and 7,120 ms generation time are written into the trace by the test
   itself, and (c) the on-chain close success independently corroborates
   it — the settlement re-verifies the Groth16 proof in-contract and
   `InvalidProof` would have reverted the close.
4. **Lender-signed quote + agent Accept — DONE.** Off-chain EIP-712, same
   shape as S2 (`InvoiceClose`/`1`/11142220/settlement); the test signs the
   quote with the lender key and the Accept with the agent key (the current
   delegate). No Accept tx exists — correctly recorded as off-chain. The
   on-chain `Financed` log carries the quote digest as a topic, matching
   the reported digest `0x4a0f5359…`, which ties the signed quote to the
   settled close; close success further proves both signatures verified
   on-chain.
5. **Fund with EXACTLY the advance — DONE.** Funding tx confirmed above;
   settlement held exactly the advance after funding (asserted in-test;
   corroborated by the exact payout and the 0/0 end state). No USDT funded;
   the excess leg returning 0 is the honest Sepolia shape and is labelled so.
6. **Execute `close()` via the lender EOA — DONE, labelled everywhere.**
   The fallback label appears in: the test header comment
   (`tests/sepolia-run.test.cjs:24`), the close test name
   (`:426`, "…(Altana fallback — NOT a session-key close)"), the trace
   template (`:586`) and committed trace per-leg table
   (`verification/sepolia-run-trace.md:71`, "Close (lender EOA fallback)"),
   and the report (§ "Req 6", per-leg table, honest-limits). Sender on-chain
   is the lender EOA, not a session key. Requirement 6's labelling
   condition is fully met.
7. **Verify on-chain with independent read calls — DONE.** All post-run
   checks in §2 above were re-performed by this reviewer from live RPC
   and match.
8. **Record the run trace + test passes + commit — DONE.** Trace written by
   the passing test (commit `982e5e0`), per-leg table complete (proof /
   quote+Accept / funding / close / payout, each with tx hash or off-chain
   marker, block, gas, outcome); report committed as `d342d06`; one commit
   per step-group with clear messages.

## 4. Honest-limits constraint — PASSES

All five limits are stated in the header of the test file
(`tests/sepolia-run.test.cjs:20-35`), in the trace's "Honest limits (read
first)" section, and in the report's "Honest limits" section, with identical
substance: no Textile Sepolia corridor / not a closed loop; stand-in TNGN,
NOT real cNGN; RECIPIENT-DEV TEST/DEV only, NOT a counted/independent
payout; lender-EOA close, NOT a session-key close (Altana blocked);
fixture-only verifier, never for real financing. A grep of the diff for
"closed loop", "counted", "independent payout", "real cNGN", "Textile"
finds only these negations and the S6 handoff ("must not present this run
as a closed loop, a Textile conversion, or a counted/independent payout").
No contrary claim exists in any committed doc. The trace verdict paragraph
repeats the negations. The report's §8 correctly carries the limits forward
to S6.

## 5. Findings

### M-1 (Minor) — RED-run "1 pass, 4 fail" summary line was not captured; the count rests on the report/commit message alone

- **Location:** `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S5-report.md:61`
  (claim) and `:225-231` (disclosure); commit `5b5dba3` message repeats it.
- **Evidence:** the report itself discloses (§6) that the exact summary line
  "scrolled out of the captured tail" and that the count is "stated from the
  test structure, not from a saved log". This reviewer cannot re-derive the
  1-pass/4-fail count from the diff or the chain — only the RED close's
  material facts, which ARE chain-verified (§2: status 0, gas, decoded
  terms/tag, unconsumed tag/nonce, settlement still 0 implied by the green
  run's pre-flight assertion). The sabotage design (skip funding → close
  reverts `PayoutFailed` on the empty settlement) is sound and is the same
  pattern S2 used, and the test code makes the claimed failure mode
  structurally inevitable (funding test asserts the advance on an unfunded
  settlement; close test asserts success on a reverted tx; verify/record
  tests gate on a successful close).
- **Impact:** record gap only. It does not weaken the RED discrimination
  claim in any material way, because the on-chain RED evidence proves the
  test asserts the settled state. No fix required; S6 should not cite the
  "1 pass, 4 fail" figure as log-backed. (Already disclosed honestly — this
  is a finding for the record, not a defect to repair.)

### M-2 (Minor) — RED revert reason `PayoutFailed` is simulation-derived, correctly labelled but not receipt-observable

- **Location:** `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S5-report.md:76`
  and `:234-238`; `tests/sepolia-run.test.cjs:449-461`.
- **Evidence:** the reverted receipt carries no reason string and no logs
  (confirmed by this reviewer). The reason comes from post-hoc
  `simulateContract` with the decoded calldata, cross-checked by status 0
  and by the `0x3b1ab104` selector (verified by this reviewer via keccak).
  The report labels this correctly in §6 ("surfaced by post-hoc simulation,
  not from the receipt") and the test code comments say the same. No
  mislabelling found.
- **Impact:** none on the verdict. Noted so S6/evidence docs quote the
  reason as "simulation-surfaced", as the report already does.

### No Critical or Important findings.

## 6. What could NOT be verified (stated explicitly)

From the diff + read-only RPC alone, the following rest on the
implementer's report (and, where noted, on corroborating chain evidence):

- **The live test runs themselves and their pass counts** (green 5/5 in
  15.7 s; RED 1 pass / 4 fail): not re-runnable without spending — a re-run
  would be a NEW funded run. The green run's *outcome* is fully verified
  on-chain (§2: receipts, logs, post-run state, consumed tag/nonce); the
  *pass counts and timings* rest on the report alone. The green 5/5 is
  consistent with the on-chain outcome (every assertion the test makes
  about the settled state is true on-chain today).
- **Proof generation time (7,120 ms) and the in-test `liveVerify: true`
  flag:** not re-observable without re-running. Corroborated by the
  on-chain close success, which required the proof to verify in-contract.
- **Pre-flight balances/nonces at ~06:07 WAT** (owner 0.89370020, agent
  0.88808306, lender 3.89836354, nonces 14/10): historical reads, not
  re-observable. Corroborated now: agent and owner CELO match exactly and
  are unchanged; the pre-flight lender balance is arithmetically implied
  by the current lender balance plus the exact 0.03989010 CELO spend delta.
- **The off-chain EIP-712 signatures as byte strings:** the signatures
  themselves are not recorded in any committed file (only the quote digest).
  Their *validity* is proven on-chain — the close would have reverted on
  `WrongLenderSignature` / `AcceptNotCurrentDelegate` otherwise — and the
  quote digest on the `Financed` log matches the reported digest.

## 7. Notes for the coordinator (no action required)

1. The report's concern (§7.1) stands: lender TNGN is now 98,536,537,491
   raw (verified on-chain). One more 1 USDT run at these economics is
   affordable, but the supply is finite with no mint path in scope — S6
   should note the remaining balance before assuming another funded run.
2. The report's gas note (§7.2) stands: a successful close costs 413,973
   gas (~0.021 CELO); future funded-run budgets should use ~0.025 CELO
   per run, not the ~332k probe figure.
3. The run tag/nonce are consumed; any re-run of
   `tests/sepolia-run.test.cjs` is a NEW run with a NEW nonce/tag, not a
   replay — by design, and the reviewer did not re-run it.
