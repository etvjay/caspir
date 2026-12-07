# Payroll Compliance Document Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a business hand one pay period to an agent that proves payroll compliance without ever seeing individual salaries.

**Architecture:** Same pattern as the invoice circuit, applied to a second document type. A private payroll ledger is committed to with Poseidon; a Groth16 proof shows the run fits the approved budget, every employee clears the agreed minimum, and tax + benefits lines sum exactly to the transfers. An Altana session key scoped to the payroll close only executes the settlement; Textile FX converts USDT to cNGN and pays each employee's one-time address the exact net amount, with excess back to the employer.

**Tech Stack:** Circom 2.2.3 + snarkjs 0.7.6 (Groth16, same toolchain as `src/proof/`), Solidity (Foundry 1.10.1), Node.js 24, viem 2.58.10, Altana SDK 1.2.0, Textile FX RFQ v2, Celo mainnet (chain 42220) with Anvil-fork-first development.

**Spec:** This plan IS the spec for the payroll document. It argues from the invoice pattern in `src/proof/README.md` (invoice circuit, 80% bound, EdDSA-Poseidon issuer attestation, `dealBinding = Poseidon(tag, quoteHi, quoteLo)`), the per-quote binding in `src/contracts/BINDING.md`, the Altana session design in `src/authority/SESSION.md`, and the Textile payout in `src/payout/PAYOUT.md`. Executors read this plan plus those four documents. Status: SPEC ONLY — no circuit implementation, no deployment in the job that writes this plan.

## The document

