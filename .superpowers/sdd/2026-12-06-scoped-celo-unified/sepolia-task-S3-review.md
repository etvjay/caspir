# Review — Sepolia task S3: Altana session attempt on Celo Sepolia

**Reviewer:** subagent review (coordinator-dispatched), 2026-12-07 ~06:10 WAT.
**Under review:** commits `16e0b8d`, `46f686d`, `8c1a574` (parent `0ded74b`), report
`.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S3-report.md`, brief
`.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S3-brief.md`.
**Method:** every report claim checked against (a) the diff `0ded74b..8c1a574` and
(b) live READ-ONLY RPC against `https://celo-sepolia.drpc.org` (chain 11142220)
plus a read-only mainnet nonce check. No test was re-run (the grant test
re-attempts a live relay grant — forbidden by the review brief), nothing was
signed, spent, or broadcast, and the working tree was not touched except for
writing this file.

## Verdicts

- **Spec verdict: PASS.** All 7 brief requirements are met; req 4 is correctly
  recorded as NOT APPLICABLE (no live session), not silently dropped. The one
  letter-of-the-brief deviation — req 1/req 3 expected only an
  `insufficient_funds` refusal to count as BLOCKED, and the test was corrected
  in `46f686d` to also accept the exact nonce refusal — is judged an **honest
  correction, not a spec deviation that fails the task** (see §2).
- **Quality verdict: PASS.** Test, module, and documentation are sound; the
  wrong-chain-nonce diagnosis is labelled INFERRED in the report and hedged
  everywhere it appears in the committed docs (see §3). Three Minor findings
  only (§4); no Critical, no Important.
- **Fix loop needed: NO.** Nothing in §4 requires rework before S3 is accepted.
  Finding M1 (expectedCost token/amount mismatch) is a genuine latent bug but
  wording-only per the SDK and had no effect on this run; it should be fixed
  opportunistically in the next task that touches `altana-sepolia.cjs`, not by
  a dedicated S3 fix loop.

## 1. Commit / diff verification — all pass

| Check | Result |
|---|---|
| Commits match the report's table | PASS. `16e0b8d` test-only (286 lines, 1 file); `46f686d` module + test fix + trace; `8c1a574` report + `SESSION.md`. The report's table lists the docs commit as "(this report)" without a hash — expected, it was written pre-commit; the commit is `8c1a574`. |
| Diff file list | PASS. Exactly 5 files, 1,201 insertions, 1 deletion: report, `SESSION.md`, `src/authority/altana-sepolia.cjs` (349), `tests/sepolia-altana.test.cjs` (314), `verification/sepolia-altana.md` (120). |
| `InvoiceCloseCelo.sol` untouched | PASS. `git diff 0ded74b..8c1a574` on the contract is empty. |
| `agent.json` untouched | PASS. No diff; not in the file list. |
| Fork tests untouched | PASS. No fork-test file in the diff. |
| No secrets / key material in the diff | PASS. No `wallets/` files, no `*.key`, no 64-hex private key literal. The only matches for `wallets/` are path references in prose/comments (`wallets/lender.key`, `wallets/agent.key`, read at run time only) and the `privateKeyToAccount` import. |
| No mainnet chain ID / mainnet relay in any write path | PASS. `42220` appears once, in a comment describing the mainnet twin module (`altana-sepolia.cjs:4`). The only mainnet relay string is inside a historical default-error message quoting the recorded mainnet probe (`altana-sepolia.cjs`, `grantSepoliaSession` non-live path) — a string, not a call. All live paths use chain 11142220 and `https://testnet-relay.altana.network`. |
| KeyStore Sepolia code present, 8,756 bytes claimed | PASS, verified live (see §5). |
| Exact relay error string verbatim in test/module/recorded trace | PASS. `AltanaError unknown: Invalid auth item nonce, expected 6, got 0. Try again; the debug log has the whole failure.` appears verbatim in `verification/sepolia-altana.md:106,111`, `SESSION.md:186`, and the report; the test asserts it via regex (see M2). |
| Quote figures in the recorded trace | PASS. `verification/sepolia-altana.md`: value/needed `455109640049648322` wei (= 0.455109640049648322 CELO, lines 34–35, 64, 88), fee `1042302` raw USDC (lines 47, 51, 56, 78), balances USDC `20000000` vs `1042302` needed and CELO `3952632025301927356` vs `455109640049648322` needed, both `sufficient: true`, `complete: true`. |

