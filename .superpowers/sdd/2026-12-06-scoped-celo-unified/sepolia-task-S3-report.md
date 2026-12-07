# Report — Sepolia task S3: Altana session attempt on Celo Sepolia

**Status: DONE — BLOCKED (relay auth-item nonce refusal, deterministic).**
The Sepolia Altana session grant was attempted for the first time and
was refused by the testnet relay before any transaction — NOT for lack
of funds (the relay's own fee quote says the wallet can pay), but
because the relay prepared the EIP-7702 authorization with nonce 0
while the lender EOA's Sepolia nonce is 6. The refusal repeated
identically on an immediate identical retry, so it is deterministic,
not transient. No KeyStore registration, no session key, no funds
moved, 0 CELO spent. The session stays DESIGNED-ONLY on Sepolia as on
mainnet. The session-key close leg (brief req 4) does not apply —
there is no live session to close with.

- Workspace: `~/workspace/scoped-celo/` (local git only, HEAD `0ded74b`
  before this task; no remote, no push).
- Date: 2026-12-07 ~05:48–06:20 WAT.
- Network: Celo Sepolia ONLY, chain 11142220, RPC
  `https://celo-sepolia.drpc.org`; Altana TESTNET relay
  `https://testnet-relay.altana.network`. No mainnet anything, no real
  funds.
- Total spend: **0 Sepolia CELO** — the grant was refused at prepare
  time, before any transaction; balances and nonces verified unchanged
  after the attempts (§6).
- Anvil NOT restarted, fork tests NOT touched, `agent.json` NOT
  rewritten, `InvoiceCloseCelo.sol` NOT changed (verified: `git status`
  clean apart from this task's files; `git diff` on the contract is
  empty).

## Commits (local only, no remote, no push)

| Commit | Change |
|---|---|
| `16e0b8d` | test: failing Sepolia Altana session attempt (task S3) — `tests/sepolia-altana.test.cjs` (RED: module not found) |
| `46f686d` | feat: Sepolia Altana session attempt (task S3) — quote sufficient, grant BLOCKED on relay auth-item nonce; test 3/3 — `src/authority/altana-sepolia.cjs`, `tests/sepolia-altana.test.cjs`, `verification/sepolia-altana.md` |
| (this report) | docs: this report + `src/authority/SESSION.md` Sepolia attempt section |

No commit contains `wallets/`, `*.key`, or any private key material.
No private key was printed anywhere in this task. Keys were read at
run time only (`wallets/lender.key`, `wallets/agent.key`).

## 1. TDD — RED observed, then GREEN

- **RED:** the test was written first and run before the module
  existed: `MODULE_NOT_FOUND` for
  `src/authority/altana-sepolia.cjs` — no live Sepolia session yet
  (commit `16e0b8d`).
- **First live run (module written): 2 pass, 1 fail.** The two setup
  tests passed (config, wallet, design); the live test failed because
  the grant was refused with an error the test did not expect:
  `AltanaError unknown: Invalid auth item nonce, expected 6, got 0.
  Try again; the debug log has the whole failure.` The test had
  asserted that only an `insufficient_funds` refusal counts as the
  BLOCKED outcome. That assertion was wrong for this refusal, not the
  refusal itself: the quote had already said the wallet CAN pay, so
  the failure is a different, exact relay error, not a funding
  shortfall.
- **GREEN (test corrected, see §7): 3 pass, 0 fail** in ~16 s
  (`node --test tests/sepolia-altana.test.cjs`). The live test now
  retries the identical grant once and asserts the second refusal is
  byte-identical to the first (determinism evidence), and accepts
  either `insufficient_funds` or the exact recorded nonce refusal as
  the BLOCKED outcome. Any other error is still a test failure.

## 2. Pre-flight verification (read-only, before any attempt)

All via `cast` against `https://celo-sepolia.drpc.org` (~05:55 WAT):

- Chain `11142220`.
- Sepolia KeyStore `0xCC3df52B6aD826781AAD86EcEB1459ed0b1Ae3F6`: code
  present, **8,756 bytes** (same size as the mainnet KeyStore).
  KeyStoreController
  `0x54eAb49d805336DB8591BAAF9ac630D0A58Ad2cD`: code present, 3,609
  bytes.
- Balances: lender `3.952632025301927356`, agent `0.946135772737`,
  owner `0.893700199998380023` Sepolia CELO — matching the brief.
- Code present: TNGN `0x3D9B49d4730eB8882c793d7750187B74eE26fb88`,
  Sepolia USDT `0xd077A400968890Eacc75cdc901F0356c943e4fDb`,
  settlement `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C`.
- Gas price 50.001 gwei.

SDK config verified from the installed source
(`node_modules/@altananetwork/sdk/dist/config.js`, `@altananetwork/sdk`
1.2.0): `CELO_SEPOLIA` chainId `11142220`, keyStore
`0xCC3df52B6aD826781AAD86EcEB1459ed0b1Ae3F6`, keyStoreController
`0x54eAb49d805336DB8591BAAF9ac630D0A58Ad2cD`, publicRpcUrl
`https://forno.celo-sepolia.celo-testnet.org`, explorer
`https://sepolia.celoscan.io`, relayUrl `TESTNET_RELAY_URL` =
`https://testnet-relay.altana.network`, `provisionAlso: [SEPOLIA]`,
native price feed = Chainlink CELO/USD on Celo (max age 7200 s).
The `grantSession`/`quoteGrantSession` surface was confirmed from
`dist/client.d.ts` + `dist/quoteSession.d.ts` before use: the quote
runs the same planning as the grant with every write replaced by a
quote — nothing is signed or sent.

## 3. Per-requirement status

### Req 1 — Failing test first (`tests/sepolia-altana.test.cjs`) — DONE

Live Sepolia via the SDK (NOT forge fork tests). Three tests:

1. SDK `CELO_SEPOLIA` config matches the brief; Sepolia KeyStore has
   code on-chain before any write.
2. Wallet resolves to the lender address; design is exactly the
   brief (see §4).
3. Relay fee quote first, then grant only if the wallet can pay;
   outcome recorded (live session, or exact BLOCKED refusal).

RED then GREEN as in §1. Final run: **3 pass, 0 fail**.

### Req 2 — Read the SDK's Sepolia config first — DONE

See §2. Exact config values recorded in the test, in
`src/authority/altana-sepolia.cjs`, in
`verification/sepolia-altana.md`, and in `src/authority/SESSION.md`.
KeyStore code verified on-chain (`eth_getCode`, 8,756 bytes) before
any write.

### Req 3 — Attempt the grant on Sepolia — DONE, BLOCKED (not on funds)

Admin = lender key, session key = agent key, cap = exact advance
`1,463,462,509` raw TNGN, allowlist = settlement `close()` + Sepolia
USDT transfer + TNGN transfer, expiry 24h. Testnet relay only.

**Relay fee quote FIRST** (`client.quoteGrantSession`, nothing signed
or sent), `complete: true`:

| Field | Value |
|---|---|
| Leg | account, chain 11142220, payer lender `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` |
| Fee token | Sepolia USDC `0x01C5C0122039549AD1493B8220cABEdD739BC44E` (chosen by the relay) |
| Fee | `1,042,302` raw USDC (1.042302 USDC) |
| Value / needed | `455,109,640,049,648,322` wei = 0.455109640049648322 CELO (KeyStore registration value carried natively) |
| Combined gas (quoted) | 4,527,145 |
| Balances | USDC 20,000,000 held vs 1,042,302 needed — sufficient; CELO 3.952632025301927356 held vs 0.455109640049648322 needed — sufficient |

The lender's 20 Sepolia USDC (balance confirmed independently with
`cast call balanceOf` = `20000000`) covers the relay fee; the 0.4551
CELO value is under the brief's ~0.5 CELO stop. The quote says the
grant is AFFORDABLE — this is not the mainnet `insufficient_funds`
story (mainnet: needs ~22.76 CELO, wallet held 0).

