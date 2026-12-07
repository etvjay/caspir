// Live Sepolia proof check — Sepolia task S4.
//
// Generates a FRESH Groth16 proof at the S2 control economics (face
// 200,000,000 / advance 160,000,000 = 80%, business 7, asset =
// uint160(TNGN stand-in), fixed deterministic quote digest 0x1234)
// and verifies it against the LIVE Sepolia verifier
// 0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486 — read-only eth_calls, no
// spend — plus a tampered proof (must NOT verify) and a local
// groth16.verify cross-check. The verifier is built from a
// fixture-only zkey (single-operator setup), not a trusted setup —
// never use it for real financing.
//
// The TNGN stand-in (0x3D9B49d4730eB8882c793d7750187B74eE26fb88) is
// "Sepolia Test Naira", Sepolia ONLY, NOT real cNGN.
const { createPublicClient, http } = require('viem');
const { fixture, prove, verify } = require('./proof.cjs');

const SEPOLIA_RPC = 'https://celo-sepolia.drpc.org';
// Sepolia Groth16Verifier deployed by task S1 (block 43333399).
// Fixture-only zkey — record that wherever it is deployed.
const SEPOLIA_VERIFIER = '0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486';
// TNGN stand-in — Sepolia ONLY, NOT real cNGN.
const TNGN = '0x3D9B49d4730eB8882c793d7750187B74eE26fb88';
// S2 control economics (NOT the 100/80 fixture).
const FACE = 200000000n;
const ADVANCE = 160000000n;
const BUSINESS = 7n;
// Fixed deterministic quote digest for this standalone check. The
// circuit binds quoteHi/quoteLo; any 256-bit digest works here. The
// binding test (sepolia-binding.test.cjs) proves the same economics
// against a live settlement-computed quote digest instead.
const QUOTE = '0x1234';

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

async function checkLiveProof(t) {
  // snarkjs 0.7.6 caches the verifier's worker pool without closing it.
  if (t) t.after(async () => { await globalThis.curve_bn128?.terminate(); });
  const started = Date.now();
  const input = await fixture({
    face: FACE,
    business: BUSINESS,
    asset: BigInt(TNGN),
    advance: ADVANCE,
    quote: QUOTE,
  });
  const { proof, publicSignals, solidity } = await prove(input);
  const proveMs = Date.now() - started;
  const localOk = await verify(proof, publicSignals);

  const c = createPublicClient({
    transport: http(SEPOLIA_RPC, { timeout: 60_000, retryCount: 2 }),
  });
  const args = [
    solidity.a.map(BigInt),
    solidity.b.map((row) => row.map(BigInt)),
    solidity.c.map(BigInt),
    solidity.signals.map(BigInt),
  ];
  const liveOk = await c.readContract({
    address: SEPOLIA_VERIFIER,
    abi: VERIFIER_ABI,
    functionName: 'verifyProof',
    args,
  });
  const tampered = [...solidity.signals];
  tampered[8] = '4661';
  const tamperedOk = await c.readContract({
    address: SEPOLIA_VERIFIER,
    abi: VERIFIER_ABI,
    functionName: 'verifyProof',
    args: [args[0], args[1], args[2], tampered.map(BigInt)],
  });
  return {
    face: FACE, advance: ADVANCE, business: BUSINESS,
    asset: TNGN, quote: QUOTE,
    verifier: SEPOLIA_VERIFIER,
    proveMs, localOk, liveOk, tamperedOk,
    signals: publicSignals.map(String),
  };
}

module.exports = { checkLiveProof, SEPOLIA_VERIFIER, FACE, ADVANCE, QUOTE };
