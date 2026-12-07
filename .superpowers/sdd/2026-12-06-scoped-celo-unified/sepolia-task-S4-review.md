# Review — Sepolia task S4 (checks + tests per suite)

**Reviewer verdicts: Spec PASS · Quality PASS · Fix loop YES (docs-only, two wording corrections — see §6).**
No Critical findings. One Important finding (I-1), three Minor findings (M-1–M-3).
No re-run, broadcast, signature, or spend by the reviewer; all live checks below are
read-only RPC against `https://celo-sepolia.drpc.org` (chain 11142220), plus read-only
re-runs of the proof (1/1) and identity-Sepolia (2/2) tests. The working tree was not
touched except for this file. Review date 2026-12-07 ~06:06–06:25 WAT (block 43336025
at first read; 43336193 by the end — see the S5-drift note in §4).

Reviewed: report `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S4-report.md`,
brief `sepolia-task-S4-brief.md`, `verification/sepolia-checks.md`, and the five commits
`684fd8f`, `e5599ad`, `e5a2017`, `28e849d`, `e1a6d80`.

Note on the commit sequence: the brief calls `ff5004a` the parent, but `ff5004a` (the S3
review commit) actually sits *between* `e5599ad` and `e5a2017` in the linear history, so
the five S4 commits are not contiguous. The commit *set* is exactly as briefed and the
diff `13e9001..e1a6d80` minus the S3-review files is exactly the S4 work (see §1); no S4
work is missing. This is an observation only (M-2), not a defect in the work.

## 1. Diff checks — all PASS

