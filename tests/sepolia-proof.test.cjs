// Sepolia proof check — Sepolia task S4 (TDD: written before
// src/proof/sepolia-check.cjs).
//
// Fresh Groth16 proof at the S2 control economics (face 200,000,000 /
// advance 160,000,000 = 80%), verified against the LIVE Sepolia
// verifier 0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486 — read-only
// eth_calls, no spend. The verifier is built from a fixture-only zkey
// (single-operator setup), not a trusted setup — recorded wherever it
// is deployed; never use it for real financing.
//
// Run: node --test tests/sepolia-proof.test.cjs   (from ~/workspace/scoped-celo)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkLiveProof } = require('../src/proof/sepolia-check.cjs');

test('fresh 200M/160M proof verifies against the live Sepolia verifier; tampered proof does not', async (t) => {
  const result = await checkLiveProof(t);
  assert.equal(result.face, 200000000n, 'proof face must be the S2 economics (200,000,000 raw)');
  assert.equal(result.advance, 160000000n, 'proof advance must be the S2 economics (160,000,000 raw)');
  assert.equal(result.localOk, true, 'fresh proof must verify locally (groth16.verify)');
  assert.equal(result.liveOk, true, 'fresh proof must verify on the live Sepolia verifier');
  assert.equal(result.tamperedOk, false, 'tampered public signals must NOT verify on the live Sepolia verifier');
  assert.ok(result.proveMs > 0, 'proof generation timing must be recorded');
});
