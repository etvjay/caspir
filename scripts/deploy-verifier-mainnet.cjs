// Mainnet Groth16 verifier deployment — Caspir flip, step (4).
//
// Deploys src/proof/Groth16Verifier.sol via the ONE tagged client in
// src/attribution/tagged-client.cjs (NOT forge create — forge would
// bypass the tagged client). Deployer is the lender (funded).
//
// Pre-check: the local artifact's deployedBytecode sha256 MUST equal the
// Sepolia record 7a2bfb66d7ed4fdaf814750695384943b6536dc3ff8f9cd033e1872799d955ca
// (bytecode-identical to the committed build), else the script stops and
// deploys nothing.
//
// Post-checks (read-only): deployed code present + sha256 matches, and a
// FRESH proof at the 1 USDT run economics (face 1,829,328,137 / advance
// 1,463,462,509, business 7, asset = real mainnet cNGN) verifies on-chain
// (liveOk true) while a tampered proof does NOT (tamperedOk false).
//
// FIXTURE-ONLY ZKEY: the verifier derives from a single-operator
// fixture-only setup, NOT a trusted setup — never use it for real
// financing. Labelled as such everywhere it is recorded.
//
// Keys are read from wallets/*.key at run time only and never printed,
// logged, or committed. Prints a JSON summary and nothing else sensitive.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  buildTaggedClient,
  mainnetPublicClient,
  verifyTaggedTx,
  ASSIGNED_TAG,
} = require('../src/attribution/tagged-client.cjs');
const { fixture, prove, verify } = require('../src/proof/proof.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const LENDER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'lender.key');
const LENDER_ADDRESS = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78';
const OUT_PATH = path.join(REPO_ROOT, 'verification', 'mainnet-verifier.json');

// sha256 of the deployedBytecode in out/Groth16Verifier.sol/Groth16Verifier.json
// — the Sepolia deployment (0xe1b0A505…, block 43333399) recorded the same
// value; the mainnet deploy must be byte-identical to the committed build.
const EXPECTED_DEPLOYED_SHA256 = '7a2bfb66d7ed4fdaf814750695384943b6536dc3ff8f9cd033e1872799d955ca';

const CNGN = '0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f';
const FACE = 1829328137n;
const ADVANCE = 1463462509n;
const BUSINESS = 7n;
const QUOTE = '0x1234';

const VERIFIER_ABI = [
  { type: 'function', name: 'verifyProof', stateMutability: 'view',
    inputs: [
      { name: 'a', type: 'uint256[2]' },
      { name: 'b', type: 'uint256[2][2]' },
      { name: 'c', type: 'uint256[2]' },
      { name: 'signals', type: 'uint256[9]' },
    ], outputs: [{ name: '', type: 'bool' }] },
];

async function mainnetFees(client) {
  const block = await client.getBlock();
  const baseFee = block.baseFeePerGas;
  return {
    baseFee,
    maxFeePerGas: (baseFee * 125n) / 100n + 1_000_000_000n,
    maxPriorityFeePerGas: 1_000_000_000n,
  };
}

async function main() {
  const artifact = require(path.join(REPO_ROOT, 'out', 'Groth16Verifier.sol', 'Groth16Verifier.json'));
  const deployedBytecode = artifact.deployedBytecode.object || artifact.deployedBytecode;
  const creationBytecode = artifact.bytecode.object || artifact.bytecode;
  const sha = crypto.createHash('sha256').update(Buffer.from(deployedBytecode.slice(2), 'hex')).digest('hex');
  if (sha !== EXPECTED_DEPLOYED_SHA256) {
    throw new Error(`artifact deployedBytecode sha256 ${sha} != expected ${EXPECTED_DEPLOYED_SHA256}; refusing to deploy`);
  }

  const publicClient = mainnetPublicClient();
  const chainId = await publicClient.getChainId();
  if (chainId !== 42220) throw new Error(`expected chainId 42220, got ${chainId}`);
  const lenderClient = buildTaggedClient(fs.readFileSync(LENDER_KEY_PATH, 'utf8').trim());
  if (lenderClient.account.address.toLowerCase() !== LENDER_ADDRESS.toLowerCase()) {
    throw new Error('wallets/lender.key does not match the lender address');
  }
  const lenderBalanceBefore = await publicClient.getBalance({ address: LENDER_ADDRESS });
  const fees = await mainnetFees(publicClient);

  const txHash = await lenderClient.deployContract({
    abi: artifact.abi,
    bytecode: creationBytecode,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') throw new Error(`verifier deploy tx ${txHash} reverted`);
  const address = receipt.contractAddress;
  if (!address) throw new Error(`deploy tx ${txHash} has no contractAddress`);
  const cost = receipt.gasUsed * (receipt.effectiveGasPrice || 0n);

  // Post-check 1: deployed code present + byte-identical.
  // Bounded retry: Forno is load-balanced and a getCode right after the
  // receipt can hit a lagging node returning empty (observed 2026-12-07
  // for this deploy — code was live seconds later).
  let code = '0x';
  for (let attempt = 1; attempt <= 5 && (code === '0x' || !code); attempt++) {
    code = await publicClient.getCode({ address });
    if (code && code !== '0x') break;
    if (attempt < 5) await new Promise((r) => setTimeout(r, 6000));
  }
  if (!code || code === '0x') throw new Error(`deployed verifier ${address} has no code after 5 reads`);
  const codeSha = crypto.createHash('sha256').update(Buffer.from(code.slice(2), 'hex')).digest('hex');
  if (codeSha !== EXPECTED_DEPLOYED_SHA256) {
    throw new Error(`deployed code sha256 ${codeSha} != expected ${EXPECTED_DEPLOYED_SHA256}`);
  }

  // Post-check 2: fresh proof at the 1 USDT run economics verifies
  // on-chain; tampered proof does not.
  const started = Date.now();
  const input = await fixture({ face: FACE, business: BUSINESS, asset: BigInt(CNGN), advance: ADVANCE, quote: QUOTE });
  const { proof, publicSignals, solidity } = await prove(input);
  const proveMs = Date.now() - started;
  const localOk = await verify(proof, publicSignals);
  const args = [
    solidity.a.map(BigInt),
    solidity.b.map((row) => row.map(BigInt)),
    solidity.c.map(BigInt),
    solidity.signals.map(BigInt),
  ];
  const liveOk = await publicClient.readContract({ address, abi: VERIFIER_ABI, functionName: 'verifyProof', args });
  const tampered = [...solidity.signals];
  tampered[8] = '4661';
  const tamperedOk = await publicClient.readContract({
    address, abi: VERIFIER_ABI, functionName: 'verifyProof',
    args: [args[0], args[1], args[2], tampered.map(BigInt)],
  });
  if (!liveOk) throw new Error('fresh proof did NOT verify against the deployed mainnet verifier');
  if (tamperedOk) throw new Error('tampered proof VERIFIED against the deployed mainnet verifier — aborting');

  // Tag check: the assigned code must be on-chain in the deploy tx.
  const decoded = await verifyTaggedTx(txHash);
  if (!decoded || !decoded.codes.includes(ASSIGNED_TAG)) {
    throw new Error(`tag check FAILED for deploy tx ${txHash}: decoded ${JSON.stringify(decoded)}`);
  }

  const lenderBalanceAfter = await publicClient.getBalance({ address: LENDER_ADDRESS });
  const out = {
    address,
    txHash,
    block: Number(receipt.blockNumber),
    gasUsed: receipt.gasUsed.toString(),
    costWei: cost.toString(),
    deployedBytecodeSha256: codeSha,
    bytecodeIdenticalToCommittedBuild: codeSha === EXPECTED_DEPLOYED_SHA256,
    fixtureOnlyZkey: true,
    proofCheck: {
      face: FACE.toString(), advance: ADVANCE.toString(), business: BUSINESS.toString(),
      asset: CNGN, quote: QUOTE, proveMs, localOk, liveOk, tamperedOk,
      signals: publicSignals.map(String),
    },
    tagCodes: decoded.codes,
    lenderBalanceBeforeWei: lenderBalanceBefore.toString(),
    lenderBalanceAfterWei: lenderBalanceAfter.toString(),
    deployedAtUtc: new Date().toISOString(),
  };
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(out, null, 2)}\n`);
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(`DEPLOY-VERIFIER FAILED: ${e && e.name ? e.name : 'Error'}: ${e && e.message}`);
  process.exit(1);
});
