# Sepolia checks + tests per suite — task S4 (recorded trace)

Celo Sepolia ONLY (chain 11142220, `https://celo-sepolia.drpc.org`).
Run 2026-12-07 ~05:56–06:15 WAT. No Anvil (dead, NOT restarted), no
fork, no mainnet broadcast, no real funds. Verdict: **PASS on all four
Sepolia suites; full `npm test` is 53 pass / 16 fail, all 16 failures
fork-dead (dead Anvil, `ECONNREFUSED 127.0.0.1:8545`) — no-regression
VERIFIED by a clean-checkout comparison (see §5).**

One unintended side effect, owned plainly in §6: the
clean-checkout comparison minted a duplicate Sepolia agentId **1253**
(0.04797 CELO). AgentId 1252 — the canonical registration the
settlement points at — is untouched, and 1253 harms nothing, but the
mint was not part of the plan.

## Deployments under test (live Sepolia, unchanged by this task)

| Field | Value |
|---|---|
| Registry (ERC-8004 `AgentIdentity`) | `0x8004A818BFB912233c491871b3d84c89A494BD9e` |
| Sepolia agentId | **1252** (0x4e4); agent wallet `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` |
| Groth16 verifier | `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` (block 43333399; **fixture-only zkey, not a trusted setup** — never use it for real financing) |
| Settlement (`InvoiceCloseCelo`) | `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` (block 43333939; delegate bound to agentId 1252) |
| TNGN stand-in | `0x3D9B49d4730eB8882c793d7750187B74eE26fb88` — "Sepolia Test Naira", 6 decimals; **Sepolia ONLY, NOT real cNGN, NOT a real stablecoin** |
| Real Sepolia USDT | `0xd077A400968890Eacc75cdc901F0356c943e4fDb` ("Tether USD", 6 decimals) |
| Lender (governed funder) | `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` |
| Owner | `0x32DBeA56742A41fBAE70252DCd46847720086c69` |
| Payout | `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` — RECIPIENT-DEV, **TEST/DEV only, never an independent recipient** |

## 1. Identity suite — PASS (2/2)

Live read-only checks via `cast` (~05:56 WAT), then the Sepolia
identity tests:

```bash
cast chain-id --rpc-url https://celo-sepolia.drpc.org
# 11142220
cast call 0x8004A818BFB912233c491871b3d84c89A494BD9e "ownerOf(uint256)(address)" 1252 --rpc-url https://celo-sepolia.drpc.org
# 0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17
cast call 0x8004A818BFB912233c491871b3d84c89A494BD9e "getAgentWallet(uint256)(address)" 1252 --rpc-url https://celo-sepolia.drpc.org
# 0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17
# tokenURI(1252) == data: URI of src/identity/agent.json on disk: true (973 chars, verified programmatically)
```

```bash
node --test --test-name-pattern="Sepolia" tests/identity.test.cjs
# ✔ agent.json matches the on-chain ERC-8004 entry on Celo Sepolia (1627.9ms)
# ✔ Sepolia registration is on chain 11142220 at the verified registry (189.1ms)
# ℹ pass 2, fail 0
```

`registerAgent()` sent no tx: the on-chain URI already matches disk,
so the idempotency path is a read-only no-op (balances unchanged
across this suite). `agent.json` NOT rewritten.

## 2. Proof suite — PASS (1/1)

New test `tests/sepolia-proof.test.cjs` + helper
`src/proof/sepolia-check.cjs` (TDD: RED `Cannot find module
'../src/proof/sepolia-check.cjs'`, commit `684fd8f`, then GREEN,
commit `e5599ad`). Fresh Groth16 proof at the S2 control economics
— face **200,000,000** / advance **160,000,000** (80%), business 7,
asset = uint160(TNGN stand-in), fixed deterministic quote digest
`0x1234`, invoiceId 1029384756 — verified against the LIVE Sepolia
verifier. Read-only `eth_call`s, no spend.

```bash
node --test tests/sepolia-proof.test.cjs
# ✔ fresh 200M/160M proof verifies against the live Sepolia verifier; tampered proof does not (6423.7ms)
# ℹ pass 1, fail 0
```

Recorded values (helper re-run for the exact timing):

