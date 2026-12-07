// Sepolia deployment tests — Sepolia task S1 (TDD: written before deployment).
// Groth16Verifier + InvoiceCloseCelo on Celo Sepolia (chain 11142220,
// RPC https://celo-sepolia.drpc.org). Addresses come from the environment:
//   SEPOLIA_VERIFIER_ADDRESS    Groth16Verifier deployed by task S1
//   SEPOLIA_SETTLEMENT_ADDRESS  InvoiceCloseCelo deployed by task S1
// With no deployment yet the tests FAIL (addresses unset / no code).
// The verifier is built from a fixture-only zkey (single-operator setup),
// not a trusted setup — never use it for real financing.
// Run: node --test tests/sepolia-deploy.test.cjs   (from ~/workspace/scoped-celo)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createPublicClient, http, getAddress } = require('viem');
const { fixture, prove } = require('../src/proof/proof.cjs');

const SEPOLIA_RPC = 'https://celo-sepolia.drpc.org';
const SEPOLIA_CHAIN_ID = 11142220;
const SEPOLIA_REGISTRY = '0x8004A818BFB912233c491871b3d84c89A494BD9e';
const SEPOLIA_AGENT_ID = 1252n;
const AGENT_WALLET = '0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17';

// Fresh tag/nonce never used on any deployment (financed/usedQuote must be false).
const FRESH_TAG = 20261207001n;
const FRESH_NONCE = 20261207001n;

const VERIFIER_ABI = [
  {
    type: 'function',
    name: 'verifyProof',
    stateMutability: 'view',
    inputs: [
      { name: 'a', type: 'uint256[2]' },
      { name: 'b', type: 'uint256[2][2]' },
      { name: 'c', type: 'uint256[2]' },
      { name: 'signals', type: 'uint256[9]' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
];

const SETTLEMENT_ABI = [
  { type: 'function', name: 'currentDelegate', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'delegateRegistry', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { type: 'function', name: 'delegateAgentId', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'financed', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'bool' }] },
  { type: 'function', name: 'usedQuote', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'bool' }] },
];

function client() {
  return createPublicClient({
    transport: http(SEPOLIA_RPC, { timeout: 60_000, retryCount: 2 }),
  });
}

function verifierAddress() {
  const addr = process.env.SEPOLIA_VERIFIER_ADDRESS;
  assert.ok(addr, 'SEPOLIA_VERIFIER_ADDRESS is unset — no Sepolia verifier deployment yet');
  return getAddress(addr);
}

function settlementAddress() {
  const addr = process.env.SEPOLIA_SETTLEMENT_ADDRESS;
  assert.ok(addr, 'SEPOLIA_SETTLEMENT_ADDRESS is unset — no Sepolia settlement deployment yet');
  return getAddress(addr);
}

let proofPromise = null;
async function realProof(t) {
  // snarkjs 0.7.6 caches the verifier's worker pool without closing it.
  t.after(async () => { await globalThis.curve_bn128?.terminate(); });
  proofPromise ??= prove(fixture({ face: 100n, advance: 80n }));
  return proofPromise;
}

test('Sepolia chain is 11142220', async () => {
  assert.equal(await client().getChainId(), SEPOLIA_CHAIN_ID);
});

test('verifier deployed on Sepolia: code present, real 80% proof verifies, tampered signals fail', async (t) => {
  const address = verifierAddress();
  const c = client();
  const code = await c.getCode({ address });
  assert.ok(code && code !== '0x', `no code at verifier ${address}`);
  const { solidity } = await realProof(t);
  const ok = await c.readContract({
    address,
    abi: VERIFIER_ABI,
    functionName: 'verifyProof',
    args: [
      solidity.a.map(BigInt),
      solidity.b.map((row) => row.map(BigInt)),
      solidity.c.map(BigInt),
      solidity.signals.map(BigInt),
    ],
  });
  assert.equal(ok, true, 'real 80% proof (face 100, advance 80) must verify');
  const tampered = [...solidity.signals];
  tampered[8] = '4661';
  const bad = await c.readContract({
    address,
    abi: VERIFIER_ABI,
    functionName: 'verifyProof',
    args: [
      solidity.a.map(BigInt),
      solidity.b.map((row) => row.map(BigInt)),
      solidity.c.map(BigInt),
      tampered.map(BigInt),
    ],
  });
  assert.equal(bad, false, 'tampered public signals must not verify');
});

test('settlement deployed on Sepolia: code present, delegate bound to Sepolia agent 1252, fresh tag/nonce unused', async () => {
  const address = settlementAddress();
  const c = client();
  const code = await c.getCode({ address });
  assert.ok(code && code !== '0x', `no code at settlement ${address}`);
  const delegate = await c.readContract({ address, abi: SETTLEMENT_ABI, functionName: 'currentDelegate' });
  assert.equal(delegate.toLowerCase(), AGENT_WALLET.toLowerCase(), 'currentDelegate must be the Sepolia agent wallet');
  const registry = await c.readContract({ address, abi: SETTLEMENT_ABI, functionName: 'delegateRegistry' });
  assert.equal(registry.toLowerCase(), SEPOLIA_REGISTRY.toLowerCase());
  const agentId = await c.readContract({ address, abi: SETTLEMENT_ABI, functionName: 'delegateAgentId' });
  assert.equal(agentId, SEPOLIA_AGENT_ID);
  assert.equal(
    await c.readContract({ address, abi: SETTLEMENT_ABI, functionName: 'financed', args: [FRESH_TAG] }),
    false,
  );
  assert.equal(
    await c.readContract({ address, abi: SETTLEMENT_ABI, functionName: 'usedQuote', args: [FRESH_NONCE] }),
    false,
  );
});
