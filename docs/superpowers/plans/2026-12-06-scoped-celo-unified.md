# Scoped Unified on Celo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port etvjay/scoped (invoice-financing, Sepolia) to Celo mainnet as one unified stack — ERC-8004 identity, Altana scoped session key, Uniswap v3 on Celo settlement, Textile FX local-currency payout — keeping the Groth16 80% proof, lender-signed quote, and agent-replacement denial intact, for a Loops House "Agents Open for Business" entry.

**Architecture:** Keep the scoped core unchanged (proof binds advance to quote; settlement pays the exact signed advance and returns excess to the lender in the same tx; only the current delegate's acceptance is honoured). Replace each Sepolia substrate with its Celo equivalent in its own task, so each replacement is independently testable: identity (Task 4), scoped authority (Task 5), per-quote binding (Task 6), settlement swap (Task 3), payout rail (Task 7). No task may claim the end-to-end loop until Task 9's negative control passes on Celo mainnet.

**Tech Stack:** Node 24, Foundry 1.10.1 (forge/cast/anvil, `~/.foundry/bin` — not on PATH by default), circom 2.2.3, snarkjs 0.7.6, viem 2.58.10, @altananetwork/sdk 1.2.0, @selfxyz/agent-sdk 0.3.1, @uniswap/v3-sdk 3.31.11, Solidity (InvoiceClose.sol port), Celo mainnet chain 42220, Forno RPC https://forno.celo.org.

**Spec:** Scoped source at `resources/scoped/repo` (commit `ad8351a43a37f59e9817c257e79bc207b5394668`, inventory `resources/scoped/INVENTORY.md`); Loops rules at `resources/loops/page.md`; Reed Council revival verdict at `~/workspace/agent-reed-council/LOOPS_SCOPED_CELO.md` (thought `ec197634e8d9`, verdict DROP as a build — this plan is the build Jason ordered anyway, gated by the verdict's hard stops); environment evidence at `ENVIRONMENT.md` and `resources/INVENTORY.md`.

## Global Constraints

- Chain is Celo mainnet, chain ID 42220, only. No testnet-only artifact counts toward Loops.
- Proof bound is exact: `5 * advance <= 4 * face` (advance at most 80% of attested face value); `advance` and `face` each 64 bits; issuer attestation is EdDSA-Poseidon over `Poseidon(invoiceId, business, asset, face)`; the proof does NOT prove the invoice is valid or collectible.
- Settlement pays exactly the signed advance to the exporter and returns swap excess to the governed lender in the same transaction; if output is below the advance the whole tx reverts.
- Every counted tx is signed by the entrant's own EOA and carries the ERC-8021 attribution tag in top-level calldata; no relayer, paymaster, or bundler on the money path.
- Payout recipient is a named, consented, independent recipient outside the team and not funded by the entrant or their main funder; never a family member.
- Textile firm quotes carry a ~12h taker signature; a quote that lapses before close is void and must be re-quoted, never reused.
- A close requires BOTH the lender-signed EIP-712 quote AND an agent-signed `Accept` bound to the current delegate; the lender signature alone authorises nothing.
- Loops closes Mon 7 Dec 10:00 WAT; no labelled partial port is filed after 08:00 WAT Mon 7 Dec; no end-to-end claim is made without a tagged EOA tx to a named, consented, independent recipient.
- No real funds are spent, no mainnet tx is sent, and no Loops submission is filed without Jason's explicit approval for that exact action.
- No skill named "obra" exists; the superpowers suite is the workflow. The council research gap fix (PARALLEL_API_KEY loader in `~/workspace/agent-reed-council/scripts/start_reed_mcp.py`) is done and must not be reverted.

## Review Focus

- ERC-8021 tag lost through an Altana relayer/bundler path: a counted tx whose tag sits in inner calldata scores zero; expect the tag to decode from top-level tx input on Celoscan for every counted tx.
- Per-quote binding silently absent: a close for a different quote hash, or an expired quote, being accepted; expect every such close to revert.
- Textile taker signature expiring mid-flow (~12h): a close attempted on a lapsed quote; expect the close to refuse and the operator to re-quote.
- Uniswap v3 pool depth insufficient for the exact advance plus excess return: a swap whose output is below the signed advance; expect the whole tx to revert and the lender to keep its input.
- Agent-replacement denial being a misconfigured allowlist rather than the invariant: an old agent denied for the wrong reason; expect the should-have-succeeded negative control (pre-replacement agent attempting a spend outside the quote hash) to revert for the quote-binding reason, and a correctly-bound replacement close to succeed.

---
### Task 1: Environment re-verification and execution-risk review

**Files:**
- Run: `scripts/verify-environment.sh`
- Read: `ENVIRONMENT.md`, `resources/INVENTORY.md`

**Interfaces:**
- Consumes: the environment prepared 2026-12-06 (workspace `~/workspace/scoped-celo/`)
- Produces: a green verify run and a written go/no-go note for running repo scripts

- [ ] **Step 1: Write the failing test**

```js
// tests/environment.test.cjs
test('verify-environment.sh exits 0 and reports every check', () => {
  const out = run('bash scripts/verify-environment.sh');
  assert(out.exitCode === 0);
  assert(out.stdout.includes('ALL CHECKS PASSED'));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/environment.test.cjs`
Expected: FAIL — `scripts/verify-environment.sh` is not yet executable / not yet written (it exists from env setup; if it already passes, extend the test to assert the scoped repo `node_modules` count is > 0 and `circom --version` prints `2.2.3`, so the test fails until those assertions are added)

- [ ] **Step 3: Implement the check in `scripts/verify-environment.sh`**

Add assertions for: node 24, `~/.foundry/bin/cast --version`, `.local/bin/circom --version` prints `2.2.3`, `node_modules/snarkjs` version `0.7.6`, `resources/scoped/repo/node_modules` present, and one read-only `eth_getCode` call against the ERC-8004 Identity Registry returning non-empty code.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/environment.test.cjs`
Expected: PASS

- [ ] **Step 5: Execution-risk review (no test; a written note)**

Read `resources/scoped/repo/AGENTS.md` and the repo scripts that the build will run (`invoice-financing/build-proof.sh`, `invoice-financing/proof.cjs`, `scripts/smoke-toolchains.cjs`). The scoped docs triggered an execution-risk flag during environment setup: record in `docs/superpowers/plans/2026-12-06-scoped-celo-unified.md` (append a note) exactly which repo scripts the build will execute and that they were reviewed, before any of them is run. Do not run any repo script before this note exists.

- [ ] **Step 6: Commit**

```bash
git add scripts/verify-environment.sh tests/environment.test.cjs
git commit -m "test: environment verification gate"
```

### Task 2: Proof port — compile the circuit and regenerate the verifier on Celo tooling

**Files:**
- Create: `src/proof/invoice.circom` (copied unchanged from `resources/scoped/repo/invoice-financing/invoice.circom`)
- Create: `src/proof/build-proof.sh`
- Create: `src/proof/Groth16Verifier.sol` (generated)
- Test: `tests/proof.test.cjs`

**Interfaces:**
- Consumes: circom 2.2.3, snarkjs 0.7.6, Powers of Tau 14 (same ceremony size as the Sepolia build)
- Produces: `prove(input) -> {proof, publicSignals}`, `verify(proof, publicSignals) -> boolean`; verifier contract with the same 7 public signals `[issuerX, issuerY, business, asset, advance, quoteHi, quoteLo]`

- [ ] **Step 1: Write the failing test**

```js
// tests/proof.test.cjs
test('proof verifies when advance is 80% of face', async () => {
  const { proof, publicSignals } = await prove(fixture({ face: 100n, advance: 80n }));
  assert(await verify(proof, publicSignals) === true);
});
test('proof fails when advance is 81% of face', async () => {
  const { proof, publicSignals } = await prove(fixture({ face: 100n, advance: 81n }));
  assert(await verify(proof, publicSignals) === false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/proof.test.cjs`
Expected: FAIL with "prove is not defined" (or verifier contract missing)

- [ ] **Step 3: Implement `prove`/`verify` in `src/proof/`**

Compile `invoice.circom` unchanged with circom 2.2.3, run the Powers-of-Tau ceremony (size 14), generate `invoice.zkey` and the Solidity verifier with snarkjs 0.7.6. The generated verifier retains its GPL notice. Do not change the circuit: `5 * advance <= 4 * face`, EdDSA-Poseidon issuer attestation, `tag = Poseidon(issuerX, issuerY, invoiceId)`, `dealBinding = Poseidon(tag, quoteHi, quoteLo)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/proof.test.cjs`
Expected: PASS (80% verifies, 81% does not)

- [ ] **Step 5: Commit**

```bash
git add src/proof tests/proof.test.cjs
git commit -m "feat: port Groth16 80% proof to Celo tooling"
```

### Task 3: Settlement contract port — InvoiceClose on Celo with Uniswap v3

**Files:**
- Create: `src/contracts/InvoiceCloseCelo.sol` (port of `resources/scoped/repo/invoice-financing/InvoiceClose.sol`)
- Create: `src/contracts/Deployment.s.sol`
- Test: `test/InvoiceCloseCelo.t.sol`

**Interfaces:**
- Consumes: Task 2 verifier (`Groth16Verifier.verifyProof`), Uniswap v3 Celo SwapRouter02 `0x5615CDAb10dc425a742d643d949a7F474C01abc4`, QuoterV2 `0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8`
- Produces: `close(quote, accept, proof)` — pays exactly `advance` to the recipient, returns excess to the lender in the same tx, reverts otherwise

- [ ] **Step 1: Write the failing test**

```solidity
// test/InvoiceCloseCelo.t.sol
function testClosePaysExactAdvanceAndReturnsExcess() public {
  // lender input USDT, swap via Uniswap v3, recipient receives exactly advance,
  // lender receives actual - advance in the same tx
}
function testCloseRevertsWhenSwapOutputBelowAdvance() public {
  // amountOutMinimum = advance; output below advance reverts the whole tx
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `forge test --match-contract InvoiceCloseCeloTest`
Expected: FAIL — contract does not exist

- [ ] **Step 3: Implement `InvoiceCloseCelo.sol`**

Port `InvoiceClose.sol`: EIP-712 `Quote` and `Accept` typed data with domain `InvoiceClose` v1 and chain ID 42220 (not 11155111); Groth16 check against the Task 2 verifier; `exactInputSingle` on the Celo router with fee tier from the Task 3 pool-depth probe (see step 3a); `amountOutMinimum = advance`; exact advance payout plus excess refund in the same tx; tag and nonce consumed before external calls.

- [ ] **Step 3a: Pool-depth probe (decision, recorded in the test file as a comment)**

Before choosing the fee tier and input token, probe the Celo Uniswap v3 pool for the settlement pair (USDT->cNGN or USDT->USDC, whichever the payout leg in Task 7 needs) with `QuoterV2.quoteExactInputSingle` at the demo advance (1 unit, mirroring the Sepolia recorded run). Record the quoted output and the chosen fee tier in `src/contracts/POOL_PROBE.md`. If no pool has depth for the exact advance, stop this task and record BLOCKED with the quoter output — do not invent a pool.

- [ ] **Step 4: Run test to verify it passes**

Run: `forge test --match-contract InvoiceCloseCeloTest`
Expected: PASS on a Celo mainnet fork (Anvil `--fork-url https://forno.celo.org`)

- [ ] **Step 5: Commit**

```bash
git add src/contracts test/InvoiceCloseCelo.t.sol
git commit -m "feat: port InvoiceClose settlement to Celo Uniswap v3"
```

### Task 4: Identity — ERC-8004 registration and Self Agent ID attestation

**Files:**
- Create: `src/identity/register.cjs`
- Create: `src/identity/agent.json`
- Test: `tests/identity.test.cjs`

**Interfaces:**
- Consumes: ERC-8004 Identity Registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` (mainnet), `@selfxyz/agent-sdk` 0.3.1
- Produces: `registerAgent() -> {agentId, txHash, agentURI}`; Self Agent ID registration session (human scans QR in the Self app — Jason-only step, never automated)

- [ ] **Step 1: Write the failing test**

```js
// tests/identity.test.cjs
test('agent.json matches the on-chain ERC-8004 entry', async () => {
  const { agentId } = await registerAgent();
  const onchain = await readIdentityRegistry(agentId);
  assert(onchain.agentURI === publishedAgentJsonUrl);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/identity.test.cjs`
Expected: FAIL — `registerAgent` not defined

- [ ] **Step 3: Implement `registerAgent()` in `src/identity/register.cjs`**

Publish `agent.json` (registration file, `type` `https://eips.ethereum.org/EIPS/eip-8004#registration-v1`) to a public URL, then register on the mainnet Identity Registry. Record the agent ID and tx hash in `src/identity/REGISTRATION.md`. Self Agent ID is passive attestation only: start the registration session and hand the QR to Jason; the task is complete when the session is started and the handoff is recorded, not when the passport proof completes (that is Jason's step).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/identity.test.cjs`
Expected: PASS (read-only check against the registry after registration)

- [ ] **Step 5: Commit**

```bash
git add src/identity tests/identity.test.cjs
git commit -m "feat: register agent on ERC-8004 with Self Agent ID"
```

### Task 5: Scoped authority — Altana wallet and session key

**Files:**
- Create: `src/authority/altana.cjs`
- Test: `tests/authority.test.cjs`

**Interfaces:**
- Consumes: `@altananetwork/sdk` 1.2.0, Task 3 settlement contract address, Textile LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`
- Produces: `createWallet(admin) -> wallet`, `grantSession(wallet, agentKey, permissions) -> session`, `revokeSession(session) -> txHash`

- [ ] **Step 1: Write the failing test**

```js
// tests/authority.test.cjs
test('session key can call close() and nothing else', async () => {
  const session = await grantSession({ calls: [closeCall], spend: [{ token: USDT, limit: CAP }] });
  await assertRejects(() => session.execute(transferToSelfCall));
});
test('owner revokes the session in one transaction', async () => {
  const tx = await revokeSession(session);
  assert(tx.status === 'confirmed');
  await assertRejects(() => session.execute(closeCall));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/authority.test.cjs`
Expected: FAIL — `grantSession` not defined

- [ ] **Step 3: Implement `createWallet`/`grantSession`/`revokeSession` in `src/authority/altana.cjs`**

Create the Altana Smart Agentic Wallet (owner holds the admin key; Altana never holds keys or funds). Grant the agent a session key with: a spend cap per token per period, an allowlist of exactly the contracts and methods the close needs (settlement contract `close`, Textile LimitOrderReactor swap, USDT approval/transfer), and an expiry. Record the wallet address, session KeyStore registration, cap, allowlist, and expiry in `src/authority/SESSION.md`. Do not grant a call the close does not need.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/authority.test.cjs`
Expected: PASS (out-of-allowlist call reverts; revocation works in one tx)

- [ ] **Step 5: Commit**

```bash
git add src/authority tests/authority.test.cjs
git commit -m "feat: Altana scoped session key for the close"
```

### Task 6: Per-quote binding — the invariant Altana cannot express

**Files:**
- Modify: `src/contracts/InvoiceCloseCelo.sol` (Task 3)
- Test: `test/PerQuoteBinding.t.sol`

**Interfaces:**
- Consumes: Task 3 `close()`, Task 5 session key
- Produces: `close()` reverts unless the presented quote digest equals the proof's bound `dealBinding` and the `Accept` recovers to the current delegate

- [ ] **Step 1: Write the failing test**

```solidity
// test/PerQuoteBinding.t.sol
function testCloseRevertsForWrongQuoteHash() public {
  // same proof, different quote digest -> revert
}
function testCloseRevertsForExpiredQuote() public {
  // quote past deadline -> revert
}
function testCloseRevertsWhenAcceptIsNotCurrentDelegate() public {
  // Accept signed by the rotated-out agent -> revert
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `forge test --match-contract PerQuoteBindingTest`
Expected: FAIL — binding checks not present (closes succeed for the wrong quote)

- [ ] **Step 3: Implement the binding checks in `InvoiceCloseCelo.sol`**

Enforce in `close()`: `dealBinding == Poseidon(tag, quoteHi, quoteLo)` from the proof's public signals; quote not expired; quote nonce unused; `Accept` recovers to the current delegate (ERC-8004 agent wallet for the exporter, replacing the Sepolia ENS `currentDelegate()` read). Record in `src/contracts/BINDING.md` why an Altana allowlist alone cannot express this (it can say "any `close()` on executor X", not "`close()` for quote Q").

- [ ] **Step 4: Run test to verify it passes**

Run: `forge test --match-contract PerQuoteBindingTest`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/contracts test/PerQuoteBinding.t.sol
git commit -m "feat: enforce per-quote binding in close()"
```

### Task 7: Textile FX payout — firm quote to cNGN for the independent recipient

**Files:**
- Create: `src/payout/textile.cjs`
- Test: `tests/payout.test.cjs`

**Interfaces:**
- Consumes: Textile RFQ API v2 (`fx-docs.textilecredit.com`), USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`, cNGN `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f`, LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`, Task 5 session key
- Produces: `getFirmQuote(amountUSDT) -> {quote, takerSignature, expiresAt}`, `executePayout(quote, recipient) -> txHash`

- [ ] **Step 1: Write the failing test**

```js
// tests/payout.test.cjs
test('firm quote converts USDT to cNGN at a live rate', async () => {
  const q = await getFirmQuote(100n * 10n ** 6n);
  assert(q.cngnOut > 0n && q.expiresAt > Date.now());
});
test('payout on a lapsed quote refuses instead of executing', async () => {
  const q = await getFirmQuote(1n * 10n ** 6n);
  await assertRejects(() => executePayout(expired(q), recipient));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/payout.test.cjs`
Expected: FAIL — `getFirmQuote` not defined

- [ ] **Step 3: Implement `getFirmQuote`/`executePayout` in `src/payout/textile.cjs`**

Request an RFQ v2 quote with the session wallet (no API key needed for quotes; a firm quote needs the Celo wallet holding USDT plus the ~12h taker signature). Append the ERC-8021 tag to `transactions.swap.data` before sending; if a Textile API key is used, leave `includeAttribution` off so the tag is the only one. Record the quote, rate, fee, expiry, and tx hash in `src/payout/PAYOUT.md`. The recipient is the named, consented, independent recipient only.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/payout.test.cjs`
Expected: PASS (read-only quote test runs without funds; the execution test runs only with Jason's explicit approval for that exact payout)

- [ ] **Step 5: Commit**

```bash
git add src/payout tests/payout.test.cjs
git commit -m "feat: Textile FX USDT->cNGN payout"
```

### Task 8: ERC-8021 attribution — tag every counted tx, decode-verify before filing

**Files:**
- Create: `src/attribution/tag.cjs`
- Test: `tests/attribution.test.cjs`

**Interfaces:**
- Consumes: `celo-org/attribution-tags` (cloned at `resources/loops/attribution-tags`), every tx-sending call site (Tasks 3, 5, 7)
- Produces: `tagCalldata(calldata) -> taggedCalldata`, `decodeTag(txHash) -> tag | null`

- [ ] **Step 1: Write the failing test**

```js
// tests/attribution.test.cjs
test('tag survives on an EOA-broadcast tx and decodes back', async () => {
  const txHash = await sendTaggedProbe();
  assert((await decodeTag(txHash)) === ORGANIZER_TAG);
});
test('tag is absent from inner bundler calldata', async () => {
  // documents the known failure mode: a relayer/bundler tx must NOT be counted
  assert(await decodeTag(bundlerTxHash) === null);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/attribution.test.cjs`
Expected: FAIL — `tagCalldata` not defined

- [ ] **Step 3: Implement `tagCalldata`/`decodeTag` in `src/attribution/tag.cjs`**

Append the organiser's ERC-8021 tag as a calldata suffix in the code that builds and sends transactions (never in the smart contract). Obtain the organiser's tag code in writing before this task starts; if no code has been issued, record BLOCKED and stop. Verify by decoding the tag back from the tx input on Celoscan before any submission.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/attribution.test.cjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/attribution tests/attribution.test.cjs
git commit -m "feat: ERC-8021 attribution tagging with decode check"
```

### Task 9: Agent-replacement negative control on Celo mainnet

**Files:**
- Create: `tests/replacement.test.cjs`
- Create: `evidence/replacement.md`

**Interfaces:**
- Consumes: Tasks 2–8 (proof, settlement, identity, Altana session, binding, payout, tagging)
- Produces: a recorded mainnet trace proving the invariant, or a falsification of it

- [ ] **Step 1: Write the failing test**

```js
// tests/replacement.test.cjs
test('pre-replacement agent attempting a spend outside the quote hash reverts for the binding reason', async () => {
  await assertRejects(() => oldAgent.close(outsideQuote), /binding/);
});
test('replacement agent closes with the same quote and proof and pays the exact advance', async () => {
  const receipt = await newAgent.close(sameQuote, sameProof);
  assert(receipt.paidToExporter === signedAdvance);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/replacement.test.cjs`
Expected: FAIL — no mainnet trace exists yet

- [ ] **Step 3: Run the negative control on Celo mainnet (Jason approval required for each tx)**

Deploy the Task 2 verifier and Task 3 settlement from the pinned commit, grant the Task 5 session, and have the PRE-replacement agent attempt a spend that is (a) above the per-quote bound and (b) outside the invoice hash. Record the revert reason and tx hash in `evidence/replacement.md`. If that attempt succeeds, the agent-replacement claim is falsified: stop, record FALSIFIED, and do not file. If it reverts for the right reason, rotate to the replacement agent and close with the same quote and proof.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/replacement.test.cjs`
Expected: PASS with real tx hashes in `evidence/replacement.md`

- [ ] **Step 5: Commit**

```bash
git add tests/replacement.test.cjs evidence/replacement.md
git commit -m "test: agent-replacement negative control on Celo mainnet"
```

### Task 10: Evidence ledger and submission packaging

**Files:**
- Create: `README.md`
- Create: `evidence/LEDGER.md`
- Create: `SUBMISSION.md`

**Interfaces:**
- Consumes: all prior tasks' evidence files
- Produces: a public repo + submission that claims only what the evidence proves

- [ ] **Step 1: Write the failing test**

```js
// tests/submission.test.cjs
test('every claim in SUBMISSION.md has a ledger entry with a tx hash or test run', () => {
  for (const claim of parseClaims('SUBMISSION.md')) {
    assert(ledger.hasEvidence(claim));
  }
});
test('README per-leg table has no leg marked LANDED without a tx hash', () => {
  for (const leg of parseLegTable('README.md')) {
    if (leg.status === 'LANDED') assert(leg.txHash);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/submission.test.cjs`
Expected: FAIL — `SUBMISSION.md` does not exist

- [ ] **Step 3: Write `README.md`, `evidence/LEDGER.md`, `SUBMISSION.md`**

README carries the per-leg LANDED/UNFUNDED/BLOCKED table (verifier, ERC-8004 identity, Altana session, Uniswap settlement, Textile payout, attribution tag, replacement control). SUBMISSION.md claims only what the ledger proves; a labelled partial port is filed only if the Task 9 control passed, and only before 08:00 WAT Mon 7 Dec. No end-to-end claim without a tagged EOA tx to the named, consented, independent recipient.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/submission.test.cjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add README.md evidence/LEDGER.md SUBMISSION.md tests/submission.test.cjs
git commit -m "docs: evidence ledger and submission package"
```

## Self-review

1. **Spec coverage:** Scoped README (proof, quote, settlement, replacement) → Tasks 2, 3, 6, 9. Loops rules (mainnet only, ERC-8004, public repo, tag, code from 20 Nov) → Tasks 4, 8, 10. Council verdict gates (08:00 WAT hard stop, no end-to-end claim without tagged EOA tx, Textile ~12h signature) → Global Constraints + Tasks 7, 10. Altana-as-scoped-authority (the council's open question) → Tasks 5, 6. Textile payout leg → Task 7. Gap: the plan does not cover the Loops Agent Vault track (checkouts) — deliberate; the scoped concept has no checkout leg, and adding it would be scope creep.
2. **Step scan:** Every step is one action with a checkable result (write test / run / implement named function / run / commit). The Task 3a probe and Task 1 step 5 are the only non-code steps, and both produce a written record.
3. **Type consistency:** `close(quote, accept, proof)` in Task 3 is consumed by Tasks 6, 7, 9 with the same signature. `grantSession`/`revokeSession` in Task 5 are used identically in Tasks 5 and 9. `getFirmQuote`/`executePayout` in Task 7 are used only there. `tagCalldata`/`decodeTag` in Task 8 are used by Tasks 7 and 9. No renamed functions across tasks.
4. **Review Focus:** Each of the five failure modes is pinned to an owning task's test: tag loss → Task 8; per-quote binding → Task 6; taker expiry → Task 7; pool depth → Task 3 (3a + revert test); replacement denial as misconfiguration → Task 9 (negative control).
5. **Proportion:** The plan is longer than the scoped README's core flow because it decomposes four substrate replacements plus the binding invariant and the evidence gate; no code bodies are transcribed — only signatures, exact spec values, and test assertions.