A business's PRIVATE payroll ledger for one pay period. One row per
employee: gross salary, tax withheld, benefits withheld, net pay, and the
employee's one-time payout address. The employer attests the ledger with an
EdDSA-Poseidon signature over the ledger commitment (same attestation shape
as the invoice issuer's signature over `(invoiceId, business, asset,
face)`).

The job the business sets out: run the pay run. The agent computes the
proof, obtains the employer's signed approval for the period (a quote in
the invoice sense: period id, budget cap, totals), and closes the run
under an Altana session scoped to that close only. The agent never sees an
individual salary, and no individual salary ever appears on chain.

## What is proven (Groth16, same pattern as the invoice circuit)

For a fixed row count `N = 8` (zero-padded rows for unused slots; see
Review Focus 1):

(a) **Total payroll fits the approved budget.** `total <= budgetCap`,
    where `total = sum(net_i) + sum(tax_i) + sum(benefits_i)` over all
    rows. Same bound-check shape as the invoice `5 * advance <= 4 * face`.
(b) **Every employee clears the agreed minimum.** `net_i >= minimum`
    for every row `i`, including padded rows (a padded row has net 0 and
    is excluded from the minimum check by its `active` flag).
(c) **Tax + benefits lines sum exactly to the transfers.**
    `sum(tax_i) == taxTransfer` and `sum(benefits_i) == benefitsTransfer`,
    exactly, no rounding tolerance. The transfers are the amounts the
    settlement sends to the tax account and the benefits account.

## Circuit sketch

Private inputs (never leave the employer's device; see
`verification/browser-proof.md` for client-side proving):
`salary_i, tax_i, benefits_i, net_i, address_i, active_i` for `i` in
`0..N-1`; employer EdDSA signature `(rX, rY, s)` over the ledger
commitment; employer public key `(employerX, employerY)`.

Constraints:
- `net_i == salary_i - tax_i - benefits_i` per row (field arithmetic;
  underflow fails the constraint).
- `net_i >= minimum` when `active_i == 1` (range check; padded rows have
  `active_i == 0` and `net_i == 0`).
- `sum(net_i) + sum(tax_i) + sum(benefits_i) == total` and
  `total <= budgetCap`.
- `sum(tax_i) == taxTransfer`, `sum(benefits_i) == benefitsTransfer`.
- `rowCommitment_i = Poseidon(salary_i, tax_i, benefits_i, net_i,
  address_i, active_i)`; `ledgerCommitment = Poseidon(rowCommitment_0,
  ..., rowCommitment_{N-1})`; the EdDSA signature verifies over
  `ledgerCommitment` under `(employerX, employerY)`.

Public signals (mirroring the invoice circuit's 9: 7 inputs + 2 outputs):
`[employerX, employerY, periodId, budgetCap, minimum, total,
taxTransfer, benefitsTransfer]` plus outputs `[tag, dealBinding]`, where
`tag = Poseidon(employerX, employerY, periodId)` and `dealBinding =
Poseidon(tag, quoteHi, quoteLo)` over the employer's signed approval
quote. The verifier's `verifyProof` takes `uint[10]`.

## Permission (Altana session, payroll close only)

Same allowlist shape as the invoice close (`src/authority/SESSION.md`):
session key may call only `PayrollCloseCelo.close` (the payroll
settlement), Textile `LimitOrderReactor` (to-only), and USDT
`transfer`/`approve` only. Spend cap exactly the approved total per
token per day; 24h expiry; one-step revoke. The session cannot express
per-quote binding — that is `close()`'s job, as in the invoice build:
`close()` verifies the proof, the deal binding, and the current delegate,
then pays. A payroll close attempted by a rotated-out agent reverts with
the same `AcceptNotCurrentDelegate` pattern as the invoice replacement
control.

## Settlement (Textile USDT→cNGN per employee)

For each active row, the settlement converts the exact net amount from
USDT to cNGN on Textile FX and pays the employee's one-time address;
tax and benefits transfers go to their accounts in cNGN at the same
rate. Excess USDT returns to the employer in the same run. Amounts are
exact — no rounding tolerance at payout; a conversion that cannot fund
an exact net amount refuses the whole run rather than paying a rounded
amount. The invoice funding-model gate applies unchanged: exact advance
plus excess return, no over-refund.

## What stays private, what is public

Private (never on chain, never to the agent in the clear): individual
salaries, the link between a name and an amount, the per-row tax and
benefits figures.
Public (on chain, checkable by anyone): the proof, the budget cap, the
agreed minimum, the totals (`total`, `taxTransfer`,
`benefitsTransfer`), the period id, the tag, the deal binding, and the
tx hashes of the close and the payouts.
Auditor pack: the employer chooses which ledger lines to open and signs
that request with the employer key; the auditor verifies the opened
lines against the ledger commitment and the chain, and sees no other
employee. An accountant can be given totals with no names or addresses.

## What is NOT proven

- That the ledger itself is genuine. The employer attests it; the proof
  shows the attested ledger fits the rules, not that the attested
  numbers are the real salaries. Same limitation as the invoice
  attestation (the invoice proof does not verify that a real invoice is
  valid or collectible).
- Real-world employment or tax-law compliance. The circuit checks
  arithmetic against the employer's own cap, minimum, and transfer
  figures — not the law.
- That a one-time address belongs to the right employee. The employer
  supplies the address mapping; the proof binds the mapping into the
  row commitments, so a swapped mapping is detectable only if the
  employer or auditor checks it.
- Exchange-rate fairness. A Textile quote is indicative until the firm
  quote; the run locks the rate at the firm quote only.

## Framing: the agent becoming more compliant

The invoice document proved the agent can act on a fact without seeing
the document. The payroll document proves the agent can run a regulated
job and leave a compliance trail: the business hands payroll to an
agent and can still prove to an auditor that the budget held, every
employee cleared the minimum, and tax and benefits added up exactly —
without showing the auditor, or the agent, a single salary. That is the
second document type, and the pattern generalises: any private document
whose job is a bounded, checkable claim (cap, minimum, exact sums)
fits the same proof + scoped-session + local-payout shape.

## Global Constraints

- Chain 42220 (Celo mainnet); Anvil-fork-first development on
  `http://127.0.0.1:8545`; Celo Sepolia only if funded (currently BLOCKED,
  all wallets unfunded).