Note (outside the reviewed range, not touched): at review time HEAD had moved
past `8c1a574` (coordinator commits) and `git status` shows one untracked file,
`src/proof/sepolia-check.cjs`, which is not part of the S3 diff. It was not
reviewed and not touched.

## 2. Per-requirement assessment (brief reqs 1–7)

- **Req 1 — failing test first: DONE.** `16e0b8d` adds only
  `tests/sepolia-altana.test.cjs`; the module it imports did not exist until
  `46f686d`, so the RED (import failure) is structurally guaranteed by the
  commit split. The test asserts SDK `CELO_SEPOLIA` config, lender wallet
  resolution, and the exact session design (cap 1,463,462,509 raw TNGN/day,
  3-call allowlist, no mainnet Textile reactor, 24h expiry).
- **Req 2 — read the SDK Sepolia config first: DONE.** Config values recorded
  in the test, the module, the trace, and `SESSION.md`, and independently
  verified by this reviewer against the installed SDK
  (`node_modules/@altananetwork/sdk/dist/config.js:121–133`:
  chainId 11142220, KeyStore `0xCC3d…`, controller `0x54eA…`, relay
  `TESTNET_RELAY_URL`, `provisionAlso: [SEPOLIA]`, price-feed max age 7200 s).
  KeyStore code verified on-chain before any write (8,756 bytes, §5).
- **Req 3 — attempt the grant on Sepolia: DONE, BLOCKED (not on funds).**
  Quote taken first via `quoteGrantSession` (nothing signed/sent), quote says
  affordable (0.455109640049648322 CELO + 1.042302 USDC vs 3.9526 CELO + 20 USDC
  held), grant attempted and refused at prepare time with the exact nonce
  error, retried identically in-test with a byte-identical refusal. No
  workaround attempted (no mainnet relay, no fund-moving, no contract change,
  no different admin key). Spend 0 CELO, verified live (§5).
  - **The req 1/req 3 correction — honest, not a spec deviation.** The brief
    was written expecting the mainnet-shaped refusal (`insufficient_funds`
    only). The relay instead refused a funded wallet with a different, exact,
    deterministic error. The implementer did the honest thing: recorded the
    actual relay vocabulary verbatim, added an identical-retry determinism
    check, and kept every other error a test failure. The alternative —
    leaving the test red, or mislabelling a nonce refusal as a funding
    shortfall — would have been dishonest, and the quote *proves* it is not
    a funding shortfall. The brief's `insufficient_funds` expectation was a
    prediction about the relay, not a failure mode the implementer could
    manufacture. The correction is therefore accepted; the test's remaining
    softening is only the regex generality noted in M2.
