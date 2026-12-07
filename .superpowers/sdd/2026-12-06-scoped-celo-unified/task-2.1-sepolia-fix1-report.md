# Task 2.1 Sepolia leg — fix-loop report (Phase 2, Task 2.1)

Fix-loop implementer. Inputs: the task review
(`task-2.1-sepolia-review.md`), the original brief, and
`src/identity/register.cjs`. BASE `3c0f7cb`, local git only, no remote,
no push. No re-registration, no Sepolia re-test, no fork restart, no
faucet agent-key flow, no Self scan. No private key, mnemonic, API key,
or bearer printed, logged, or committed at any point.

## Status

**DONE — all 7 findings fixed** (I-1, I-2 + re-point affordability gate,
M-1, M-2, M-3, M-4, M-5). Three commits, tree clean.

## Commits

| Commit | What |
|---|---|
| `3684647` | `test(identity): RED — idempotency read must not fall through to re-register on transient failure (I-2 fix)` — 4 new tests, 0 pass / 4 fail |
| `84b6704` | `fix(identity): narrow idempotency catch so a failed read cannot re-mint on Sepolia (I-2); gate re-point setAgentURI on affordability; fix fee comment (M-1)` |
| `d14b3ab` | `docs: fix review findings I-1, M-2, M-3, M-4, M-5 (Task 2.1 Sepolia fix loop)` |

## Findings fixed (with file:line)