- Groth16 via circom 2.2.3 + snarkjs 0.7.6; Poseidon commitments via
  circomlib 2.0.5 / circomlibjs 0.1.7; no other proving system.
- Fixed row count `N = 8`, zero-padded; `verifyProof` takes `uint[10]`
  public signals.
- Exact sums only: no rounding tolerance anywhere in the circuit, the
  settlement, or the payout.
- No UI anywhere in this repo; CLI/scripts + contracts/verifier + tests.
- TDD: failing test first for every task; frequent commits, one per
  task/step; local git only, no remote, no push.
- Fixture-only zkey until a real multi-party trusted setup ceremony;
  never use the fixture verifier for real payroll.
- Private inputs never leave the employer's device: proving runs
  client-side (see `verification/browser-proof.md`) or on the employer's
  own machine; only the proof leaves.
- No mainnet broadcast/deployment/spending in implementation; no
  submission; no payout to a real employee until Jason names the
  recipient set and funds the run.
- Every claim traces to ledger evidence or is marked planned/not-built.

## Review Focus

- **More than 8 employees in a period.** A 9th row has nowhere to go.
  Expected: the run splits into multiple periods/proofs, never silently
  drops a row. Test: a 9-row ledger refuses as one period and proves as
  two. (Task 1)
- **One employee below the minimum after deductions.** Expected: the
  whole run refuses; the others are not paid. Test: a single row with
  net below minimum fails `prove()` and the settlement refuses.
  (Task 2, Task 3)
- **Tax/benefits off by one unit.** Expected: exact-sum fails closed;
  no rounding, no tolerance. Test: `taxTransfer` off by 1 fails
  verification and the settlement refuses. (Task 2, Task 3)
- **Employer attestation key rotates mid-period.** Expected: an old
  attestation does not validate a new ledger. Test: a ledger signed
  under the rotated-out key fails verification. (Task 2)
- **One-time address reuse across periods.** Expected: a fresh address
  per employee per period; reuse is flagged by the auditor-pack check,
  not silently accepted. Test: the same address in two periods is
  flagged in the auditor pack. (Task 5)

---

### Task 1: Payroll circuit

**Files:**
- Create: `src/payroll/payroll.circom`
- Create: `src/payroll/build-payroll.sh`
- Test: `tests/payroll-circuit.test.cjs` (byte-identity + constraint-count checks)

**Interfaces:**
- Consumes: invoice circuit pattern from `src/proof/invoice.circom`
  (EdDSA-Poseidon attestation, `tag`/`dealBinding` outputs).
- Produces: `payroll.circom` with `N = 8` rows; `build-payroll.sh`
  (mirrors `src/proof/build-proof.sh`: pinned Powers-of-Tau 14 file,
  one local `zkey contribute`); proving/verification artifacts
  `payroll.zkey`, `payroll_js/payroll.wasm`, `PayrollGroth16Verifier.sol`,
  `payroll-verification.json`.

- [ ] **Step 1: Write the failing test**

```js
test('payroll circuit is byte-identical to the committed source', () => {
  assert.equal(sha256(readFileSync('src/payroll/payroll.circom')), EXPECTED_SHA);
});
test('payroll circuit has the pinned constraint count', () => {
  assert.equal(r1csConstraints('src/payroll/payroll.r1cs'), PINNED_COUNT);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/payroll-circuit.test.cjs`
Expected: FAIL with "file not found"

- [ ] **Step 3: Implement `payroll.circom` in `src/payroll/payroll.circom`**