| Check | Result |
|---|---|
| Commit set matches the report's table | PASS. `684fd8f` (RED proof test), `e5599ad` (`src/proof/sepolia-check.cjs`, 96 lines), `e5a2017` (binding + Altana trace rewrites), `28e849d` (`verification/sepolia-checks.md` + traces), `e1a6d80` (report). |
| File list of the diff | PASS. Exactly 5 S4 files: `src/proof/sepolia-check.cjs`, `tests/sepolia-proof.test.cjs`, `verification/sepolia-altana.md`, `verification/sepolia-binding.md`, `verification/sepolia-checks.md`. (Plus the S3-review files committed as `ff5004a` mid-sequence.) |
| `InvoiceCloseCelo.sol` untouched | PASS. No diff on any contract file in `13e9001..e1a6d80`. |
| `agent.json` untouched | PASS. No diff on `src/identity/agent.json`. |
| Fork tests untouched | PASS. No diff on `tests/authority.test.cjs`, `payout`, `replacement`, `attribution`, `control-uniswap` (or any fork test). |
| No secrets / key material in the diff | PASS. No `wallets/` files, no `*.key`, no 64-hex private-key literal. Only prose path references (`wallets/lender.key`, `wallets/agent.key`, read at run time). |
| No mainnet chain ID / mainnet relay in any write path | PASS. `src/proof/sepolia-check.cjs` hard-codes only the Sepolia RPC and Sepolia verifier; the binding/Altana tests were not modified, only their trace files rewritten. (The `42220` entries in `agent.json` / tokenURIs are pre-existing document content, not a write path.) |
| TDD RED then GREEN | PASS. `684fd8f` adds only the test requiring `../src/proof/sepolia-check.cjs` (module not found); `e5599ad` adds the helper. |
| Working tree | Clean (`git status` empty at review start; HEAD `a45256d`, the coordinator's S4-DONE/Ruling-20 commit, which is not under review). |

## 2. Independent live verification (read-only RPC)

All values below were read by the reviewer at block ~43336025–43336193, after S4 and
*before* S5's recorded run landed on-chain except where noted (§4).

| Claim in report / checks file | Reviewer result |
|---|---|
| Chain 11142220 | CONFIRMED (`cast chain-id` → 11142220). |
| `ownerOf(1252)` = `getAgentWallet(1252)` = agent wallet `0xfae2217e…FaAA17` | CONFIRMED, both reads. |
| `tokenURI(1252)` == disk `agent.json`, 973 chars | CONFIRMED byte-for-byte (decoded JSON equal; length 973). |
| AgentId 1252 untouched; settlement still points at 1252 | CONFIRMED. `currentDelegate()` = agent wallet; `getAgentWallet(1252)` = agent wallet; 1252 URI == disk. |
| AgentId 1253 exists: register `0x7e11bc06…`, block 43335733, gas 644,458, 50.001 gwei; setAgentURI `0xf252c4a5…`, block 43335735, gas 314,861 | CONFIRMED from receipts. Register receipt: block 43335733, gas 644,458, effective gas price 50.001 gwei, Transfer log `0x0` → agent wallet, tokenId `0x4e5`, status 1. setAgentURI receipt: block 43335735, gas 314,861, effective gas price 50.001 gwei, status 1. Both sent by the agent wallet to the registry. |
| 1253 is an orphan: nothing points at it | CONFIRMED as far as on-chain state can show: `ownerOf(1253)` / `getAgentWallet(1253)` = agent wallet; settlement delegate is the agent wallet via 1252 (see above). No delegate source, settlement, or test in the diff references 1253. |
| Balances: owner 0.893700199998380023, agent 0.888083061706, lender 3.898363539953927356 | CONFIRMED to the wei (owner 893700199998380023, agent 888083061706000000, lender 3898363539953927356). |
| Nonces after task: lender 14, agent 10 | CONFIRMED (lender 14, agent 10; owner 5). Consistent with the checks file §3c mid-task readings (lender 10, agent 6 after the authority suite; +4 lender / +2 agent rotations / +2 agent mint txs = 14/10). |
| Settlement TNGN 0, USDT 0; lender TNGN 100,000,000,000 at S4 end | CONFIRMED at S4-end state (reviewer's first read: settlement TNGN 0, USDT 0, lender TNGN 100,000,000,000). See §4 for the later S5 change. |
| Binding run 1: denials `0x7837d754…` (43335450, 70,190), `0x97979887…` (43335452, 70,190), `0xbc4b0c79…` (43335455, 70,126); probe `0x0d19b767…` (43335463, 332,150); rotation `0xf0eedc03…` (43335454), rotate-back `0xb4217f32…` (43335465) | CONFIRMED from receipts: blocks and gas match exactly; all four closes status 0 (reverted); both rotations status 1, gas 50,428, tokenId `0x4e4`, new delegate `0xe005EFC3…` then back to the agent wallet. |
| Binding run 2 (full suite): denials `0xf04d4002…` (43335604, 70,202), `0xe3c37031…` (43335606, 70,190), `0x86c3f055…` (43335610, 70,126); probe `0x3b645e37…` (43335620, 332,174); rotation `0x8ad98012…` (43335608), rotate-back `0xd8a136d1…` (43335622) | CONFIRMED from receipts: blocks and gas match exactly; all four closes status 0; rotations status 1, gas 50,428, tokenId `0x4e4`. |
| Revert reasons: (a)/(b) `WrongQuoteHash`, (c) `AcceptNotCurrentDelegate`, probe `PayoutFailed` | CONFIRMED independently by `eth_call` replay of the recorded tx calldata at the parent block: denial (a) → `WrongQuoteHash`, denial (c) → `AcceptNotCurrentDelegate`, probe → `PayoutFailed`. (Denial (b) not replayed; its receipt block/gas/status match and its reason is the same code path as (a).) |
| Spend: binding run 1 0.03217624, run 2 0.03217804, 1253 mint 0.04796691, total 0.11232119 | CONFIRMED to the wei from receipts: run 1 = 0.032176243512 (lender 0.027133342656 + agent 0.005042900856), run 2 = 0.032178043548 (lender 0.027135142692 + agent 0.005042900856), mint = 644,458 × 50.001 gwei + 314,861 × 50.001 gwei = 47,966,909,319,000,000 wei = 0.047966909319. Sum = 0.112321196379 → 0.11232119 at 8dp. Under the ~0.2 stop. |
| Balance deltas reconcile | CONFIRMED. Agent delta −0.058052711031 = rotations 0.005042900856 × 2 + mint 0.047966909319. Lender delta −0.054268485348 = 0.027133342656 + 0.027135142692 (to rounding at the 15th decimal). |
| S2 control nonces 1796618480430–1796618480432 unconsumed; S4 probe tags unconsumed | CONFIRMED live: `usedQuote` false for all three S2 nonces; `financed` false for both S4 probe tags. |
| Full suite 53 pass / 16 fail / 1 skip | CONFIRMED from the implementer's log `/tmp/s4-full-suite.log`: `tests 70, pass 53, fail 16, skipped 1`. (Log is in `/tmp`, not committed — see M-3.) |
| All 16 failures fork-dead ECONNREFUSED:8545 | CONFIRMED in substance: the 16 names in `verification/sepolia-checks.md` §5 match the unique failures in `/tmp/s4-current-fails.txt`; the log's failure bodies are `HTTP request failed` to `127.0.0.1:8545` / `ECONNREFUSED`, and the 6 replacement failures are the "fresh deployment test must run first" cascade. Reviewer also confirmed Anvil is dead right now (`curl` to `127.0.0.1:8545` → connection refused, exit 7; no Anvil process). |
| No-regression: 16 fork failures identical on pre-Sepolia code | CONFIRMED for the 16 fork failures — but see I-1: the clean-checkout run's failure list was *not* identical (18, not 16). |
| Altana relay refusal unchanged in kind, "expected 10, got 0" | CONFIRMED as recorded: `verification/sepolia-altana.md` (rewritten in `e5a2017`/`28e849d`) records `liveGrantError: "AltanaError unknown: Invalid auth item nonce, expected 10, got 0…"` — the "expected" value moved 6 → 10 exactly as the lender-nonce movement (6 → 10 on the four binding-run txs, then 10 → 14 on the full-suite run) predicts. Not re-run by the reviewer (touches the relay; brief forbids it). |
| S2 trace preserved in commit `2d07454`; S3 trace in `46f686d` | CONFIRMED: `git show 2d07454:verification/sepolia-binding.md` contains the S2 denial hash; `git show 46f686d:verification/sepolia-altana.md` contains "expected 6" (×2). |
| `verification/sepolia-binding.md` now records the full-suite (run 2) trace | CONFIRMED: the file contains only the six run-2 hashes. (The title line still reads "Sepolia task S2" — the test's fixed template, disclosed in the checks file.) |
| §7 root cause: at `a74b06a`, `registerAgent` reads idempotency state from gitignored `src/identity/.registration-sepolia.json`, not from `agent.json` | CONFIRMED from the old source: `git show a74b06a:src/identity/register.cjs` line 68 defines `SEPOLIA_STATE_PATH`, `readState` (lines ~194–200) returns `null` on missing file, and `registerAgent` (line ~319) falls through to mint when state is absent. The mechanism as described is correct. |

## 3. Independent re-runs (read-only, permitted by the brief)

| Suite | Reviewer re-run | Result |
|---|---|---|
| Proof `tests/sepolia-proof.test.cjs` | 1 pass, 0 fail (~10.6 s) | CONFIRMS 1/1. Fresh proof, live `verifyProof` true, tampered false. |
| Identity Sepolia `tests/identity.test.cjs --test-name-pattern="Sepolia"` | 2 pass, 0 fail | CONFIRMS 2/2. No tx sent (balances unchanged across the re-run). |
| Payout `tests/sepolia-deploy.test.cjs` (env vars set) | 3 pass, 1 fail | **Explained, not an S4 defect — see §4.** The failing test asserts lender TNGN == 100,000,000,000; S5 has since moved 1,463,462,509 raw TNGN to RECIPIENT-DEV. The other three checks (chain, verifier, settlement) pass. |
| Binding / Altana | NOT re-run | Binding broadcasts (forbidden by the brief); Altana touches the relay (forbidden). Verified via receipts + replay + trace instead (§2). |
| Full `npm test` | NOT re-run | Would re-broadcast the binding suite. Verified via `/tmp/s4-full-suite.log` + `/tmp/s4-current-fails.txt` instead (§2). |

## 4. S5 drift note (not an S5 review, not an S4 defect)

Between the reviewer's first balance reads (lender TNGN exactly 100,000,000,000) and
the deploy re-run, task S5 landed on-chain (commits `5b5dba3`, `982e5e0` — "Sepolia
recorded run passes 5/5"). Current reads: lender TNGN 98,536,537,491, RECIPIENT-DEV
TNGN 1,463,462,509, settlement TNGN still 0. The moved amount (1,463,462,509 raw =
1,463.462509 TNGN) is exactly the funded-run 1-USDT advance figure. That is why the
reviewer's deploy re-run shows 3/4: the TNGN assertion is state-sensitive and S5 has
changed the state S4 recorded. S4's 4/4 claim was true at S4 time (corroborated by the
reviewer's own pre-S5 read). No action for S4; S5's own review will judge the run.

## 5. Spec judgement (brief's 6 requirements)

1. **Identity — MET.** Read-only checks + 2/2, independently re-confirmed by the reviewer.
2. **Proof — MET.** Fresh 200M/160M proof, live verifier true, tampered false; read-only,
   0 spend; timing recorded; fixture-only zkey caveat recorded wherever the verifier is
   named. Code is clean: Sepolia-only constants, `view` ABI, no signing, no broadcast.
3. **Authority — MET.** Binding re-run 7/7 with every tx/block/gas/revert reason verified
   from receipts and replay; delegate confirmed as agent wallet afterwards; Altana 3/3,
   0 spend, refusal unchanged in kind with the "expected" nonce movement explained. The
   two binding re-runs in one task (0.064 CELO) were justified: req 3 requires the
   authority re-run and req 5 requires the full suite, which re-runs binding; the total
   stayed under the ~0.2 stop. The report flags this cost explicitly for future tasks.
4. **Payout — MET (at S4 time).** 4/4 with env vars set; settlement TNGN/USDT 0; no
   `close()` settled anything. (See §4 for why a later re-run shows 3/4.)
5. **Full-suite classification + no-regression — MET IN SUBSTANCE, OVERSTATED AS WRITTEN
   (I-1).** The classification itself (53/16/1, all 16 fork-dead, 6 of them the replacement
   cascade) is verified against the implementer's log. The comparison was genuinely done
   and the 16 fork failures are identical on pre-Sepolia code. But the headline claim
   that the failure list is "IDENTICAL … the same 16 tests" is inaccurate against the
   implementer's own trace (see I-1). The comparison method also caused the §7 incident:
   running the old identity test in a fresh worktree minted agentId 1253. That is an
   honestly-owned accident with a recorded lesson, not a spec failure — the brief's own
   req 5 suggested the clean-checkout method, and the hazard (gitignored state file +
   old code path) was not visible from the brief. The no-regression *conclusion* stands;
   the *sentence* must be corrected.
6. **Record + commit — MET.** `verification/sepolia-checks.md` is a complete per-suite
   record; commits are one per step-group with clear messages; the report contains the
   required per-suite evidence, classification table, BLOCKED/UNVERIFIED section, and S5
   next step. Two wording corrections needed (I-1, M-1).

**Spec verdict: PASS.** All six requirements are met in substance; the one Important
finding is a reporting inaccuracy in req 5, not a failure to do the work.

**Quality verdict: PASS.** The new code (`src/proof/sepolia-check.cjs`,
`tests/sepolia-proof.test.cjs`) is small, correct, Sepolia-only, and well-commented
(including the fixture-only-zkey caveat). The checks file is thorough and the §7
incident is owned honestly and completely — root cause verified against the old source,
exact txs/blocks/gas/cost, lesson recorded, and the report/checks file are consistent
with the coordinator's Ruling 20 (see below). The defects are two inaccurate sentences,
not a quality failure of the work itself.

### Ruling 20 consistency — CHECKED, CONSISTENT

Progress.md Ruling 20: leave orphan agentId 1253, no cleanup tx; S5 and any filing must
name 1252 explicitly. The report (§7 recommends leave-it, §8 concern #1, §9 names 1252
"NOT the orphan 1253") and the checks file (§6 "No cleanup tx was sent… a coordinator
decision", §9 names 1252 "NOT the orphan 1253") are consistent with the ruling. No
cleanup tx was sent and none is prescribed here.

## 6. Findings

### I-1 (Important) — The no-regression "IDENTICAL" claim is contradicted by the implementer's own trace

- **Files:** `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S4-report.md:139`
  ("failure list is IDENTICAL to the current code — the same 16 tests, the same
  connection-error root cause") and `verification/sepolia-checks.md:240-241` (same wording).
- **Evidence:** The clean-checkout comparison's own artifacts show **18** unique failures,
  not 16. `/tmp/s4-clean-fails.txt` lists 18 unique failing test names (each ×2, two runs
  concatenated); `/tmp/s4-clean-fork.log` (36 tests, 18 fail) shows the two extra failures
  are the Sepolia identity tests — "agent.json matches the on-chain ERC-8004 entry on
  Celo Sepolia" and "Sepolia registration is on chain 11142220 at the verified registry" —
  failing with `Error: ENOENT: no such file or directory, open '/tmp/s4-clean/wallets/agent.key'`
  (log lines 439–451, 455–463), i.e. the fresh worktree initially lacked the gitignored
  key files. `/tmp/s4-current-fails.txt` has exactly the 16 fork failures. So the two
  failure lists differ by those two tests, and the two extra failures are *not*
  connection errors.
- **Why it matters:** The no-regression claim is load-bearing for the filing, and the
  committed evidence record states identity where the trace shows a difference. The
  underlying conclusion still stands — the 16 fork failures are identical, and the
  report discloses that the identity tests passed 2/2 on pre-Sepolia code "once the
  gitignored `wallets/*.key` files are present" (the later run, which is also the run
  that minted 1253) — but the first clean run's two ENOENT failures are nowhere in the
  committed record.
- **Fix (docs-only, both files):** replace "IDENTICAL … the same 16 tests" with the
  precise account: the clean-checkout run first failed 18 tests — the same 16
  fork-dead failures plus the 2 Sepolia identity tests failing on missing gitignored
  keys (`ENOENT /tmp/s4-clean/wallets/agent.key`); after the keys were copied, the
  Sepolia identity tests passed 2/2 on the pre-Sepolia code; the 16 fork-dependent
  failures are identical, so the no-regression conclusion stands.

### M-1 (Minor) — `tokenURI(1253)` is not "the same data: URI as 1252"

- **Files:** report §7 table (line 221) and `verification/sepolia-checks.md:288` (same wording).
- **Evidence:** Reviewer decoded both on-chain URIs. Both are 973 chars and identical
  *except* at character 744: 1252's `registrations` array names agentId 1252 for the
  Sepolia entry; 1253's names agentId 1253 (the `setAgentURI` in the incident wrote the
  updated document). 1252's URI is byte-identical to disk `agent.json`; 1253's is not.
- **Why it matters (little):** the substance — 1253 is a self-consistent orphan duplicate
  with the same owner/wallet — is correct, and the difference actually *strengthens* the
  "1253 is distinct" reading. But the sentence as written is false and a reader comparing
  the two URIs would find the discrepancy.
- **Fix (docs-only, both files):** "tokenURI(1253) = the same document as 1252 except the
  Sepolia registration entry names agentId 1253".

### M-2 (Minor) — Brief's "parent ff5004a" is inaccurate (observation, no fix needed in S4 files)

- `ff5004a` (S3 review) was committed between `e5599ad` and `e5a2017`; the five S4 commits
  are the correct set but not contiguous. The review verified the set, not the parent
  pointer. No action; noted so the coordinator's record of the review scope is exact.

### M-3 (Minor) — The no-regression evidence lives only in `/tmp`

- `/tmp/s4-clean-fork.log`, `/tmp/s4-clean-fails.txt`, `/tmp/s4-current-fails.txt`, and
  `/tmp/s4-full-suite.log` are the only artifacts behind the 53/16/1 classification and
  the clean-checkout comparison, and they are uncommitted (the VM's `/tmp` does not
  survive a restart). The committed checks file is a faithful summary of them (verified
  above, modulo I-1), so nothing is lost today — but if the filing needs the raw traces,
  they should be copied under `verification/` before the VM restarts. Optional; not a
  blocker for S5/S6.

## 7. What could NOT be verified

- **The live test-run outputs themselves** (binding 7/7, Altana 3/3 harness stdout): no
  committed logs exist. Verified instead via on-chain receipts for every cited tx,
  `eth_call` replay of the revert reasons, the rewritten trace files, and (for the full
  suite) `/tmp/s4-full-suite.log`. The Altana "identical retry" is trace-only by the same
  token.
- **The proof tag** (signals[0] `136005220…` in the report): the proof is freshly generated
  per run and the test does not assert the tag, so it cannot be re-verified retroactively.
  The reviewer re-ran the proof test (1/1 pass), which confirms the *property*, not the
  recorded tag value.
- **The "Nothing else unverified" sentence** (report §4, line 180): defensible as a summary
  of the report's own figures, but the two items above are unverifiable-by-construction
  (trace-only, not independently re-runnable). No change required beyond I-1/M-1; the
  sentence should be read as "nothing else unverified *in the figures cited*".

## 8. Fix loop — YES, docs-only, ~5 minutes

Correct I-1 and M-1 in both `sepolia-task-S4-report.md` and `verification/sepolia-checks.md`
(one commit, message e.g. `docs: S4 review fix loop (I-1, M-1) — precise no-regression wording, 1253 URI wording`).
No code change, no test re-run, no on-chain action, no coordinator decision outstanding:
Ruling 20 (leave 1253) is already recorded and the report/checks file are consistent with
it. The fix loop does not block S5 or S6.