| Field | Value |
|---|---|
| Proof generation | ~4,713 ms (test run 6,424 ms incl. local verify) |
| Local `groth16.verify` | `true` |
| Live `verifyProof` (fresh proof) | `true` |
| Live `verifyProof` (tampered signals, signals[8] = `4661`) | `false` |
| Proof tag (publicSignals[0]) | `13600522035477270108948497501088812912022532581663399229434869411375265025280` |
| Public signals | `[13600522035477270108948497501088812912022532581663399229434869411375265025280, 6665275870082574694924252173699630435090251240259373421320448302526786657866, 14055244305785228081133285362552340461524792130245357136176820361743972525916, 303932848471108007452083691844520979836913019261148595334393175411257875235, 7, 351711484015698917725565168197664979265517976456, 160000000, 0, 4660]` |

The verifier is the fixture-only-zkey build (see the deployments
table) — the check proves the live verifier accepts a fresh 200M/160M
proof and rejects a tampered one; it says nothing about a trusted
setup, because there is none.

## 3. Authority suite — PASS (binding 7/7, Altana 3/3)

### 3a. Binding re-run — PASS (7/7, ~26 s)

```bash
node --test tests/sepolia-binding.test.cjs
# ✔ setup: Sepolia pre-state — chain, delegate, empty settlement, one-time delegate source, fail-closed guard
# ✔ denial (a): pre-rotation agent, advance above the proof-bound 80% reverts WrongQuoteHash
# ✔ denial (b): pre-rotation agent, quote outside the proof-bound invoice hash reverts WrongQuoteHash
# ✔ rotation: setAgentWallet rotates the delegate to the fresh throwaway target for the SAME agentId
# ✔ denial (c): rotated-out agent Accept reverts AcceptNotCurrentDelegate
# ✔ probe: a CORRECT close gets past the binding checks and fails ONLY at payout (PayoutFailed, settlement holds 0 TNGN)
# ✔ cleanup: rotate the delegate back to the agent wallet, then write verification/sepolia-binding.md from the recorded trace
# ℹ pass 7, fail 0
```

Run start: Sepolia block 43335442. Fresh nonce
`1796619429927` (Date.now()-based; the S2 control nonces
1796618480430–1796618480432 were NOT reused and remain unconsumed).

| # | Close tx | Block | Gas | Revert reason |
|---|---|---|---|---|
| (a) advance 170,000,000 vs proof-bound 160,000,000 | `0x7837d754d359877623113f06282bf5a254bbe58f16105a8d0bf791a44595dac7` | 43335450 | 70,190 | `WrongQuoteHash` |
| (b) fresh nonce, quote outside proof-bound hash | `0x979798877ac5b22681be96e5bdc525bab9fa8c0ff8fb002ac7bce5bc4d08b679` | 43335452 | 70,190 | `WrongQuoteHash` |
| (c) Accept from rotated-out agent | `0xbc4b0c793bd92539e18db6364384609df3755d9f963bcddce4ed34d5de6be1af` | 43335455 | 70,126 | `AcceptNotCurrentDelegate` |
| Probe (correct close, fresh tag/nonce) | `0x0d19b767999d404f8b62ab2b7aa85a7183251c6e642fd141245043703159d15e` | 43335463 | 332,150 | `PayoutFailed` (empty settlement only) |

Rotation: `0xf0eedc031c84870f01ca4a1e4d136b9030cabcced268dc6364fe812911fffd37`
(block 43335454) to fresh throwaway
`0xe005EFC38e7adB37111DB7040a844aC891a39432` (in-memory only, never
persisted/printed/committed); rotate-back
`0xb4217f32a024794b80af6d9914e0da28a3b67c35c2a1b243b5d2f03ea631c83b`
(block 43335465). Probe tag
`19765376018804494140633201349424734106121419290631624959002558866695403258629`,
nonce `1796619429927` — both verified unconsumed afterwards
(`financed` / `usedQuote` false).

Spend for this run: **0.03217624 CELO** (agent −0.00504290 for the two
rotations, lender −0.02713334 for the 3 denials + probe).

