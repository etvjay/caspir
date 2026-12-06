// Proof port tests — Phase 1, Task 1.1 (TDD: written before src/proof/proof.cjs).
// Groth16 80% cap: 5 * advance <= 4 * face, EdDSA-Poseidon issuer attestation.
// Run: node --test tests/proof.test.cjs   (from ~/workspace/scoped-celo)
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {fixture, prove, verify} = require('../src/proof/proof.cjs');

test('proof verifies when advance is 80% of face', async (t) => {
  // snarkjs 0.7.6 caches the verifier's worker pool without closing it.
  t.after(async () => { await globalThis.curve_bn128?.terminate(); });
  const {proof, publicSignals} = await prove(fixture({face: 100n, advance: 80n}));
  assert.equal(await verify(proof, publicSignals), true);
});

test('proof fails when advance is 81% of face', async (t) => {
  // Groth16 cannot produce a proof for an assignment that violates the
  // circuit: witness generation rejects, so no (proof, signals) pair exists
  // that could verify. Rejection at prove() time IS the 81% failure mode.
  // (Matches the Sepolia build's proof.test.cjs, verified in Task 1.)
  t.after(async () => { await globalThis.curve_bn128?.terminate(); });
  await assert.rejects(prove(fixture({face: 100n, advance: 81n})));
});

test('verify rejects tampered public signals', async (t) => {
  t.after(async () => { await globalThis.curve_bn128?.terminate(); });
  const {proof, publicSignals} = await prove(fixture({face: 100n, advance: 80n}));
  const changed = [...publicSignals];
  changed[8] = '4661';
  assert.equal(await verify(proof, changed), false);
});
