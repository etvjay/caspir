// Verify an already-deployed mainnet Groth16 verifier — Caspir flip.
//
// Used when the deploy script's own post-checks hit a stale Forno read
// (observed 2026-12-07: getCode right after the receipt returned empty
// while the code was live seconds later). Takes ADDRESS and TX_HASH as
// argv; re-checks code + sha256, runs the fresh-proof check at the 1 USDT
// run economics, decodes the deploy tx tag, and writes
// verification/mainnet-verifier.json. Read-only except for the proof
// generation (off-chain). Exits 1 if liveOk is false or tamperedOk true.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { mainnetPublicClient, verifyTaggedTx, ASSIGNED_TAG } = require('../src/attribution/tagged-client.cjs');
const { fixture, prove, verify } = require('../src/proof/proof.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const OUT_PATH = path.join(REPO_ROOT, 'verification', 'mainnet-verifier.json');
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

async function main() {
  const address = process.argv[2];
  const txHash = process.argv[3];
  if (!address || !txHash) throw new Error('usage: node scripts/verify-verifier-mainnet.cjs <ADDRESS> <TX_HASH>');
  const publicClient = mainnetPublicClient();

  console.error('step: getCode');
  // Bounded retry on the code read (stale Forno node lesson).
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

  console.error('step: receipt');
  const receipt = await publicClient.getTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') throw new Error(`deploy tx ${txHash} reverted`);
  if ((receipt.contractAddress || '').toLowerCase() !== address.toLowerCase()) {
    throw new Error(`deploy tx contractAddress ${receipt.contractAddress} != ${address}`);
  }
  const cost = receipt.gasUsed * (receipt.effectiveGasPrice || 0n);

  console.error('step: prove-start');
  const started = Date.now();
  const input = await fixture({ face: FACE, business: BUSINESS, asset: BigInt(CNGN), advance: ADVANCE, quote: QUOTE });
  const { proof, publicSignals, solidity } = await prove(input);
  const proveMs = Date.now() - started;
  console.error('step: prove-done, local verify');
  const localOk = await verify(proof, publicSignals);
  const args = [
    solidity.a.map(BigInt),
    solidity.b.map((row) => row.map(BigInt)),
    solidity.c.map(BigInt),
    solidity.signals.map(BigInt),
  ];
  console.error('step: live verifyProof');
  const liveOk = await publicClient.readContract({ address, abi: VERIFIER_ABI, functionName: 'verifyProof', args });
  const tampered = [...solidity.signals];
  tampered[8] = '4661';
  const tamperedOk = await publicClient.readContract({
    address, abi: VERIFIER_ABI, functionName: 'verifyProof',
    args: [args[0], args[1], args[2], tampered.map(BigInt)],
  });
  if (!liveOk) throw new Error('fresh proof did NOT verify against the deployed mainnet verifier');
  if (tamperedOk) throw new Error('tampered proof VERIFIED against the deployed mainnet verifier — aborting');

  console.error('step: tag decode');
  const decoded = await verifyTaggedTx(txHash);
  if (!decoded || !decoded.codes.includes(ASSIGNED_TAG)) {
    throw new Error(`tag check FAILED for deploy tx ${txHash}: decoded ${JSON.stringify(decoded)}`);
  }

  const lenderBalanceAfter = await publicClient.getBalance({ address: '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78' });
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
    lenderBalanceAfterWei: lenderBalanceAfter.toString(),
    verifiedAtUtc: new Date().toISOString(),
    note: 'Deploy script post-check hit a stale Forno getCode (empty right after receipt); code verified live seconds later. This verify script re-checked everything with bounded retries.',
  };
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(out, null, 2)}\n`);
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(`VERIFY-VERIFIER FAILED: ${e && e.name ? e.name : 'Error'}: ${e && e.message}`);
  process.exit(1);
});