- **I-1 — `README.md:355-356`.** "No mainnet transaction" bullet now
  reads: "Every tx hash in this repo is an Anvil-fork tx except the two
  Celo Sepolia ERC-8004 txs. All wallets are unfunded on mainnet."
  (`SUBMISSION.md`'s equivalent bullet untouched, per the review.)
- **I-2 — `src/identity/register.cjs:228-258,325-335`.** The broad
  `catch { onchain = null; }` is gone. New exported decision function
  `checkRecordedRegistration(readFn, agentId)`:
  - returns `{ outcome: 'current', onchain }` when the recorded token
    exists and owner + agentWallet are the agent;
  - returns `{ outcome: 'absent' }` only when the read PROVES the token
    absent (on-chain revert) or owned by someone else;
  - rethrows any other read error (RPC down, timeout) — `registerAgent`
    then throws and sends nothing.
  - "Proves absent" is an on-chain revert: the registry is an ERC-721
    and `ownerOf`/`tokenURI` revert for a nonexistent tokenId. Verified
    live (read-only) on Sepolia drpc for tokenId 999999999 before
    writing the fix: viem throws `ContractFunctionExecutionError` whose
    `cause` is `ContractFunctionRevertedError` (revert signature
    `0x7e273289`, ERC721NonexistentToken). The classifier
    (`isTokenAbsentError`) walks the cause chain for that name — the
    outer error's own name is `ContractFunctionExecutionError`, so a
    bare name check would have missed it. A transport failure
    (`HttpRequestError`, `TimeoutError`, …) has no such cause and is
    rethrown.
  - Fork behaviour intact: on a fresh fork the read reverts (token
    absent) → falls through to re-register exactly as before. On a
    dead fork, `getChainId()` throws before the idempotency read is
    reached, as before.
- **Re-point affordability gate — `src/identity/register.cjs:344-363`.**
  The idempotency re-point path now estimates `setAgentURI` and checks
  cost against the live balance before sending, mirroring the
  fresh-register gate (same pattern, same error wording style). On
  unaffordable it throws with the exact shortfall and sends nothing.
  (Was ungated: `register.cjs:294` in the pre-fix file.)
- **M-1 — `src/identity/register.cjs:269`.** Fee comment corrected:
  `1_000_000n` is `0.001 gwei`, not `0.000001 gwei`. Value unchanged.
- **M-2 — `verification/sepolia-registration.md:45,53`.** `0xa4a5b` =
  674,395 (verified: `python3 -c "print(hex(674395), hex(674651))"` →
  `0xa4a5b 0xa4b5b`). Corrected the decimal on line 45 and the same
  figure reused in the line-53 estimate sum (conclusion unchanged:
  (674,395 + ~223,030) × 50 gwei ≈ 0.045 CELO).
- **M-3 — `evidence/LEDGER.md:31`.** Header now "ERC-8004 identity —
  LANDED (fork + Sepolia)", matching the README leg table.
- **M-4 — `docs/superpowers/plans/2026-12-06-scoped-celo-unified.md:210`.**
  Phase 2 exit-criteria line now ends: "Status: criterion (3) MET
  2026-12-07 (see amendment below); criteria (1)–(2) STALE — fork
  dead; criterion (4) open." No other phase's status line touched
  (the other four still say "not started" — pre-existing staleness,
  out of scope, verified by grep: 4 remaining occurrences).
- **M-5 — `src/identity/REGISTRATION.md:174-177` (Reproduce section).**
  Added: "`npm test` is no longer side-effect-free on Sepolia — any
  fork re-registration rewrites `agent.json`, and the next full-suite
  run then sends a Sepolia `setAgentURI` (~0.016 CELO) via the
  re-point path in `registerAgent()` before the Sepolia entry is
  current again."

## Test evidence

### I-2 TDD: RED run (before the fix)

Command: `node --test --test-name-pattern="idempotency" tests/identity.test.cjs`

```
ℹ tests 4
ℹ pass 0
ℹ fail 4
```

All 4 failed for the right reason — `TypeError: checkRecordedRegistration
is not a function` (function missing, not a typo). Committed as `3684647`.
The tests stub the read at the module boundary (`checkRecordedRegistration`
takes an injected read function); no live tx is sent by any of them. The
revert case uses real viem error classes
(`ContractFunctionExecutionError` wrapping
`ContractFunctionRevertedError`, constructed with the observed live
revert data `0x7e273289…`), not a hand-made shape.

The 4 tests:

1. transient read error (plain `Error`, and an `HttpRequestError`-named
   error) → rejects with that same error (must not fall through);
2. on-chain revert → `{ outcome: 'absent' }`;
3. token owned by someone else → `{ outcome: 'absent' }`;
4. token owned by the agent → `{ outcome: 'current', onchain }`.

### I-2 TDD: GREEN run (after the fix)

Command: `node --test --test-name-pattern="idempotency" tests/identity.test.cjs`

```
ℹ tests 4
ℹ pass 4
ℹ fail 0
```

### Identity file (after the fix)

Command: `node --test tests/identity.test.cjs`

```
✔ agent.json matches the on-chain ERC-8004 entry on Celo Sepolia
✔ Sepolia registration is on chain 11142220 at the verified registry
✔ idempotency: a transient read error throws, it must not fall through to re-register
✔ idempotency: an on-chain revert proves the token absent and falls through
✔ idempotency: a token owned by someone else is absent, not current
✔ idempotency: a token owned by the agent is current
ℹ tests 8
ℹ pass 6
ℹ fail 2
```

The 2 failures are the two fork tests, both `connect ECONNREFUSED
127.0.0.1:8545` (Anvil PID 1817 dead — environmental). Verified
pre-change equivalence: stashed the `register.cjs` change and re-ran
one fork test on the BASE code — it fails identically (1 test, 0 pass,
1 fail, same ECONNREFUSED). The fork failure happens in
`getChainId()`, before the changed code is reached.

### Full suite

Command: `npm test` (run twice; identical totals)

```
ℹ tests 55
ℹ pass 38
ℹ fail 16
ℹ skipped 1
```

Per-file (each run individually):

| File | Tests | Pass | Fail | Skipped |
|---|---|---|---|---|
| `tests/attribution.test.cjs` | 7 | 4 | 3 | 0 |
| `tests/authority.test.cjs` | 9 | 8 | 0 | 1 |
| `tests/control-uniswap.test.cjs` | 3 | 1 | 2 | 0 |
| `tests/environment.test.cjs` | 2 | 2 | 0 | 0 |
| `tests/identity.test.cjs` | 8 | 6 | 2 | 0 |
| `tests/payout.test.cjs` | 11 | 9 | 2 | 0 |
| `tests/proof.test.cjs` | 3 | 3 | 0 | 0 |
| `tests/replacement.test.cjs` | 7 | 0 | 7 | 0 |
| `tests/submission.test.cjs` | 5 | 5 | 0 | 0 |

Failure causes, all fork-dependent (dead Anvil, `http://127.0.0.1:8545/`):

- identity 2×, attribution 3×, payout 2×, control-uniswap 2×:
  `HTTP request failed` / `connect ECONNREFUSED 127.0.0.1:8545`
  (viem `HttpRequestError` / `ContractFunctionExecutionError` /
  `TransactionExecutionError` wrapping it);
- replacement 7×: 1× ECONNREFUSED on the fresh-deployment test, 6×
  cascade `AssertionError: fresh deployment test must run first`.

Count check against the review baseline (51 tests: 34 pass, 16 fail,
1 skipped): 55 = 51 + 4 new idempotency tests, all 4 pass; failures
unchanged at 16. No failure is attributable to this change.

## No Sepolia transaction was sent (proof)

- Agent balance read back from drpc after all test runs (read-only):
  `951178073581000000` wei — exactly the landed post-registration
  balance, unchanged. `ownerOf(1252)` still returns the agent address
  `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`.
- `git diff HEAD --stat -- src/identity/agent.json
  src/identity/.registration-sepolia.json` is empty: neither file was
  rewritten, so the Sepolia tests took the idempotency early-return
  (state + on-chain URI match) and the re-point path never fired.
- The only live Sepolia call made outside the tests was the read-only
  `readIdentityRegistry` probe of nonexistent tokenId 999999999 used
  to establish the revert error shape (a view call, no tx).

## BLOCKED / UNVERIFIED

- **Fork tests unverifiable while Anvil is dead.** All 16 full-suite
  failures are fork-dependent and identical on pre-change code, but a
  green fork run (fresh fork + re-registration) was not done — Anvil
  was not restarted, per instructions. In particular, the new
  `checkRecordedRegistration` 'absent'-via-revert path on a real fresh
  fork is exercised only by the stubbed unit test, not by a live fork
  re-registration. The viem error shape is chain-independent (same
  viem + same revert response), and the Sepolia live probe confirms
  the shape, but the fork path itself is unproven until the next
  fork restart.
- **Re-point affordability gate never fired live.** It is code-identical
  in pattern to the proven fresh-register gate, and the Sepolia tests
  pass without firing it (URI already current). It will first execute
  for real after the next fork re-registration rewrites `agent.json`
  (see M-5 note).
- **Why Sepolia `setAgentURI` cost 314,861 gas vs the fork's 223,030**
  remains UNVERIFIED (carried over from the review; nothing depends
  on it).

## Deliberately left unfixed

- Nothing from the fix list. Out-of-scope items noted but untouched:
  the other four phases' "Status: not started." lines in the plan
  (M-4 scoped to Phase 2 only); `SUBMISSION.md`'s "No mainnet
  transaction" bullet (review says it needs no change); the
  `+ 10_000_000n // 0.01 gwei headroom` comment (review confirms it
  correct).
- No subagents dispatched, no reviewer spawned, per instructions.