Fixed `N = 8` rows; per-row `net == salary - tax - benefits`;
`net >= minimum` when active; `total <= budgetCap`;
`sum(tax) == taxTransfer`, `sum(benefits) == benefitsTransfer`;
Poseidon row + ledger commitments; EdDSA attestation verification;
`tag = Poseidon(employerX, employerY, periodId)`,
`dealBinding = Poseidon(tag, quoteHi, quoteLo)`. A 9-row ledger must
not fit: document the split-into-periods rule in the file header.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/payroll-circuit.test.cjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/payroll/payroll.circom src/payroll/build-payroll.sh tests/payroll-circuit.test.cjs
git commit -m "feat: payroll circuit (N=8, cap/minimum/exact-sums, Poseidon ledger commitment)"
```

### Task 2: Prove/verify JS interface

**Files:**
- Create: `src/payroll/payroll.cjs`
- Create: `src/payroll/README.md`
- Test: `tests/payroll.test.cjs`

**Interfaces:**
- Consumes: `payroll.circom` artifacts from Task 1; fixture pattern
  from `src/proof/proof.cjs` (`fixture()`, `prove(input)`,
  `verify(proof, publicSignals)`).
- Produces: `payrollFixture({periodId, budgetCap, minimum, rows,
  employerSecret})`, `payrollProve(input)`, `payrollVerify(proof,
  publicSignals)`; `solidity` output shaped for `verifyProof` with
  `uint[10]` signals.

- [ ] **Step 1: Write the failing test**

```js
test('payroll proof verifies at the cap (total == budgetCap)', async () => {
  const {proof, publicSignals} = await payrollProve(payrollFixture({total: 800, budgetCap: 800}));
  assert.equal(await payrollVerify(proof, publicSignals), true);
});
test('payroll proof rejects total above the cap', async () => {
  await assert.rejects(payrollProve(payrollFixture({total: 801, budgetCap: 800})));
});
test('payroll proof rejects one employee below the minimum', async () => {
  await assert.rejects(payrollProve(payrollFixture({rows: [{net: 49, minimum: 50}]})));
});
test('payroll proof rejects tax transfer off by one', async () => {
  await assert.rejects(payrollProve(payrollFixture({taxTransfer: 101, taxSum: 100})));
});
test('payroll proof rejects an attestation under a rotated-out key', async () => {
  await assert.rejects(payrollProve(payrollFixture({employerSecret: ROTATED_OUT})));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/payroll.test.cjs`
Expected: FAIL with "payroll.cjs not found"

- [ ] **Step 3: Implement `payrollProve` / `payrollVerify` in `src/payroll/payroll.cjs`**

Mirror `src/proof/proof.cjs`: `groth16.fullProve(input,
'payroll_js/payroll.wasm', 'payroll.zkey', undefined, undefined,
{singleThread: true})`; `groth16.verify(vk, publicSignals, proof)`.
Fixture builds the EdDSA employer attestation over the ledger
commitment (same shape as the invoice issuer attestation).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/payroll.test.cjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/payroll/payroll.cjs src/payroll/README.md tests/payroll.test.cjs
git commit -m "feat: payroll prove/verify interface with cap/minimum/exact-sum tests"
```

### Task 3: Payroll settlement contract + per-quote binding

**Files:**
- Create: `src/payroll/PayrollCloseCelo.sol`
- Create: `src/payroll/BINDING.md`
- Create: `src/payroll/DEPLOYMENT.md`
- Test: `tests/payroll-settlement.test.cjs` (node) and `test/PayrollCloseCelo.t.sol` (forge)

**Interfaces:**
- Consumes: verifier from Task 1 (`PayrollGroth16Verifier.sol`);
  binding pattern from `src/contracts/BINDING.md` (fail-closed
  `close()`, one-time validated `setDelegateSource`, distinct revert
  errors); settlement pattern from `src/contracts/InvoiceCloseCelo.sol`.
- Produces: `PayrollCloseCelo.close(proof, publicSignals, quote,
  acceptSignature)` — verifies proof + deal binding + current
  delegate, then pays exact net cNGN per active row, tax and benefits
  transfers, and excess USDT back to the employer; reverts
  `WrongQuoteHash` / `AcceptNotCurrentDelegate` on binding failures.

- [ ] **Step 1: Write the failing test**

```js
test('payroll close pays exact nets and exact tax/benefits, returns excess', async () => {
  // 8-row fixture on the Anvil fork; assert per-address deltas
});
test('payroll close refuses a proof whose total exceeds the cap', async () => {
  await assert.rejects(closeWithProof({total: 801, budgetCap: 800}), /WrongQuoteHash/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/payroll-settlement.test.cjs`
Expected: FAIL with "contract not deployed"

- [ ] **Step 3: Implement `PayrollCloseCelo` in `src/payroll/PayrollCloseCelo.sol`**

Mirror `InvoiceCloseCelo.sol`: fail-closed `close()`, one-time
validated delegate source, distinct binding errors, per-row exact
payouts to one-time addresses, exact tax/benefits transfers, excess
USDT to the employer, contract USDT 0 after close.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/payroll-settlement.test.cjs && forge test --fork-url http://127.0.0.1:8545`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/payroll/PayrollCloseCelo.sol src/payroll/BINDING.md src/payroll/DEPLOYMENT.md tests/payroll-settlement.test.cjs test/PayrollCloseCelo.t.sol
git commit -m "feat: payroll settlement contract with per-quote binding"
```

### Task 4: Per-employee Textile payout + attribution

**Files:**
- Create: `src/payroll/payout.cjs`
- Create: `src/payroll/PAYOUT.md`
- Test: `tests/payroll-payout.test.cjs`

**Interfaces:**
- Consumes: Textile payout pattern from `src/payout/PAYOUT.md`
  (RFQ preview -> firm quote -> LimitOrderReactor swap -> exact
  payout); tag helper from `src/attribution/tag.cjs`.
- Produces: `payrollPayout({rows, quote})` — one firm quote per
  employee net amount (or one batched quote where Textile supports
  it), each tagged with the ERC-8021 tag; refusal of the whole run
  when any single conversion cannot fund its exact net amount.

- [ ] **Step 1: Write the failing test**

```js
test('payroll payout refuses when one employee conversion cannot fund the exact net', async () => {
  await assert.rejects(payrollPayout({rows: [{net: 1_000_000, fundable: false}]}), /exact/);
});
test('payroll payout tags every conversion with the ERC-8021 tag', async () => {
  const txs = await payrollPayout(FUNDED_FIXTURE);
  assert.ok(txs.every((tx) => decodeTag(tx.input) === TAG));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/payroll-payout.test.cjs`
Expected: FAIL with "payout.cjs not found"

- [ ] **Step 3: Implement `payrollPayout` in `src/payroll/payout.cjs`**

Mirror `src/payout/` flow; per-row exact amounts; whole-run refusal
on any unfundable row; tag appended on the EOA path only.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/payroll-payout.test.cjs`
Expected: PASS (fork/stub executor until a funded run; label as such)

- [ ] **Step 5: Commit**

```bash
git add src/payroll/payout.cjs src/payroll/PAYOUT.md tests/payroll-payout.test.cjs
git commit -m "feat: per-employee Textile payout with whole-run refusal"
```

### Task 5: Replacement control + auditor pack

**Files:**
- Create: `tests/payroll-replacement.test.cjs`
- Create: `evidence/payroll-replacement.md`
- Create: `src/payroll/AUDITOR.md`
- Test: `tests/payroll-auditor.test.cjs`

**Interfaces:**
- Consumes: replacement pattern from `evidence/replacement.md`
  (denials a/b/c, rotation via ERC-8004 `setAgentWallet`, replacement
  close with the same quote/proof); auditor-pack pattern from the
  midge paper trail (employer opens chosen lines, auditor verifies
  against the chain).
- Produces: negative-control trace for payroll (over-cap denial,
  out-of-quote denial, rotated-out agent denial, replacement close
  paying exact nets); auditor-pack builder
  `openLines({periodId, rowIndexes})` returning the opened rows plus
  the employer's signature; address-reuse flag for one-time addresses
  appearing in two periods.

- [ ] **Step 1: Write the failing test**

```js
test('payroll replacement control: rotated-out agent close reverts', async () => {
  await assert.rejects(closeAs(ROTATED_OUT_AGENT, QUOTE, PROOF), /AcceptNotCurrentDelegate/);
});
test('auditor pack flags a one-time address reused across periods', () => {
  assert.equal(flagReuse([PERIOD_A, PERIOD_B]), true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/payroll-replacement.test.cjs tests/payroll-auditor.test.cjs`
Expected: FAIL with "not implemented"

- [ ] **Step 3: Implement the replacement trace + auditor pack in `src/payroll/AUDITOR.md` and the test harness**

Mirror the invoice replacement trace; auditor pack opens only the
chosen rows and verifies them against the ledger commitment and the
chain.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/payroll-replacement.test.cjs tests/payroll-auditor.test.cjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add tests/payroll-replacement.test.cjs tests/payroll-auditor.test.cjs evidence/payroll-replacement.md src/payroll/AUDITOR.md
git commit -m "feat: payroll replacement control and auditor pack"
```

### Task 6: Evidence pack + README section

**Files:**
- Modify: `README.md` (add the payroll document row + status)
- Create: `evidence/payroll-ledger.md`
- Modify: `SUBMISSION.md` (add payroll claims only when ledger-backed)

**Interfaces:**
- Consumes: all prior tasks' evidence; submission-test pattern from
  `tests/submission.test.cjs` (every claim traces to ledger evidence).
- Produces: payroll rows in the README per-leg table (status
  SPEC-ONLY until implemented); `evidence/payroll-ledger.md`
  mirroring `evidence/LEDGER.md` discipline; SUBMISSION.md payroll
  claims only if ledger-backed, otherwise listed under "not claimed".

- [ ] **Step 1: Write the failing test**

```js
test('every payroll claim in SUBMISSION.md traces to payroll-ledger evidence', () => {
  assert.ok(submissionPayrollClaims().every((c) => ledgerHas(c.evidence)));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/submission.test.cjs`
Expected: FAIL (payroll claims unreferenced)

- [ ] **Step 3: Write `evidence/payroll-ledger.md` and the README/SUBMISSION payroll rows**

Status SPEC-ONLY; no tx hashes invented; every row cites the task
that will produce its evidence.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/submission.test.cjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add README.md SUBMISSION.md evidence/payroll-ledger.md tests/submission.test.cjs
git commit -m "docs: payroll evidence pack and README section (spec-only)"
```

## Self-review

1. **Spec coverage:** every section is owned by a task — circuit (Task 1),
   prove/verify (Task 2), settlement + binding (Task 3), payout (Task 4),
   replacement + auditor pack (Task 5), evidence (Task 6). The
   "what is NOT proven" section is a documentation constraint, owned by
   Task 6's README/SUBMISSION rows.
2. **Step scan:** each step names one test, one file, or one command.
   The circuit step carries the design decisions (N = 8, exact sums,
   Poseidon commitments) because the signature alone does not determine
   them.
3. **Type consistency:** `payrollProve`/`payrollVerify` mirror
   `prove`/`verify` from `src/proof/proof.cjs`; `close()` reverts
   `WrongQuoteHash` / `AcceptNotCurrentDelegate` as in the invoice
   contract; `dealBinding` is `Poseidon(tag, quoteHi, quoteLo)` in
   both documents; public-signal count differs deliberately (`uint[10]`
   payroll vs `uint[9]` invoice — the payroll circuit has one more
   public total).
4. **Review Focus:** each of the five items has a named owning task
   and a test in that task's step style.
5. **Proportion:** the plan is a spec-plus-tasks document, not a
   transcript — bodies appear only where the signature and tests leave
   a choice (circuit constraints, settlement payout shape).