- **Req 4 — session-key close if the grant succeeds: NOT APPLICABLE, correctly
  recorded.** No live session exists, so no close was attempted, no funding
  tx, no payout; settlement TNGN still 0 (verified live, §5). Recorded as
  N/A in the report (§3 req 4, §7), in `SESSION.md` ("does not apply — there
  is no live session to close with"), and in the trace ("No `close()` was
  executed via any key"). No lender-EOA close was substituted. Correct.
- **Req 5 — record the BLOCKED outcome: DONE.** `SESSION.md` gains the
  "Sepolia attempt — task S3" section (exact quote, exact error, diagnosis,
  0-spend result) and the stale "No Sepolia grant was attempted" line is
  annotated as superseded (diff, `SESSION.md`). Full trace in
  `verification/sepolia-altana.md`, written by the test's `t.after` hook —
  which also corroborates that the live test actually ran.
- **Req 6 — independent on-chain verification: DONE.** Report §6 figures
  re-verified live by this reviewer (§5): all nonces and balances match
  exactly, KeyStore/controller code sizes match, USDC 20,000,000, settlement
  TNGN 0. No tx was sent, so there is no receipt; the unchanged nonces and
  balances are themselves the verification.
- **Req 7 — test passes, committed: DONE as far as verifiable.** Report
  claims 3 pass / 0 fail in ~16 s; the trace file's existence (written only
  by the live test's `t.after`) corroborates a full run, but no run log is
  committed, and the test was not re-run here (forbidden — it would hit the
  relay). One commit per step-group holds (`16e0b8d` / `46f686d` / `8c1a574`).
  The report also records a regression check (`tests/sepolia-deploy.test.cjs`
  4/4 with the S1 addresses set; first run failed 3/3 on unset env vars, a
  missing-env failure, not a regression) — that check is not re-runnable from
  the diff alone and is taken as reported.

## 3. Quality

- **Test quality: good.** The first-run bug (only `insufficient_funds`
  accepted as BLOCKED) was a test bug, honestly reported as such in the
  report (§1, §8.2), and the fix in `46f686d` is sound: it adds the retry
  determinism assertion (`tests/sepolia-altana.test.cjs:250–255`, first vs
  retry error must be byte-identical) *before* the error-class assertion, so
  a transient or shifting error still fails the test, and it keeps the
  accepted set to exactly two error classes. The fix does not weaken the
  test except for the regex generality in M2. The test's fail-closed design
  is preserved elsewhere: insufficient quote → no grant attempt; any other
  error → test failure; no close executed; no fund-moving.
- **Code quality (`src/authority/altana-sepolia.cjs`, 349 lines): good.**
  Sepolia-only constants, no default admin, no key literals, explicit admin
  signer everywhere, quote-first with a no-attempt path on insufficient
  balances, grant failures captured as exact error strings (never thrown,
  never faked), designed-only default, live `execute()` path correctly
  labelled untested. One latent bug: M1.
- **Documentation quality: good.** `SESSION.md` Sepolia section and
  `verification/sepolia-altana.md` are complete, exact-figure, and consistent
  with each other and with the report; the report's §6 verification table
  matches live RPC (§5). The report's spend reconciliation (0 CELO, balances
  and nonces unchanged) is verified, not merely asserted.
- **Wrong-chain-nonce diagnosis labelling: correct — INFERRED, not
  overstated.** Checked every committed doc: the report labels it
  "**INFERRED, not proven**" (§7) with the evidence and the missing piece
  (relay debug log not obtained) stated; `SESSION.md` says "the relay
  **appears** to have read the admin EOA's nonce on the wrong chain";
  the report's §3 diagnosis paragraph uses "appears". The trace file states
  only the observed refusal, no mechanism claim. No committed doc presents
  the wrong-chain mechanism as proven fact. The supporting SDK claims were
  independently verified: no `nonce` in `GrantSessionOptions`
  (`node_modules/@altananetwork/sdk/dist/internal/sessions.d.ts:252+`);
  `retryInvalidNonce` matches only `/InvalidNonce/i`
  (`dist/internal/relay.js:1198`), which "Invalid auth item nonce" does not
  match (not contiguous); `errors.js:57` notes the variant is deliberately
  not matched as `wallet_unknown_to_relay` — verified: that pattern is
  `/invalid auth(orization)? item, expected/`, which does **not** match
  "Invalid auth item nonce, expected" (comma placement). The relay-side fix
  citation (`relay.js:1234`, "allocate from `max(on-chain, in-flight) + 1`")
  is real.

## 4. Findings

No Critical, no Important. Three Minor:

- **M1 (Minor) — `expectedCost` pairs the USDC fee token with the CELO
  value amount.** `src/authority/altana-sepolia.cjs:256–266`: the code picks
  `token: line.feeToken` (Sepolia USDC `0x01C5…`) with
  `amount: BigInt(line.needed)` (`455109640049648322` — the native CELO
  value in wei). Per the recorded quote (`verification/sepolia-altana.md:34–51`)
  the line's `fee` is `1042302` (USDC) while `needed` is the CELO value, so
  the constructed `expectedCost` claims ~4.55e17 USDC. Impact in this run:
  none — the grant failed on the nonce error, and per the SDK's own doc
  (`GrantSessionOptions.expectedCost`, `sessions.d.ts:254–260`) the field is
  "used only to word a failure". It is a latent bug that would mis-word a
  future shortfall failure. Fix opportunistically: use `line.fee` for the
  fee token, or the native token address for `line.needed`.