**Grant attempt** (with `expectedCost` from the quote line, per the
SDK's own guidance for wording a shortfall): refused by the testnet
relay before any transaction:

> `AltanaError unknown: Invalid auth item nonce, expected 6, got 0. Try again; the debug log has the whole failure.`

**Identical retry** (same args, in-test): the identical error
returned. Deterministic, not transient. No transaction was sent in
either attempt, no funds moved, no gas spent.

**Diagnosis.** The lender EOA's nonce on Celo Sepolia is **6** (from
the S1/S2 txs; still 6 afterwards — §6), while the relay prepared
the EIP-7702 authorization with nonce **0**. A read-only check shows
the lender's nonce on Celo mainnet is **0** — matching the prepared
nonce, so the relay appears to have read the admin EOA's nonce on the
wrong chain. Supporting evidence from the SDK source:

- The SDK never sets an auth nonce client-side (no `nonce` in
  `GrantSessionOptions`, no `getTransactionCount` anywhere in
  `node_modules/@altananetwork/sdk/dist/`): the nonce comes from the
  relay's `prepareCalls` (Porto `wallet_prepareCalls`).
- The SDK's built-in `retryInvalidNonce` only retries reasons
  matching `/InvalidNonce/i`; `Invalid auth item nonce` does not
  match, so no automatic retry fired.