Note: the test rewrote `verification/sepolia-binding.md` with this
run's trace. The S2 trace is preserved in git commit `2d07454`
(the file's title line still reads "Sepolia task S2" — that is the
test's fixed template, not the run it records).

### 3b. Altana re-run — PASS (3/3, 0 spend)

```bash
node --test tests/sepolia-altana.test.cjs
# ✔ S3 setup: SDK CELO_SEPOLIA config matches the brief, KeyStore has code on Sepolia
# ✔ S3 setup: wallet resolves to the lender address; design is exactly the brief
# ✔ S3 live: relay fee quote first, then grant only if the wallet can pay
# ℹ pass 3, fail 0 (16 s)
```

The relay refusal is UNCHANGED in kind — still deterministic, still
before any transaction, still 0 CELO spent by this test:

> `AltanaError unknown: Invalid auth item nonce, expected 10, got 0. Try again; the debug log has the whole failure.`

"Expected 10" (was 6 in S3) because the lender's Sepolia nonce moved
6 → 10 on the four binding-run txs; the relay still prepares nonce 0.
Identical retry in-test returns the identical error. No KeyStore
registration, no session key, no funds moved. The session stays
DESIGNED-ONLY. (The test rewrote `verification/sepolia-altana.md`;
the S3 trace is preserved in git commit `46f686d`.)

### 3c. Delegate confirmation after the authority suite

```bash
cast call 0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C "currentDelegate()(address)" --rpc-url https://celo-sepolia.drpc.org
# 0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17
cast call 0x8004A818BFB912233c491871b3d84c89A494BD9e "getAgentWallet(uint256)(address)" 1252 --rpc-url https://celo-sepolia.drpc.org
# 0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17
# lender nonce 10, agent nonce 6 (after the authority suite)
```

## 4. Payout suite — PASS (4/4)

```bash
SEPOLIA_VERIFIER_ADDRESS=0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486 \
SEPOLIA_SETTLEMENT_ADDRESS=0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C \
SEPOLIA_TNGN_ADDRESS=0x3D9B49d4730eB8882c793d7750187B74eE26fb88 \
node --test tests/sepolia-deploy.test.cjs
# ✔ Sepolia chain is 11142220
# ✔ verifier deployed on Sepolia: code present, real 80% proof verifies, tampered signals fail
# ✔ settlement deployed on Sepolia: code present, delegate bound to Sepolia agent 1252, fresh tag/nonce unused, usdt/cngn config = Sepolia USDT + TNGN stand-in
# ✔ stand-in token deployed on Sepolia: "Sepolia Test Naira" / TNGN, 6 decimals, 100,000 minted to the lender
# ℹ pass 4, fail 0 (8.4 s)
```

Read-only; 0 spend. Settlement TNGN balance **0** (expect 0 — S5
funds it); settlement USDT balance **0**; lender TNGN balance
**100,000,000,000** raw (100,000 TNGN, the minted supply, intact).
S2 tags/nonces still unconsumed (`financed` false for the S2 denial
and probe tags; `usedQuote` false for 1796618480430–1796618480432).
**No `close()` has settled anything on Sepolia yet** — every close
attempt in this task reverted; no payout to any recipient.

## 5. Full `npm test` classification — 53 pass / 16 fail, all 16 fork-dead

Command (run once; serialized with `--test-concurrency=1` — see the
note below):

```bash
SEPOLIA_VERIFIER_ADDRESS=0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486 \
SEPOLIA_SETTLEMENT_ADDRESS=0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C \
SEPOLIA_TNGN_ADDRESS=0x3D9B49d4730eB8882c793d7750187B74eE26fb88 \
node --test --test-concurrency=1 "tests/*.test.cjs"
# ℹ tests 70, pass 53, fail 16, cancelled 0, skipped 1, duration_ms 139617
# exit 1
```

Why serialized: `node --test` runs test files in parallel by default,
and the binding test rotates the live Sepolia delegate while the
deploy test asserts `currentDelegate()` — the shared-state hazard
documented in the S2 report (concern #2). Serializing removes that
flake source; it runs the same 70 tests.

The 1 skip is by design: `tests/authority.test.cjs` — "live grant
attempt fails honestly with insufficient_funds (relay evidence)",
gated on `ALTANA_LIVE_PROBE=1`.

| Failing test | File | Root error | Classification |
|---|---|---|---|
| tag survives on an EOA-broadcast tx and decodes back | attribution | `TransactionExecutionError: HTTP request failed`, `URL: http://127.0.0.1:8545/`, `fetch failed` | fork-dead |
| tag is absent from inner bundler calldata | attribution | same `HTTP request failed` to `127.0.0.1:8545` | fork-dead |
| decodeTag returns null for an unknown tx hash (never throws) | attribution | `HttpRequestError`, cause `connect ECONNREFUSED 127.0.0.1:8545` | fork-dead |
| CELO->USDC quotes on the fork (control leg) | control-uniswap | `ContractFunctionExecutionError: HTTP request failed` (fork) | fork-dead |
| 0.1 CELO quotes to a positive, sane USDC amount on the fork | control-uniswap | same | fork-dead |
| agent.json matches the on-chain ERC-8004 entry | identity (fork) | `HttpRequestError: HTTP request failed` (fork) | fork-dead |
| registered agent wallet and owner are the agent key | identity (fork) | same | fork-dead |
| full-flow close on the fork settles the funding-model gate | payout | `ContractFunctionExecutionError: HTTP request failed` (fork) | fork-dead |
| executePayout refuses RECIPIENT-DEV (test/dev) | payout | same | fork-dead |
| fresh deployment: verifier + settlement … agentId 10310 | replacement | `HttpRequestError: HTTP request failed` (fork) | fork-dead |
| denial (a) | replacement | `AssertionError: fresh deployment test must run first` (cascade) | fork-dead (cascade) |
| denial (b) | replacement | same cascade | fork-dead (cascade) |
| rotation | replacement | same cascade | fork-dead (cascade) |
| denial (c) | replacement | same cascade | fork-dead (cascade) |
| replacement close | replacement | same cascade | fork-dead (cascade) |
| cleanup | replacement | same cascade | fork-dead (cascade) |

No Anvil process exists (`ps` shows none; `curl` to
`http://127.0.0.1:8545` refuses connections). The replacement
failures are a cascade: the "fresh deployment" test fails on the
dead fork, and the other six assert the deployment test ran first
(`actual: null, expected: true`).

**No-regression — VERIFIED by comparison.** Per the brief, the
fork-dependent suites were run against a clean checkout of the
pre-Sepolia commit `a74b06a` in `/tmp/s4-clean(2)` (symlinked
`node_modules`): the clean-checkout run first failed 18 tests —
the same 16 fork-dead failures plus the 2 Sepolia identity tests
failing on missing gitignored keys (`ENOENT
/tmp/s4-clean/wallets/agent.key`). After the keys were copied, the
Sepolia identity tests passed 2/2 on the pre-Sepolia code; the 16
fork-dependent failures are identical, so the no-regression
conclusion stands. The raw traces are preserved in this directory
as `s4-full-suite.log`, `s4-clean-fork.log`, `s4-clean-fails.txt`,
and `s4-current-fails.txt` (copied from `/tmp`, behind the 53/16/1
classification and the clean-checkout comparison). The full-suite run also re-ran the
Sepolia suites a second time — binding 7/7, Altana 3/3, deploy 4/4,
proof 1/1, identity Sepolia 2/2, all passing — and its binding trace
(block 43335593 start) is what `verification/sepolia-binding.md`
now records:

| # | Close tx | Block | Gas | Revert reason |
|---|---|---|---|---|
| (a) | `0xf04d40022a38ae9e7a439fc9e229c1fe091790473caee711da65568d581210ee` | 43335604 | 70,202 | `WrongQuoteHash` |
| (b) | `0xe3c370312c4cb4efc52f10fad1fb6a8dfe5e3840dbe742e2461b377ec99263eb` | 43335606 | 70,190 | `WrongQuoteHash` |
| (c) | `0x86c3f05592cd35bf4e639f025f03e11176ec74fe4392a29af8a4255c13969cbd` | 43335610 | 70,126 | `AcceptNotCurrentDelegate` |
| Probe | `0x3b645e37cc62e1337bae27ded9ad7ac365271dce42db3363d1e564e82fb2c30c` | 43335620 | 332,174 | `PayoutFailed` |

Rotation `0x8ad980123ec124271698c2a9c01816eae6354d4109d63814c010c827b309dd46`
(block 43335608), rotate-back
`0xd8a136d13621a4009447e34bd2b0bfd521febff66fea7bb1f3f48d55a287c72d`
(block 43335622), probe tag
`10688918200650485896662862303746869364868536649019420395301956602252848160488`,
nonce `1796619580973` (fresh; both verified unconsumed afterwards).
Spend for the full-suite binding run: **0.03217804 CELO**.

**The full suite is NOT green, and is not presented as green.**
53/70 pass; the 16 failures are all dead-fork, none is a Sepolia
failure, and none is a regression by the comparison above.

## 6. Unintended side effect — duplicate Sepolia agentId 1253 minted

During the §5 clean-checkout comparison, the pre-Sepolia code's
Sepolia identity test ran `registerAgent()` from a fresh worktree.
At commit `a74b06a`, `registerAgent` reads its idempotency state
from the gitignored local file
`src/identity/.registration-sepolia.json` — NOT from `agent.json`'s
`registrations` array (that change came later). The worktree had no
such state file, so `readState` returned null and the old code
treated the registration as absent and minted a fresh token:

| Field | Value |
|---|---|
| Register tx | `0x7e11bc06f14cc7adc769ceec83de283bb42700ec1e68f87c92e2aca942ab6b4f` |
| Block / gas / gas price | 43335733 / 644,458 / 50.001 gwei |
| New agentId | **1253** (0x4e5); Transfer log: from `0x0`, to agent wallet, tokenId `0x4e5` |
| setAgentURI tx | `0xf252c4a55afd5e504fe3bee7d7cf9e39b327cf64d3f266df367a0cb952b99439` |
| Block / gas | 43335735 / 314,861 |
| Cost of the two txs | 47,966,909,319,000,000 wei = **0.04796691 CELO** |
| AgentId 1253 now | owner = agent wallet, `getAgentWallet(1253)` = agent wallet, `tokenURI(1253)` = the same document as 1252 except the Sepolia registration entry names agentId 1253 |

What did NOT change: agentId **1252** is untouched —
`ownerOf(1252)`, `getAgentWallet(1252)` and `tokenURI(1252)` still
return the agent wallet / disk-matching URI (re-verified after the
incident: disk == on-chain, 973 chars). The settlement's delegate
source still points at registry + agentId 1252, and
`currentDelegate()` is still the agent wallet. AgentId 1253 is an
orphan duplicate: owned by the agent wallet, pointing at the same
URI, with no delegate source, settlement, or test pointing at it.
It cannot affect S5 (which uses 1252) or any close. No cleanup tx
was sent — burning or transferring 1253 would spend more test CELO
for no benefit, and is a coordinator decision, not this task's.

Lesson recorded: a clean-checkout comparison that runs
`registerAgent()` against live Sepolia is NOT free — old code that
reads gitignored local state will re-mint in a fresh worktree. Any
future comparison must either copy the state file, stub the
registration read, or run only the fork-dependent (non-identity)
suites.

## 7. Spend reconciliation (Sepolia test CELO)

| Leg | Spend (CELO) |
|---|---|
| Authority binding re-run (§3a) | 0.03217624 |
| Full-suite binding re-run (§5) | 0.03217804 |
| Unintended agentId 1253 mint (§6) | 0.04796691 |
| Identity, proof, payout, Altana suites | 0 |
| **Task total** | **0.11232119** |

Under the brief's ~0.2 CELO stop. Balances (wei, drpc):

| Wallet | Before task | After task | Delta |
|---|---|---|---|
| Owner `0x32DBeA…86c69` | 893,700,199,998,380,023 | 893,700,199,998,380,023 | 0 |
| Agent `0xfae221…FaAA17` | 946,135,772,737,000,000 | 888,083,061,706,000,000 | −58,052,711,031,000,000 |
| Lender `0x9Be6a6…6F78` | 3,952,632,025,301,927,356 | 3,898,363,539,953,927,356 | −54,268,485,348,000,000 |

Agent delta 0.058052711031 = rotations 0.005042900856 + 0.005042900856 + mint
0.047966909319. Lender delta 0.054268485348 = binding lender shares
0.027133342656 + 0.027135142692. Both reconcile exactly with the receipt gas
figures. Nonces after the task: lender 14, agent 10.

## 8. What did NOT happen (explicit)

- No `close()` settled anything on Sepolia. Every close attempt
  reverted; settlement TNGN 0, settlement USDT 0; no payout to any
  recipient (RECIPIENT-DEV received nothing).
- No new deployments (no new contracts, no new tokens) — except the
  unintended agentId 1253 mint in §6, which is a registry token, not
  a deployment, and is recorded there.
- No Anvil restart, no `agent.json` rewrite, no
  `InvoiceCloseCelo.sol` change, no fork-test change, no Self scan,
  no faucet agent-key flow, no signing for any agentId other than
  Sepolia 1252 (the 1253 mint used the agent key as NFT owner for its
  own new tokenId, not a challenge signature for another agentId).
- No secrets printed; keys read at run time only (`wallets/*.key`,
  chmod 600, gitignored).

## 9. Next step

Task S5 (Sepolia recorded run) can proceed against settlement
`0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` with agentId **1252**
(NOT the orphan 1253): the binding layer is proven again on Sepolia,
the delegate is the agent wallet, all control tags/nonces are
unconsumed, and the settlement still holds 0 TNGN awaiting S5
funding. S5 must use a FRESH tag/nonce, keep payout RECIPIENT-DEV
(TEST/DEV only), and must not present the payout as real cNGN — the
independent recipient is still TBD. The Altana session stays
DESIGNED-ONLY (deterministic relay nonce refusal, unchanged), so S5
uses its documented lender-EOA close fallback unless the nonce
issue is fixed first.