- **M2 (Minor) — "exact recorded nonce refusal" is overstated in wording,
  not in effect.** `tests/sepolia-altana.test.cjs:257` accepts
  `/Invalid auth item nonce, expected \d+, got \d+/i` — any nonce pair,
  not only the recorded `expected 6, got 0`; the report (§1) and the test
  header comment (line 36) describe it as "the exact recorded nonce
  refusal". In practice the byte-identical retry assertion (lines 250–255)
  pins the observed refusal, so the test is not materially weakened — but
  a future run with a different pair (e.g. `expected 7, got 0`) would also
  pass as BLOCKED. Either tighten the regex to the recorded pair or reword
  the report/comment to "the auth-item nonce refusal class".
- **M3 (Minor) — "identical retry" is near-identical, not byte-identical
  in its inputs.** `grantSepoliaSession` rebuilds the design on every call
  (`altana-sepolia.cjs`, `buildSepoliaSessionDesign` sets
  `expiry = now + 24h`), so the first grant and the retry differ by a few
  seconds of expiry. The report's "identical retry (same args, in-test)"
  and the test's "IDENTICAL grant" comment are true of the arguments, not
  of the derived grant inputs. The determinism conclusion is unaffected —
  the refusal is about the auth-item nonce, not expiry — but "identical"
  should be "same arguments (expiry re-derived)" for strict accuracy.

## 5. Live read-only RPC verification (this review, drpc Sepolia)

| Check | Report claim | Live result |
|---|---|---|
| Chain ID | 11142220 | 11142220 ✓ |
| KeyStore `0xCC3d…` code | 8,756 bytes | 8,756 bytes ✓ (`cast code`, 17,515 chars incl. `0x` + newline) |
| KeyStoreController `0x54eA…` code | 3,609 bytes | 3,609 bytes ✓ |
| Lender nonce | 6 | 6 ✓ |
| Agent nonce | 4 | 4 ✓ |
| Lender balance | 3,952,632,025,301,927,356 wei | exact ✓ |
| Agent balance | 946,135,772,737,000,000 wei | exact ✓ |
| Owner balance | 893,700,199,998,380,023 wei | exact ✓ |
| Lender Sepolia USDC balance | 20,000,000 raw | 20,000,000 ✓ |
| Settlement TNGN balance | 0 | 0 ✓ |
| Lender nonce on Celo mainnet (read-only) | 0 | 0 ✓ (via `https://celo.drpc.org`, read-only) |

Owner nonce is 5 live; the report makes no claim about it. All balances and
nonces match the report's post-attempt figures exactly, confirming 0 CELO
spent and no transaction sent by this task.

## 6. Could NOT verify (stated explicitly)

- **The live grant attempts themselves and the determinism retry.** The
  recorded trace (`verification/sepolia-altana.md:106–111`, two identical
  error strings) is the only evidence; the grant test was not re-run, per
  the review brief. The trace's internal consistency (quote JSON with
  `sufficient: true` on both balances, `complete: true`, matching balances
  to live RPC) supports it, but the attempts are not independently
  reproducible from the diff + RPC.
- **The 3/3 test run output and the ~16 s runtime.** No run log is
  committed; corroborated only by the trace file, which the live test
  writes in its `t.after` hook. Same for the RED run: no output log, but
  the commit split (test in `16e0b8d`, module only in `46f686d`) makes the
  `MODULE_NOT_FOUND` RED structurally certain.
- **Transient pre-attempt figures.** The report's gas price (50.001 gwei)
  and the pre-attempt balances are taken from the brief/S2 records; the
  post-attempt figures match live RPC exactly, which is what proves no
  movement, regardless of the pre-attempt values.
- **The relay's nonce source.** By the report's own admission (INFERRED):
  mainnet nonce 0 matching the prepared nonce 0 is consistent with the
  wrong-chain reading but does not prove it — any fresh EOA also has nonce
  0, and the relay's prepare is a black box. This is correctly labelled
  everywhere (see §3); it is a limitation of the evidence, not an error.

## 7. Fix loop

**No fix loop.** Spec PASS, quality PASS, no Critical or Important findings.
M1–M3 are Minor and do not block acceptance of S3; M1 should be fixed the
next time `altana-sepolia.cjs` is touched (or when a grant is re-attempted
after a relay/SDK fix), M2/M3 are wording tightenings for the same occasion.
The session stays DESIGNED-ONLY on Sepolia; the next step is the
coordinator's call per the report §9 (raise the nonce refusal with Altana /
check for a newer SDK, or proceed with S5's lender-EOA close fallback).