- The SDK's `errors.js` explicitly notes this variant: "`invalid
  auth item nonce` is the EOA's nonce having moved on, which is a
  different cause with a different answer" — and deliberately does
  NOT classify it as `wallet_unknown_to_relay` or
  `insufficient_funds`.

No workaround was attempted: no mainnet relay, no fund-moving, no
contract change, no different admin key (the admin is fixed as the
lender key by the brief). There is no client-side knob for this in
the installed SDK 1.2.0.

### Req 4 — Session-key close if the grant succeeds — NOT APPLICABLE (no live session)

The grant did not succeed, so there is no session key to close with.
Nothing was funded, no `close()` was executed via any key, the
settlement still holds 0 TNGN, and no payout happened. A lender-EOA
close was NOT substituted (that is S5's documented fallback, not
this task's). The fresh proof/quote/Accept for run-size economics
(face ≈ 1,829,328,136 raw, advance `1,463,462,509` raw) was NOT
generated — it would be pointless without a live session, and the S2
control nonces 1796618480430–1796618480432 were not reused.

### Req 5 — Record the BLOCKED outcome — DONE

- `src/authority/SESSION.md`: new "Sepolia attempt — task S3"
  section with the exact quote, the exact relay error, the diagnosis,
  and the 0-spend result; the stale "No Sepolia grant was attempted"
  line in the older Sepolia section is annotated as superseded.
- `verification/sepolia-altana.md`: the full recorded trace (config,
  design, quote JSON, grant + retry JSON), written by the test.
- This report (§3, §7).

### Req 6 — Independent on-chain verification — DONE

All reads via `cast` against drpc Sepolia after the run (§6 for the
figures): KeyStore code 8,756 bytes; lender nonce still 6, agent
nonce still 4; lender/agent/owner balances exactly as before the
attempts; settlement TNGN balance 0; lender Sepolia USDC balance
20,000,000 (confirming the quote's balance row). No transaction was
sent by this task, so there is no receipt to verify — the absence
itself is the verification (nonces and balances unchanged).

### Req 7 — Test passes, committed — DONE

Full run: **3 pass, 0 fail** (~16 s). One commit per step-group (see
commit table). Regression check: `tests/sepolia-deploy.test.cjs`
still **4/4 pass** with the S1 addresses set (run after this task;
first run without the env vars failed 3/3 on unset
`SEPOLIA_*_ADDRESS` — a missing-env failure, not a regression;
re-run with the addresses set passed 4/4).

## 4. Session design (as attempted — DESIGNED-ONLY, no live grant)

| Parameter | Value |
|---|---|
| Admin (wallet) | Lender `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` (counterfactual wallet address = admin address) |
| Session key | Agent `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (Sepolia agentId 1252) |
| Spend cap | Exactly the advance: `1,463,462,509` raw TNGN per day (token `0x3D9B49d4730eB8882c793d7750187B74eE26fb88`) |
| Allowlist (calls only) | Settlement `close()` (`0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C`, selector `0x187ec212`) + Sepolia USDT `transfer(address,uint256)` (`0xd077A400968890Eacc75cdc901F0356c943e4fDb`) + TNGN `transfer(address,uint256)` ONLY |
| Expiry | 24h from grant |
| Textile reactor | NOT allowlisted — no Sepolia deployment, no Celo Sepolia corridor; the mainnet reactor address `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` was NOT put in a Sepolia allowlist |
| KeyStore | `0xCC3df52B6aD826781AAD86EcEB1459ed0b1Ae3F6` (8,756 bytes on Sepolia) |
| KeyStore registration | NOT REGISTERED — no grant executed |
| Revocation | N/A — nothing granted to revoke |

