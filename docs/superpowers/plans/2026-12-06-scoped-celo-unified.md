# Scoped Unified on Celo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port etvjay/scoped (invoice-financing, Sepolia) to Celo mainnet as one unified stack — ERC-8004 identity, Altana scoped session key, Textile FX settlement and local-currency payout, keeping the Groth16 80% proof, lender-signed quote, and agent-replacement denial intact — for a Loops House "Agents Open for Business" entry. No UI: CLI/scripts + contracts/verifier + tests only.

**Architecture:** Keep the scoped core unchanged (proof binds advance to quote; settlement pays the exact signed advance and returns excess to the lender in the same tx; only the current delegate's acceptance is honoured). Replace each Sepolia substrate with its Celo equivalent in its own phase, so each replacement is independently testable: proof (Phase 1), identity (Phase 2), scoped authority + per-quote binding (Phase 3), Textile settlement (Phase 4), recorded run + evidence (Phase 5). The conversion is executed by the Altana session key through Textile's LimitOrderReactor into the settlement contract; `close()` verifies proof + binding + delegate, then pays the exact cNGN advance and returns excess USDT. No phase may claim the end-to-end loop until Phase 5's negative control passes.

**Tech Stack:** Node 24, Foundry 1.10.1 (forge/cast/anvil, `~/.foundry/bin` — not on PATH by default), circom 2.2.3, snarkjs 0.7.6, viem 2.58.10, @altananetwork/sdk 1.2.0, @selfxyz/agent-sdk 0.3.1, @uniswap/v3-sdk 3.31.11 (control/fallback leg only), @celo/attribution-tags (tag derivation), Solidity (InvoiceCloseCelo.sol), Celo mainnet chain 42220, Forno RPC https://forno.celo.org, Anvil fork on 127.0.0.1:8545.

**Spec:** Scoped source at `resources/scoped/repo` (commit `ad8351a43a37f59e9817c257e79bc207b5394668`, inventory `resources/scoped/INVENTORY.md`); Loops rules at `resources/loops/page.md`; Reed Council revival verdict at `~/workspace/agent-reed-council/LOOPS_SCOPED_CELO.md` (thought `ec197634e8d9`, verdict DROP as a build — this plan is the build Jason ordered anyway, gated by the verdict's hard stops); environment evidence at `ENVIRONMENT.md` and `resources/INVENTORY.md`; Task 1 verification at `verification/task1-verification.md` (RPC, simulation, Anvil, proof); execution-risk review at `docs/superpowers/reviews/2026-12-06-scoped-scripts-execution-risk.md`.

## Decision record — settlement leg: Textile FX (recorded 2026-12-06 23:30 WAT)

Textile FX is the settlement/payout leg. Evidence: it is the ONLY live route for USDT→cNGN — RFQ preview 100 USDT → 146,246.46 cNGN at 1,462.46 cNGN/USDT, HTTP 200, levels endpoint ~25,027 USDT depth, verified 22:39 WAT 6 Dec 2026 (vs 1,449.96 on 4 Dec, +0.86%); it is the Loops Track 1 requirement ("at least one tagged Textile FX conversion on Celo mainnet in a listed corridor") — without it Track 1 ($1,000 1st) is impossible; and it is what makes the loop a loop (proof → lender quote → Altana-scoped close → Textile conversion → exact cNGN advance to the independent recipient, excess USDT back to the lender in the same flow). CELO→USDC via Uniswap v3 is verified working (pool liquidity ~105.7B, quote 0.1 CELO → 4,829 raw USDC on the Anvil fork, 1 WCELO → 0.048212 USDC live) but scores zero on Track 1 and pays no local currency — keep it ONLY as the verified control/fallback leg and for fee/gas paths, never as the settlement leg. The Uniswap USDT legs are dead: no USDT/cNGN pool exists, USDT/USDC pools have zero liquidity, every quote reverts — do NOT implement the old plan's Uniswap settlement leg as written; Phase 4 amends it. Textile's cost: a firm quote needs a taker wallet + proof-of-control signature (~12h validity) at execution time — a Jason-only step at run time, not a build blocker.

## Global Constraints

- Chain is Celo mainnet, chain ID 42220, only. No testnet-only artifact counts toward Loops. All execution runs on the Anvil fork (127.0.0.1:8545) or Celo Sepolia first; mainnet only with Jason's explicit approval for that exact action.
- Proof bound is exact: `5 * advance <= 4 * face` (advance at most 80% of attested face value); `advance` and `face` each 64 bits; issuer attestation is EdDSA-Poseidon over `Poseidon(invoiceId, business, asset, face)`; the proof does NOT prove the invoice is valid or collectible. The verifier is built from a fixture-only zkey (single-operator setup), not a trusted setup — record that wherever it is deployed.
- Settlement pays exactly the signed advance in cNGN to the recipient and returns swap excess USDT to the governed lender in the same flow; if converted cNGN is below the advance the close reverts.
- Every counted tx is signed by the entrant's own EOA and carries the ERC-8021 attribution tag in top-level calldata; no relayer, paymaster, or bundler on the money path.
- Payout recipient is a named, consented, independent recipient outside the team and not funded by the entrant or their main funder; never a family member.
- **RECIPIENT-DEV (team-generated test recipient — Jason override 2026-12-06 23:46 WAT):** wallet `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` was generated by the team for fork/Sepolia flow testing ONLY (end-to-end run: proof → quote → Altana-scoped close → Textile conversion → exact cNGN payout → excess return). A payout to it does NOT satisfy the Loops independent-user rule and risks Track 1 disqualification / a zero for self-dealing if it is used as the counted payout. Never present a test-run payout to it as an independent-recipient payout in any README, submission text, or evidence pack — the evidence pack must label it test/dev. The real independent recipient remains TBD and is still the only address that can honestly count for Track 1. Track 1 stays in the build as the settlement leg (Textile FX USDT→cNGN); no change there.
- Textile firm quotes carry a ~12h taker signature; a quote that lapses before close is void and must be re-quoted, never reused.
- A close requires BOTH the lender-signed EIP-712 quote AND an agent-signed `Accept` bound to the current delegate; the lender signature alone authorises nothing.
- Loops closes Mon 7 Dec 10:00 WAT; no labelled partial port is filed after 08:00 WAT Mon 7 Dec; no end-to-end claim is made without a tagged EOA tx to a named, consented, independent recipient.
- No real funds are spent, no mainnet tx is sent, and no Loops submission is filed without Jason's explicit approval for that exact action.
- No UI of any kind: no web app, no frontend, no replay UI. CLI/scripts + contracts/verifier + tests only.
- "Obra" is github.com/obra/superpowers, pinned in scoped's AGENTS.md; the local superpowers skills ARE that suite. (Correction of the plan's earlier line claiming no obra skill exists.)
- The council research gap fix (PARALLEL_API_KEY loader in `~/workspace/agent-reed-council/scripts/start_reed_mcp.py`) is done and must not be reverted.
- Celo USDC is `0xcebA9300f2b948710d2653dD7B07f33A8B32118C`. The commonly quoted `...6A8cEE16` has empty code on mainnet — never use it.
- Celo Sepolia Forno is flaky under cast defaults: use long timeouts or curl in build scripts.

## Review Focus

- ERC-8021 tag lost through an Altana relayer/bundler path: a counted tx whose tag sits in inner calldata scores zero; expect the tag to decode from top-level tx input on Celoscan for every counted tx.
- Per-quote binding silently absent: a close for a different quote hash, or an expired quote, being accepted; expect every such close to revert.
- Textile taker signature expiring mid-flow (~12h): a close attempted on a lapsed quote; expect the close to refuse and the operator to re-quote.
- Textile conversion short of the exact advance: converted cNGN below the signed advance; expect the whole close to revert and the lender to keep its USDT.
- Agent-replacement denial being a misconfigured allowlist rather than the invariant: an old agent denied for the wrong reason; expect the should-have-succeeded negative control (pre-replacement agent attempting a spend outside the quote hash) to revert for the quote-binding reason, and a correctly-bound replacement close to succeed.

---

## Phase 0 — Scaffold & Task 1 close-out

**Exit criteria:** (1) repo is git, clean, no remote; (2) `bash scripts/verify-environment.sh` passes (40 checks); (3) Anvil fork running on 127.0.0.1:8545, chainId 42220, code present at ERC-8004 Identity Registry; (4) ERC-8021 tag code derived and recorded (provisional until the entry repo is created); (5) phased plan committed. **Status: in progress (this job).**

**Jason-only:** entry repo name/creation (determines the final tag code); nothing else in this phase.

### Task 0.1: Repo hygiene and Anvil restart

**Files:**
- Modify: `.gitignore` (add `.superpowers/`, `anvil/*.log`)
- Modify: `anvil/README.md` (restart status)

**Interfaces:**
- Consumes: git HEAD `288bab9`; Anvil previously PID 9553 (dead)
- Produces: clean tree, Anvil PID + fork block recorded

- [ ] **Step 1: Inspect the dirty tree**

Run: `git status --short && git diff --stat`
Expected: only `anvil/anvil.log` modified (1-line runtime noise)

- [ ] **Step 2: Untrack the runtime log and ignore SDD scratch**

Run: `git rm --cached anvil/anvil.log` and append `.superpowers/` and `anvil/*.log` to `.gitignore`
Expected: `git status --short` shows `M .gitignore` and `D anvil/anvil.log` only

- [ ] **Step 3: Restart Anvil the same way and verify it**

Run: `anvil --fork-url https://forno.celo.org --chain-id 42220 --host 127.0.0.1 --port 8545` (background, log to `anvil/anvil.log`); then `cast chain-id` → `42220`, `eth_blockNumber` returns a block, `eth_getCode` on `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` returns non-empty code
Expected: chainId `0xa4ec`, block present, code present; record PID + fork block in `anvil/README.md`

- [ ] **Step 4: Commit**

```bash
git add .gitignore && git commit -m "chore: gitignore runtime logs and SDD scratch; untrack anvil.log"
git add anvil/README.md && git commit -m "docs: anvil restarted PID <pid>, fork block <block>"
```

### Task 0.2: Derive the ERC-8021 tag code (provisional)

**Files:**
- Create: `src/attribution/TAG.md`

**Interfaces:**
- Consumes: `resources/loops/attribution-tags/BUILDERS.md` — `codeFromRepo("owner/repo")` = `"celo_" + sha256(slug).slice(0,12)`, slug trimmed + lowercased
- Produces: provisional tag code + the derivation command, recorded in `src/attribution/TAG.md`

- [ ] **Step 1: Verify the derivation against the known example**

Run: `printf "%s" "gigahierz/trading-bot-updown" | shasum -a 256 | cut -c1-12`
Expected: `7b3c251337be` (matches BUILDERS.md)

- [ ] **Step 2: Derive the candidate code**

Run: `printf "%s" "etvjay/scoped-celo" | shasum -a 256 | cut -c1-12`
Expected: `6da5a2dee2e2` → provisional tag `celo_6da5a2dee2e2`. Record in `src/attribution/TAG.md` as PROVISIONAL: final code is re-derived from the actual entry repo name once Jason creates it; a code from the wrong repo name credits nobody.

- [ ] **Step 3: Commit**

```bash
git add src/attribution/TAG.md && git commit -m "docs: provisional ERC-8021 tag celo_6da5a2dee2e2 for etvjay/scoped-celo"
```

### Task 0.3: Phase the plan and scaffold the layout

**Files:**
- Modify: `docs/superpowers/plans/2026-12-06-scoped-celo-unified.md` (this file — rewrite into phases 0–5)
- Create: `src/contracts/`, `test/`, `src/proof/`, `src/identity/`, `src/authority/`, `src/payout/`, `src/attribution/`, `scripts/`, `tests/`, `evidence/`, `verification/` (dirs with a `README.md` placeholder where a phase is not yet built)
- Create: `foundry.toml` (src `src/contracts`, test `test/`, out `out/`, solc version pinned)
- Modify: `package.json` (set `"test": "node --test tests/"`)

**Interfaces:**
- Consumes: the 10-task plan, the Textile decision record, Task 1 verification evidence
- Produces: phased plan + scaffold; every later phase consumes the layout

- [ ] **Step 1: Rewrite the plan into Phases 0–5**

Each phase carries its own exit criteria and Jason-only list. Task 3 is amended per the Decision record (Textile settlement, Uniswap control leg only). Task 4 is amended fork-first (Ruling 3). The obra line is corrected (Ruling 4). Self-review per the writing-plans skill (spec coverage, step scan, type consistency, Review Focus, proportion).

- [ ] **Step 2: Verify the scaffold**

Run: `bash scripts/verify-environment.sh` and `node --test tests/environment.test.cjs`
Expected: ALL CHECKS PASSED; 2/2 tests pass

- [ ] **Step 3: Commit (one commit per step)**

```bash
git add docs/superpowers/plans/2026-12-06-scoped-celo-unified.md && git commit -m "docs: phase the scoped-celo plan, Textile as settlement leg"
git add foundry.toml package.json contracts src scripts tests evidence && git commit -m "scaffold: contracts/scripts/tests layout, no UI"
```

---

## Phase 1 — Proof on Celo

**Exit criteria:** (1) `src/proof/invoice.circom` byte-identical to the scoped source circuit; (2) `Groth16Verifier.sol` generated by the cleared build script; (3) `tests/proof.test.cjs` passes: 80/100 verifies, 81/100 and tampered proof do not; (4) verifier deployed to the Anvil fork with its address + deployment tx recorded; (5) fixture-zkey limitation recorded in the verifier's README. **Status: not started.**

**Jason-only:** nothing in this phase.

### Task 1.1: Proof port — compile the circuit and regenerate the verifier on Celo tooling

**Files:**
- Create: `src/proof/invoice.circom` (copied unchanged from `resources/scoped/repo/invoice-financing/invoice.circom`)
- Create: `src/proof/build-proof.sh` (cleared: RUN-WITH-CAUTION, scratch dir only — see the execution-risk review)
- Create: `src/proof/Groth16Verifier.sol` (generated)
- Create: `src/proof/README.md` (records the fixture-only zkey limitation)
- Test: `tests/proof.test.cjs`

**Interfaces:**
- Consumes: circom 2.2.3, snarkjs 0.7.6, Powers of Tau 14 (same ceremony size as the Sepolia build)
- Produces: `prove(input) -> {proof, publicSignals}`, `verify(proof, publicSignals) -> boolean`; verifier contract with the same 7 public signals `[issuerX, issuerY, business, asset, advance, quoteHi, quoteLo]`

- [ ] **Step 1: Write the failing test**

```js
// tests/proof.test.cjs
// NOTE (review F1, 2026-12-06): real Groth16 cannot produce a proof for a
// constraint-violating assignment — witness generation rejects first. So the
// 81% case asserts rejection at prove() time, and a tamper case exercises
// verify() returning false. Do NOT write a test that expects prove() to
// return a proof for 81%; that would require fabricating a proof.
test('proof verifies when advance is 80% of face', async () => {
  const { proof, publicSignals } = await prove(fixture({ face: 100n, advance: 80n }));
  assert(await verify(proof, publicSignals) === true);
});
test('proof fails when advance is 81% of face', async () => {
  await assert.rejects(() => prove(fixture({ face: 100n, advance: 81n })));
});
test('verify returns false for tampered public signals', async () => {
  const { proof, publicSignals } = await prove(fixture({ face: 100n, advance: 80n }));
  publicSignals[4] = (BigInt(publicSignals[4]) + 1n).toString();
  assert(await verify(proof, publicSignals) === false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/proof.test.cjs`
Expected: FAIL with "prove is not defined" (or verifier contract missing)

- [ ] **Step 3: Implement `prove`/`verify` in `src/proof/`**

Compile `invoice.circom` unchanged with circom 2.2.3, run the Powers-of-Tau ceremony (size 14), generate `invoice.zkey` and the Solidity verifier with snarkjs 0.7.6. The generated verifier retains its GPL notice. Do not change the circuit: `5 * advance <= 4 * face`, EdDSA-Poseidon issuer attestation, `tag = Poseidon(issuerX, issuerY, invoiceId)`, `dealBinding = Poseidon(tag, quoteHi, quoteLo)`.

- [ ] **Step 4: Deploy the verifier to the Anvil fork and record it**

Run: `forge create` (or a `cast send` from an Anvil test account) against 127.0.0.1:8545; record the address + tx hash in `src/proof/DEPLOYMENT.md`
Expected: deployment succeeds; `eth_getCode` on the address returns the verifier bytecode

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test tests/proof.test.cjs`
Expected: PASS (80% verifies, 81% does not)

- [ ] **Step 6: Commit**

```bash
git add src/proof tests/proof.test.cjs && git commit -m "feat: port Groth16 80% proof to Celo tooling"
git add src/proof/DEPLOYMENT.md && git commit -m "docs: verifier deployed to Anvil fork"
```

---

## Phase 2 — Identity (ERC-8004 + Self Agent ID)

**Exit criteria:** (1) `agent.json` registration file published and matching the on-chain entry on the Anvil fork; (2) registration flow scripted end-to-end against the fork; (3) same flow green on Celo Sepolia; (4) Self Agent ID session started and the QR handoff recorded — the passport proof itself is Jason-only and is NOT required for this phase to close. **Status: criterion (3) MET 2026-12-07 (see amendment below); criteria (1)–(2) STALE — fork dead; criterion (4) open.**

> Amendment 2026-12-07 ~06:25 WAT (Sepolia tasks S4–S6): criterion (3) re-confirmed on Sepolia — identity suite 2/2 PASS (`ownerOf(1252)` / `getAgentWallet(1252)` = agent wallet, `tokenURI(1252)` == disk `agent.json`, 973 chars; `registerAgent()` sent no tx). Orphan agentId 1253 (unintended S4 mint, register `0x7e11bc06…` block 43335733) left alone per Ruling 20 — same owner, same tokenURI document except the registration entry names 1253, nothing points at it; 1252 is the run's agentId, never 1253. Criterion (4) still open: Self session started, passport scan DO-NOT-SCAN-YET until linked-mode re-init. Evidence: `verification/sepolia-run.md` §1–§2, `verification/sepolia-checks.md`.

> Amendment 2026-12-07 ~05:05 WAT (Task 2.1 Sepolia leg, commits `2ba121c` + `926686c`): criterion (3) is **MET** — agent registered on Celo Sepolia as agentId `1252` (registry `0x8004A818BFB912233c491871b3d84c89A494BD9e`, `name()` `"AgentIdentity"` verified on-chain before any tx; the other candidate `0x043DaCac…` is the SelfAgentRegistry), register tx `0xef06faff0c3b9d4669ac58d6889685159ad6ab08263ac9314859a49aebeb0db4` (block 43332109), setAgentURI tx `0xa7cfc30f6eb16f02c5a8d6f84035e22b58772bb703568b4cbc50a117b642885b` (block 43332111), total 0.04882 CELO, balance 1 → 0.95118 CELO, readback `tokenURI`/`ownerOf`/`getAgentWallet` verified with `cast`. Criteria (1)–(2) were met on the fork but are STALE as of the same run: Anvil PID 1817 died ~05:05 WAT and was not restarted, so the fork entry (agentId 10310) is dead per Ruling 15 and the fork tests fail until a fresh fork re-registers. Evidence: `verification/sepolia-registration.md`.

**Jason-only:** Self Agent ID passport scan in the Self app; any mainnet registration tx + funds.

### Task 2.1: ERC-8004 registration, fork-first

**Files:**
- Create: `src/identity/register.cjs`
- Create: `src/identity/agent.json`
- Create: `src/identity/REGISTRATION.md`
- Test: `tests/identity.test.cjs`

**Interfaces:**
- Consumes: ERC-8004 Identity Registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` (mainnet; Sepolia `0x8004A818BFB912233c491871b3d84c89A494BD9e`), `@selfxyz/agent-sdk` 0.3.1
- Produces: `registerAgent(rpcUrl) -> {agentId, txHash, agentURI}`; Self Agent ID registration session (human scans QR in the Self app — Jason-only step, never automated)

- [ ] **Step 1: Write the failing test**

```js
// tests/identity.test.cjs
test('agent.json matches the on-chain ERC-8004 entry', async () => {
  const { agentId } = await registerAgent('http://127.0.0.1:8545');
  const onchain = await readIdentityRegistry(agentId);
  assert(onchain.agentURI === publishedAgentJsonUrl);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/identity.test.cjs`
Expected: FAIL — `registerAgent` not defined

- [ ] **Step 3: Implement `registerAgent()` in `src/identity/register.cjs`**

Publish `agent.json` (registration file, `type` `https://eips.ethereum.org/EIPS/eip-8004#registration-v1`) to a public URL, then register on the fork's Identity Registry (Anvil fork of mainnet). Record the agent ID and tx hash in `src/identity/REGISTRATION.md`. Then repeat against Celo Sepolia. Mainnet registration only with Jason's explicit approval for that exact tx. Self Agent ID is passive attestation only: start the registration session and hand the QR to Jason; the task is complete when the session is started and the handoff is recorded, not when the passport proof completes.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/identity.test.cjs`
Expected: PASS on the Anvil fork (read-only check against the registry after registration)

- [ ] **Step 5: Commit**

```bash
git add src/identity tests/identity.test.cjs && git commit -m "feat: register agent on ERC-8004 with Self Agent ID"
```

---

## Phase 3 — Scoped authority + per-quote binding

**Exit criteria:** (1) Altana wallet created, session granted with cap + allowlist (close + Textile LimitOrderReactor + USDT transfer only) + expiry, on the Anvil fork; (2) out-of-allowlist call reverts; revocation works in one tx; (3) `close()` reverts for a wrong quote hash, an expired quote, and an Accept from the rotated-out agent; (4) the should-have-succeeded negative control reverts for the quote-binding reason (not a misconfigured allowlist); (5) `src/contracts/BINDING.md` records why an allowlist alone cannot express per-quote binding. **Status: Sepolia outcomes recorded 2026-12-07 (see amendment below); fork criteria as written are STALE — fork dead.**

> Amendment 2026-12-07 ~06:25 WAT (Sepolia tasks S2–S4, S6): (1) **NOT MET anywhere** — no session granted: mainnet relay refused `insufficient_funds` (needs ~22.76 CELO, has 0); Sepolia testnet relay refused deterministically `Invalid auth item nonce, expected 6, got 0` (S3; expected 10 on the S4 re-run), NOT a funding refusal — the quote says the wallet can pay (0.4551 CELO + 1.042302 Sepolia USDC). Session DESIGNED-ONLY everywhere; design as specified (cap = exact advance 1,463,462,509 raw TNGN, allowlist close + Sepolia USDT/TNGN transfer, 24h expiry) recorded in `src/authority/SESSION.md`. (2) **No Sepolia evidence** — fork-tested only; not re-proven on Sepolia. (3) **PARTIALLY MET on Sepolia** — wrong quote hash: MET (denials (a) and (b) revert `WrongQuoteHash` on Sepolia, S2 7/7 + S4 re-run 7/7); Accept from rotated-out agent: MET (denial (c) reverts `AcceptNotCurrentDelegate`); expired quote: **no Sepolia evidence** (not tested on Sepolia). (4) **PARTIAL on Sepolia** — the correct close passes the binding layer and reverts `PayoutFailed` ONLY at the empty payout (S2 probe; S4 re-run probe), i.e. the binding reason is proven by the denials, but a should-have-succeeded close that lands is the S5 recorded run, not a negative control. (5) **MET as a document** — `src/contracts/BINDING.md` exists; no Sepolia change. Evidence: `verification/sepolia-run.md` §2/§4, `verification/sepolia-binding.md`, `verification/sepolia-altana.md`.

**Jason-only:** the admin key for the real (non-fork) Altana wallet, when that step comes; nothing on the fork.

### Task 3.1: Scoped authority — Altana wallet and session key

**Files:**
- Create: `src/authority/altana.cjs`
- Create: `src/authority/SESSION.md`
- Test: `tests/authority.test.cjs`

**Interfaces:**
- Consumes: `@altananetwork/sdk` 1.2.0, Phase 4 settlement contract address, Textile LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`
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

Create the Altana Smart Agentic Wallet (owner holds the admin key; Altana never holds keys or funds). Grant the agent a session key with: a spend cap per token per period, an allowlist of exactly the contracts and methods the close needs (settlement contract `close`, Textile LimitOrderReactor swap, USDT approval/transfer), and an expiry. Record the wallet address, session KeyStore registration, cap, allowlist, and expiry in `src/authority/SESSION.md`. Do not grant a call the close does not need. Fork first (Anvil test accounts only); Sepolia second.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/authority.test.cjs`
Expected: PASS (out-of-allowlist call reverts; revocation works in one tx)

- [ ] **Step 5: Commit**

```bash
git add src/authority tests/authority.test.cjs && git commit -m "feat: Altana scoped session key for the close"
```

### Task 3.2: Per-quote binding — the invariant Altana cannot express

**Files:**
- Modify: `src/contracts/InvoiceCloseCelo.sol` (Phase 4)
- Create: `src/contracts/BINDING.md`
- Test: `test/PerQuoteBinding.t.sol`

**Interfaces:**
- Consumes: Phase 4 `close()`, Task 3.1 session key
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

Enforce in `close()`: `dealBinding == Poseidon(tag, quoteHi, quoteLo)` from the proof's public signals; quote not expired; quote nonce unused; `Accept` recovers to the current delegate (ERC-8004 agent wallet for the exporter). Record in `src/contracts/BINDING.md` why an Altana allowlist alone cannot express this (it can say "any `close()` on executor X", not "`close()` for quote Q").

- [ ] **Step 4: Run test to verify it passes**

Run: `forge test --match-contract PerQuoteBindingTest`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/contracts test/PerQuoteBinding.t.sol && git commit -m "feat: enforce per-quote binding in close()"
```

---

## Phase 4 — Settlement via Textile FX + attribution

> Amendment 2026-12-07 04:36 WAT (Jason's yes): funded-run size is **1 USDT** — advance = the firm-quote cNGN for 1 USDT (≈1,463.46 cNGN at the live 04:35 WAT preview, rate 1,463.462509 cNGN/USDT, fee 0.000199 USDT), face = advance / 0.8 (≈1,829.33 cNGN). The 100 USDT figures elsewhere in this plan and in `src/payout/PAYOUT.md` are historical preview/test economics, not the run size. Taker needs 1 USDT + CELO for gas; the Altana session cap is set from the advance at run time.

**Exit criteria:** (1) `InvoiceCloseCelo.sol` pays the exact cNGN advance and returns excess USDT in the same flow, reverting when converted cNGN < advance; (2) Textile RFQ preview → firm-quote flow scripted (firm quote needs the taker wallet at run time — Jason-only); (3) a full settlement executes on the Anvil fork with Anvil test accounts: Textile swap via the session key, then `close()`; (4) every counted tx carries the ERC-8021 tag in top-level calldata and decodes back; (5) the CELO→USDC Uniswap control leg passes as a test and is recorded as control-only. **Status: Sepolia outcomes recorded 2026-12-07 (see amendment below); fork criteria as written are STALE — fork dead.**

> Amendment 2026-12-07 ~06:25 WAT (Sepolia tasks S1/S1b, S4–S6): (1) **PARTIALLY MET on Sepolia** — the settlement pays the exact advance in the same flow (S5 close `0x9b7511b4…`, exactly 1,463,462,509 raw TNGN to RECIPIENT-DEV), but in stand-in TNGN, NOT real cNGN, and the excess-USDT leg returned 0 because the settlement held 0 USDT (no USDT was funded — the honest Sepolia shape). The revert-when-converted-cNGN < advance branch was NOT exercised on Sepolia. (2) **NOT MET** — RFQ preview → firm-quote flow is scripted and previews are live (latest 1 USDT → 1,463.462509 cNGN, fee 0.000199 USDT), but the firm quote is BLOCKED (unfunded taker + ~12h proof-of-control at run time, Jason-only) and Textile has NO Celo Sepolia corridor, so firm quote + swap are NOT RUNNABLE on Sepolia (mainnet-only). (3) **NOT MET as written on Sepolia** — a full settlement DID execute on Sepolia (`close()` settled, S5), but with NO Textile swap and NO session key (lender-EOA fallback); the fork form of this criterion is STALE (fork dead). (4) **No Sepolia evidence** — the tag is PROVISIONAL (provisional `celo_6da5a2dee2e2`, fork probe only); the Sepolia run txs were not recorded as tagged, and no counted tx exists until the Loops-assigned code is in the suffix. (5) **No Sepolia change** — fork/live control leg as recorded; control-only. Evidence: `verification/sepolia-run.md` §3–§4, `verification/sepolia-run-trace.md`, `src/payout/PAYOUT.md`.

**Jason-only:** taker wallet + proof-of-control signature for a firm Textile quote at run time; any mainnet tx + funds; the final tag code (depends on the entry repo name).

### Task 4.1: Settlement contract — InvoiceClose on Celo, Textile-converted

**Files:**
- Create: `src/contracts/InvoiceCloseCelo.sol` (port of `resources/scoped/repo/invoice-financing/InvoiceClose.sol` — settlement logic only; the Uniswap swap step is NOT ported)
- Create: `src/contracts/Deployment.s.sol`
- Create: `src/contracts/POOL_PROBE.md` (records the Task 1 probe outcome: no USDT/cNGN pool; USDT/USDC zero liquidity; CELO→USDC control works)
- Test: `test/InvoiceCloseCelo.t.sol`

**Interfaces:**
- Consumes: Phase 1 verifier (`Groth16Verifier.verifyProof`), Textile LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`, USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`, cNGN `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f`
- Produces: `close(quote, accept, proof)` — pays exactly `advance` in cNGN to the recipient, returns excess USDT to the lender in the same flow, reverts otherwise

- [ ] **Step 1: Write the failing test**

```solidity
// test/InvoiceCloseCelo.t.sol
function testClosePaysExactAdvanceAndReturnsExcess() public {
  // contract holds converted cNGN + lender USDT; recipient receives exactly advance in cNGN,
  // lender receives the USDT excess in the same flow
}
function testCloseRevertsWhenConvertedCngnBelowAdvance() public {
  // converted cNGN below advance reverts the whole close
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `forge test --match-contract InvoiceCloseCeloTest`
Expected: FAIL — contract does not exist

- [ ] **Step 3: Implement `InvoiceCloseCelo.sol`**

Port `InvoiceClose.sol`: EIP-712 `Quote` and `Accept` typed data with domain `InvoiceClose` v1 and chain ID 42220 (not 11155111); Groth16 check against the Phase 1 verifier; NO Uniswap call — the conversion is done by the Altana session key through Textile before `close()` is called, and `close()` settles from the contract's converted cNGN balance; exact cNGN advance payout plus excess USDT refund in the same flow; tag and nonce consumed before external calls.

- [ ] **Step 4: Run test to verify it passes**

Run: `forge test --match-contract InvoiceCloseCeloTest`
Expected: PASS on the Anvil fork (`--fork-url https://forno.celo.org`, chain 42220)

- [ ] **Step 5: Commit**

```bash
git add src/contracts test/InvoiceCloseCelo.t.sol && git commit -m "feat: InvoiceClose settlement on Celo, Textile-converted"
```

### Task 4.2: Textile FX payout — firm quote to cNGN for the independent recipient

**Files:**
- Create: `src/payout/textile.cjs`
- Create: `src/payout/PAYOUT.md`
- Test: `tests/payout.test.cjs`

**Interfaces:**
- Consumes: Textile RFQ API v2 (`fx-docs.textilecredit.com`), USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`, cNGN `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f`, LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`, Phase 3 session key
- Produces: `getFirmQuote(amountUsdt, {taker, takerProof, apiKey, fetchImpl}) -> {status: 'quoted', ..., takerSignature, expiresAt}` (flat object — no nested `quote`), `executeSwap(quote, {executor}) -> txHash` (session key executes the LimitOrderReactor swap with the tag appended), `executePayout({rpcUrl, settlement, lenderPrivateKey, terms, lenderSignature, agentSignature, proof})` via Task 4.1 `close()` (single options object — the plan's 2-arg `(quote, recipient)` form is unimplementable as written because `close()` needs the lender/agent signatures + proof; recipient is `config.payout`, set only in the settlement constructor, so paying a different recipient needs a redeploy). Amended 2026-12-07 00:54 WAT per Task 4.2 review I-2. The plan's Step 1 literal first test (live `getFirmQuote`) was replaced by a live RFQ preview + lapsed-quote refusal test — justified by the plan's own Jason-only caveat (firm quote needs the funded taker at run time); recorded here per review M-5.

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

- [ ] **Step 3: Implement `getFirmQuote`/`executeSwap`/`executePayout` in `src/payout/textile.cjs`**

Request an RFQ v2 quote with the session wallet (no API key needed for quotes; a firm quote needs the Celo wallet holding USDT plus the ~12h taker signature — Jason-only at run time). The session key executes the swap through the LimitOrderReactor; append the ERC-8021 tag to `transactions.swap.data` before sending; if a Textile API key is used, leave `includeAttribution` off so the tag is the only one. Record the quote, rate, fee, expiry, and tx hash in `src/payout/PAYOUT.md`. The recipient is the named, consented, independent recipient only. On the Anvil fork, use Anvil test accounts only.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/payout.test.cjs`
Expected: PASS (read-only quote test runs without funds; the execution test runs on the fork with test accounts)

- [ ] **Step 5: Commit**

```bash
git add src/payout tests/payout.test.cjs && git commit -m "feat: Textile FX USDT->cNGN payout"
```

### Task 4.3: ERC-8021 attribution — tag every counted tx, decode-verify before filing

**Files:**
- Create: `src/attribution/tag.cjs`
- Test: `tests/attribution.test.cjs`

**Interfaces:**
- Consumes: `celo-org/attribution-tags` (cloned at `resources/loops/attribution-tags`), every tx-sending call site (Tasks 4.1, 4.2, Phase 3); provisional tag `celo_6da5a2dee2e2` from Task 0.2 (re-derive from the final entry repo name when known)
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

Append the ERC-8021 tag as a calldata suffix in the code that builds and sends transactions (never in the smart contract). Verify by decoding the tag back from the tx input on the fork before any submission.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/attribution.test.cjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/attribution tests/attribution.test.cjs && git commit -m "feat: ERC-8021 attribution tagging with decode check"
```

### Task 4.4: Uniswap control leg — CELO→USDC (control only, never settlement)

**Files:**
- Create: `tests/control-uniswap.test.cjs`
- Create: `src/payout/CONTROL.md`

**Interfaces:**
- Consumes: Uniswap v3 Celo QuoterV2 `0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8`, SwapRouter02 `0x5615CDAb10dc425a742d643d949a7F474C01abc4`, Celo USDC `0xcebA9300f2b948710d2653dD7B07f33A8B32118C`
- Produces: a passing control quote (1 WCELO → ~0.048 USDC live; 0.1 CELO → 4,829 raw USDC on the fork) proving the quoter + RPC path works

- [ ] **Step 1: Write the failing test**

```js
// tests/control-uniswap.test.cjs
test('CELO->USDC quotes on the fork (control leg)', async () => {
  const out = await quoteExactInputSingle({ tokenIn: WCELO, tokenOut: USDC, amountIn: 1n * 10n ** 18n });
  assert(out > 0n);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/control-uniswap.test.cjs`
Expected: FAIL — quote helper not defined

- [ ] **Step 3: Implement the quote helper and record the control result**

Record in `src/payout/CONTROL.md` that this leg is a control only: it proves the quoter path works, it is never the settlement leg, and the USDT legs are dead (no USDT/cNGN pool, USDT/USDC zero liquidity — see `src/contracts/POOL_PROBE.md`).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/control-uniswap.test.cjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add tests/control-uniswap.test.cjs src/payout/CONTROL.md && git commit -m "test: CELO->USDC Uniswap control leg only"
```

---

## Phase 5 — Recorded run & evidence pack

**Exit criteria:** (1) one end-to-end run on the Anvil fork, then Celo Sepolia if time: agent replacement + old-agent denial + exact payout, with tx hashes and internal execution results; (2) `evidence/LEDGER.md` per-leg LANDED/UNFUNDED/BLOCKED table with a tx hash or test run behind every LANDED leg; (3) `SUBMISSION.md` claims only what the ledger proves; (4) no end-to-end claim without a tagged EOA tx to the named, consented, independent recipient; (5) nothing filed after 08:00 WAT Mon 7 Dec. **Status: Sepolia outcomes recorded 2026-12-07 (see amendment below).**

> Amendment 2026-12-07 ~06:25 WAT (Sepolia tasks S2, S4–S6): (1) **PARTIALLY MET** — fork run DONE (replacement close `0x54c617eb…`, block 84700678, exactly 160,000,000 cNGN to RECIPIENT-DEV); Sepolia recorded run SETTLED (S5 close `0x9b7511b4…`, block 43336158, exactly 1,463,462,509 raw TNGN to RECIPIENT-DEV) with old-agent denial proven on Sepolia (S2 denial (c)), but it is NOT end-to-end: no Textile conversion, no session-key close, no replacement-agent close on Sepolia (the S2 rotation was a control, not a replacement close), and the payout is stand-in TNGN to a TEST/DEV address. (2) **NOT MET as written** — `evidence/LEDGER.md` was NOT updated with the Sepolia legs (fork evidence, not touched by S6); the Sepolia per-leg table lives in `verification/sepolia-run.md` §4 instead. (3) **Unchanged** — `SUBMISSION.md` claims only what the fork ledger proves; Sepolia claims are not in `SUBMISSION.md`. (4) **NOT MET** — no tagged EOA tx to a named, consented, independent recipient exists; the independent recipient is still TBD and RECIPIENT-DEV does NOT count. (5) **OPEN** — nothing filed yet; hard stop 08:00 WAT Mon 7 Dec, Loops closes 10:00 WAT. Evidence: `verification/sepolia-run.md`, `verification/sepolia-run-trace.md`, `evidence/replacement.md` (fork).

**Jason-only:** the independent recipient (named, consented); the firm Textile quote at run time; the mainnet txs + funds; the Loops filing itself.

### Task 5.1: Agent-replacement negative control on Celo

**Files:**
- Create: `tests/replacement.test.cjs`
- Create: `evidence/replacement.md`

**Interfaces:**
- Consumes: Phases 1–4 (proof, settlement, identity, Altana session, binding, payout, tagging)
- Produces: a recorded trace proving the invariant, or a falsification of it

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
Expected: FAIL — no trace exists yet

- [ ] **Step 3: Run the negative control (fork first, then Sepolia; mainnet only with Jason approval for each tx)**

Deploy the Phase 1 verifier and Phase 4 settlement from the pinned commit, grant the Phase 3 session, and have the PRE-replacement agent attempt a spend that is (a) above the per-quote bound and (b) outside the invoice hash. Record the revert reason and tx hash in `evidence/replacement.md`. If that attempt succeeds, the agent-replacement claim is falsified: stop, record FALSIFIED, and do not file. If it reverts for the right reason, rotate to the replacement agent and close with the same quote and proof.

> Amendment 2026-12-07 01:25 WAT (Task 5.1 review I-2): the "grant the Phase 3 session" step was NOT executed — the Altana live grant is pre-blocked (relay `insufficient_funds`) and the close was run by the lender EOA via the test harness, not the session key. The step as written is unmet; what the control proves is the on-chain binding in `close()` (denials + replacement close), honestly disclosed in `evidence/replacement.md`. A session-key-executed close remains unverified until a funded mainnet grant.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/replacement.test.cjs`
Expected: PASS with real tx hashes in `evidence/replacement.md`

- [ ] **Step 5: Commit**

```bash
git add tests/replacement.test.cjs evidence/replacement.md && git commit -m "test: agent-replacement negative control on Celo"
```

### Task 5.2: Evidence ledger and submission packaging

**Files:**
- Create: `README.md`
- Create: `evidence/LEDGER.md`
- Create: `SUBMISSION.md`
- Test: `tests/submission.test.cjs`

**Interfaces:**
- Consumes: all prior phases' evidence files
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

README carries the per-leg LANDED/UNFUNDED/BLOCKED table (verifier, ERC-8004 identity, Altana session, Textile payout, attribution tag, replacement control; Uniswap settlement is BLOCKED by design — see the Decision record). SUBMISSION.md claims only what the ledger proves; a labelled partial port is filed only if the Task 5.1 control passed, and only before 08:00 WAT Mon 7 Dec. No end-to-end claim without a tagged EOA tx to the named, consented, independent recipient.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/submission.test.cjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add README.md evidence/LEDGER.md SUBMISSION.md tests/submission.test.cjs && git commit -m "docs: evidence ledger and submission package"
```

## Self-review

1. **Spec coverage:** Scoped README (proof, quote, settlement, replacement) → Phases 1, 4, 5. Loops rules (mainnet only, ERC-8004, public repo, tag, code from 20 Nov) → Phases 2, 4, 5. Council verdict gates (08:00 WAT hard stop, no end-to-end claim without tagged EOA tx, Textile ~12h signature) → Global Constraints + Phases 4, 5. Altana-as-scoped-authority (the council's open question) → Phase 3. Textile payout leg → Phase 4. Gap: the plan does not cover the Loops Agent Vault track (checkouts) — deliberate; the scoped concept has no checkout leg, and adding it would be scope creep.
2. **Step scan:** Every step is one action with a checkable result (write test / run / implement named function / run / commit). The Task 0.1/0.2/0.3 steps and the Task 4.1 POOL_PROBE note are the only non-code steps, and each produces a written record. Task 4.1's pool probe is already answered by Task 1 evidence and is recorded, not re-run.
3. **Type consistency:** `close(quote, accept, proof)` in Phase 4 is consumed by Phases 3 and 5 with the same signature. `grantSession`/`revokeSession` in Phase 3 are used identically in Phases 3 and 5. `getFirmQuote`/`executeSwap`/`executePayout` in Phase 4 are used only there. `tagCalldata`/`decodeTag` in Phase 4 are used by Phases 4 and 5. `registerAgent(rpcUrl)` in Phase 2 takes the RPC URL as a parameter so the same function serves fork, Sepolia, and (with approval) mainnet. No renamed functions across phases.
4. **Review Focus:** Each of the five failure modes is pinned to an owning task's test: tag loss → Task 4.3; per-quote binding → Task 3.2; taker expiry → Task 4.2; conversion short of the advance → Task 4.1; replacement denial as misconfiguration → Task 5.1 (negative control).
5. **Proportion:** The plan is longer than the scoped README's core flow because it decomposes four substrate replacements plus the binding invariant and the evidence gate; no code bodies are transcribed — only signatures, exact spec values, and test assertions.