## 5. Spend reconciliation

- Total task spend: **0 CELO** (0 wei). No transaction was sent by
  this task in any leg: the quote signs/sends nothing, and both grant
  attempts were refused at prepare time.
- Lender balance before/after: `3.952632025301927356` CELO, unchanged.
  Agent: `0.946135772737` CELO, unchanged. Owner:
  `0.893700199998380023` CELO, unchanged. Lender nonce before/after:
  6, unchanged. Agent nonce: 4, unchanged.
- Had the grant succeeded, the quoted cost would have been
  0.455109640049648322 CELO + 1.042302 Sepolia USDC — under the
  brief's ~0.5 CELO stop. That cost was never incurred.

## 6. Independent verification (cast, drpc Sepolia, after the run)

| Check | Result |
|---|---|
| Chain ID | `11142220` |
| KeyStore code | 8,756 bytes (`0xCC3df52B…`) |
| KeyStoreController code | 3,609 bytes (`0x54eAb49d…`) |
| Lender nonce | `6` (unchanged — no tx sent) |
| Agent nonce | `4` (unchanged) |
| Lender balance | `3952632025301927356` wei (unchanged) |
| Agent balance | `946135772737000000` wei (unchanged) |
| Owner balance | `893700199998380023` wei (unchanged) |
| Lender Sepolia USDC balance | `20000000` raw (20 USDC, matches the quote) |
| Settlement TNGN balance | `0` |
| Lender nonce on Celo mainnet (read-only) | `0` (matches the relay's prepared nonce — supports the wrong-chain-nonce diagnosis) |

## 7. What is BLOCKED / UNVERIFIED

- **The Sepolia Altana session grant — BLOCKED (deterministic relay
  refusal).** Exact error (twice, identically): `AltanaError unknown:
  Invalid auth item nonce, expected 6, got 0. Try again; the debug
  log has the whole failure.` The relay prepared the EIP-7702
  authorization with nonce 0 for an admin EOA whose Sepolia nonce is
  6. This is NOT an `insufficient_funds` refusal — the quote proves
  the wallet can pay (0.4551 CELO + 1.04 USDC against 3.95 CELO + 20
  USDC held).
- **The session-key close leg (req 4) — NOT APPLICABLE.** No live
  session exists, so no session-key `close()` could be attempted.
  Nothing was funded and nothing settled; this is a missing
  precondition, not a second failure.
- **The relay's nonce source — INFERRED, not proven.** The diagnosis
  (relay read the admin nonce on the wrong chain) rests on: the
  lender's mainnet nonce is 0, matching the prepared nonce; the SDK
  never sets the nonce client-side; the relay's prepare is a
  black box. The relay's own debug log was not obtained (the SDK
  surfaces no debug-log path for it). The refusal itself and its
  determinism are proven; the mechanism is the best-supported
  explanation, not a verified fact.
- **Whether a fresh (nonce-0) admin EOA would grant — UNTESTED, and
  NOT attempted.** It would mean a different admin and a different
  wallet address, contradicting the brief's fixed admin = lender key,
  so it was not tried. It is a hypothesis for the coordinator, not a
  finding of this task.
- **Not attempted (per the brief):** Self passport scan; faucet
  agent-key flow; signing any challenge for any agentId other than
  Sepolia 1252; Anvil restart; `agent.json` rewrite; mainnet
  anything; fund-moving between wallets.

## 8. Concerns for the coordinator / reviewer

1. **This BLOCKED is different in kind from the mainnet BLOCKED.**
   Mainnet is a funding problem (~22.76 CELO needed, 0 held). Sepolia
   is a relay/SDK nonce problem on a funded wallet. Funding the
   wallet further will not unblock Sepolia; neither will retrying —
   the error is deterministic. The unblock needs a relay-side or
   SDK-side answer: either the testnet relay must prepare the auth
   item with the admin EOA's nonce on the target chain (11142220),
   or the SDK must expose a nonce override for `grantSession`.
   Worth raising with Altana (the SDK's own `QUESTIONS/sdk.md`
   reference in `relay.js` shows this nonce area is a known open
   relay-side fix: "allocate from `max(on-chain, in-flight) + 1`").
2. **The test's first failure was a test bug, not a task finding.**
   The live test initially accepted only `insufficient_funds` as a
   BLOCKED outcome; the real refusal was a different exact error.
   The fix (accept the exact recorded nonce refusal, with an
   identical-retry determinism check) is committed in `46f686d`.
   The lesson for later Sepolia tasks: assert the recorded outcome
   against the relay's actual error vocabulary, not only the
   mainnet-shaped one.
3. **The quote's fee token is USDC, not CELO.** The relay chose
   Sepolia USDC (1.042302) for its fee while the 0.4551 CELO value
   rides natively. If a future grant attempt ever succeeds, the
   wallet needs BOTH: the CELO value and the USDC fee. The lender
   currently holds 20 Sepolia USDC, so this is covered — but a
   fresh-wallet retry (concern 4) would need USDC funding too, and
   there is no Sepolia USDC faucet named in the brief.
4. **A fresh-admin hypothesis exists but is out of bounds for this
   task.** An admin EOA with Sepolia nonce 0 (fresh key, funded with
   ~0.46 CELO + ~1.05 USDC) would plausibly grant, since the relay's
   prepared nonce 0 would then be correct. That changes the wallet
   address, the funding, and the trust story (the lender would no
   longer be the admin), so it needs Jason's explicit decision — it
   is NOT a silent workaround this task could take. If Jason wants
   it, it is a new task, not a retry of this one.
5. **S5's recorded run does not depend on this grant.** The
   session-key close was this task's conditional leg; S5's documented
   fallback is a lender-EOA close. This BLOCKED does not block S5 —
   it only means S5 cannot use a session-key close unless the nonce
   issue is fixed first.

## 9. Next step

Two paths, coordinator's call:

- **(a) Unblock the grant:** raise the auth-item nonce refusal with
  Altana (testnet relay preparing nonce 0 for a Sepolia-nonce-6 admin
  EOA), or check for an SDK version past 1.2.0 with a nonce override
  / fixed prepare. Re-run `tests/sepolia-altana.test.cjs` after any
  fix — it will grant (quote already sufficient) and the session-key
  close leg (req 4) can then proceed.
- **(b) Proceed without the session:** S5's recorded run uses its
  documented lender-EOA close fallback; the session stays
  DESIGNED-ONLY on Sepolia. The per-quote binding (S2) already holds
  on Sepolia, so S5 is not gated on this grant.

Either way, no further grant retries in this task's form: the refusal
is deterministic, and each retry is another identical refusal.
