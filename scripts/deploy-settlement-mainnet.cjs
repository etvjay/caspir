// Mainnet InvoiceCloseCelo deployment — Caspir flip, step (5).
//
// PREPARED ONLY — DO NOT RUN until Jason names an independent recipient.
// Run: node scripts/deploy-settlement-mainnet.cjs <RECIPIENT_ADDRESS>
//
// The script REFUSES to run with:
//   - no recipient argument, or a zero address;
//   - RECIPIENT-DEV 0xC933D26230F9D2124b315b037c71d7DC7271EFBF (team-generated
//     TEST/DEV address — a payout to it does NOT satisfy the Loops
//     independent-user rule and must never be presented as one);
//   - any team wallet (lender, owner, agent, exporter, taker).
//
// Deployment goes through the ONE tagged client in
// src/attribution/tagged-client.cjs (NOT forge script — forge would
// bypass the tagged client): deployContract with the Config struct, then
// writeContract setDelegateSource(registry, agentId 10324) as the
// governed lender. Both txs are tag-checked on-chain after landing.
//
// Config (all mainnet, verified):
//   governed = lenderSigner = lender 0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78
//   payout = <RECIPIENT> (Jason-named independent recipient only)
//   verifier = 0x6de72d84a3b6f8e9e053d4b97790613aa0fd4a01 (mainnet, block 84727346)
//   usdt = 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e
//   cngn = 0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f
//   issuerX/Y = fixture test-vector issuer (same as Sepolia; a production
//     deployment must use the real issuer's key)
//   business = 7, maxInput = 1,000,000,000 (1000 USDT)
//   delegateRegistry = 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432, agentId = 10324
//
// NOTE: the verifier is built from a fixture-only zkey (single-operator
// setup), not a trusted setup — never use this deployment for real
// financing. NOTE: the settlement has NO rescue/withdraw function — if
// funds are sent into it and close() can never succeed, they are stuck;
// run the pre-flight checks (checklist item (k)) before funding it.
//
// Keys are read from wallets/*.key at run time only and never printed,
// logged, or committed. Prints a JSON summary and nothing else sensitive.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  buildTaggedClient,
  mainnetPublicClient,
  verifyTaggedTx,
  ASSIGNED_TAG,
} = require('../src/attribution/tagged-client.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const LENDER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'lender.key');
const OUT_PATH = path.join(REPO_ROOT, 'verification', 'mainnet-settlement.json');

const LENDER = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78';
const OWNER = '0x32DBeA56742A41fBAE70252DCd46847720086c69';
const AGENT = '0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17';
const EXPORTER = '0x98CcB63d6d1aE2CF3571a4B6615FD207c39e24F1';
const TAKER = '0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd';
const RECIPIENT_DEV = '0xC933D26230F9D2124b315b037c71d7DC7271EFBF'; // TEST/DEV ONLY — never a counted payout
const VERIFIER = '0x6de72d84a3b6f8e9e053d4b97790613aa0fd4a01';
const USDT = '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e';
const CNGN = '0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f';
const REGISTRY = '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432';
const AGENT_ID = 10324;
const ISSUER_X = 14055244305785228081133285362552340461524792130245357136176820361743972525916n;
const ISSUER_Y = 303932848471108007452083691844520979836913019261148595334393175411257875235n;

const SETTLEMENT_ABI_FRAGMENT = [
  { type: 'function', name: 'setDelegateSource', stateMutability: 'nonpayable',
    inputs: [{ name: 'registry', type: 'address' }, { name: 'agentId', type: 'uint256' }], outputs: [] },
  { type: 'function', name: 'currentDelegate', stateMutability: 'view', inputs: [], outputs: [{ name: '', type: 'address' }] },
  { type: 'function', name: 'delegateAgentId', stateMutability: 'view', inputs: [], outputs: [{ name: '', type: 'uint256' }] },
];
const IDENTITY_ABI = [
  { type: 'function', name: 'getAgentWallet', stateMutability: 'view',
    inputs: [{ name: 'agentId', type: 'uint256' }], outputs: [{ name: '', type: 'address' }] },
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
  const payout = (process.argv[2] || '').trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(payout)) {
    throw new Error('usage: node scripts/deploy-settlement-mainnet.cjs <RECIPIENT_ADDRESS> — no recipient named, refusing to deploy');
  }
  const lower = payout.toLowerCase();
  if (lower === '0x0000000000000000000000000000000000000000') throw new Error('refusing to deploy with the zero address as payout');
  if (lower === RECIPIENT_DEV.toLowerCase()) {
    throw new Error('REFUSING: payout is RECIPIENT-DEV (team-generated TEST/DEV) — it does NOT satisfy the Loops independent-user rule');
  }
  for (const [name, addr] of [['lender', LENDER], ['owner', OWNER], ['agent', AGENT], ['exporter', EXPORTER], ['taker', TAKER]]) {
    if (lower === addr.toLowerCase()) throw new Error(`REFUSING: payout is a team wallet (${name}) — the recipient must be independent`);
  }

  const publicClient = mainnetPublicClient();
  if ((await publicClient.getChainId()) !== 42220) throw new Error('expected chainId 42220');
  // Pre-checks: code at verifier/usdt/cngn; delegate readback for 10324.
  for (const [name, addr] of [['verifier', VERIFIER], ['usdt', USDT], ['cngn', CNGN], ['registry', REGISTRY]]) {
    const code = await publicClient.getCode({ address: addr });
    if (!code || code === '0x') throw new Error(`no code at ${name} ${addr} on mainnet — refusing to deploy`);
  }
  const wallet = await publicClient.readContract({ address: REGISTRY, abi: IDENTITY_ABI, functionName: 'getAgentWallet', args: [BigInt(AGENT_ID)] });
  if (wallet.toLowerCase() !== AGENT.toLowerCase()) throw new Error(`getAgentWallet(10324) = ${wallet}, expected agent ${AGENT}`);

  const artifact = require(path.join(REPO_ROOT, 'out', 'InvoiceCloseCelo.sol', 'InvoiceCloseCelo.json'));
  const lenderClient = buildTaggedClient(fs.readFileSync(LENDER_KEY_PATH, 'utf8').trim());
  if (lenderClient.account.address.toLowerCase() !== LENDER.toLowerCase()) {
    throw new Error('wallets/lender.key does not match the lender address');
  }
  const fees = await mainnetFees(publicClient);
  const cfg = {
    governed: LENDER, payout, lenderSigner: LENDER, verifier: VERIFIER,
    usdt: USDT, cngn: CNGN, issuerX: ISSUER_X, issuerY: ISSUER_Y,
    business: 7n, maxInput: 1_000_000_000n,
  };
  const deployHash = await lenderClient.deployContract({
    abi: artifact.abi,
    bytecode: artifact.bytecode.object || artifact.bytecode,
    args: [cfg],
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const deployReceipt = await publicClient.waitForTransactionReceipt({ hash: deployHash });
  if (deployReceipt.status !== 'success') throw new Error(`settlement deploy tx ${deployHash} reverted`);
  const settlement = deployReceipt.contractAddress;
  if (!settlement) throw new Error(`deploy tx ${deployHash} has no contractAddress`);
  const deployCost = deployReceipt.gasUsed * (deployReceipt.effectiveGasPrice || 0n);

  const fees2 = await mainnetFees(publicClient);
  const setHash = await lenderClient.writeContract({
    address: settlement,
    abi: SETTLEMENT_ABI_FRAGMENT,
    functionName: 'setDelegateSource',
    args: [REGISTRY, BigInt(AGENT_ID)],
    maxFeePerGas: fees2.maxFeePerGas,
    maxPriorityFeePerGas: fees2.maxPriorityFeePerGas,
  });
  const setReceipt = await publicClient.waitForTransactionReceipt({ hash: setHash });
  if (setReceipt.status !== 'success') throw new Error(`setDelegateSource tx ${setHash} reverted`);
  const setCost = setReceipt.gasUsed * (setReceipt.effectiveGasPrice || 0n);

  // Persist state BEFORE verification: the tx hashes must never be lost
  // if a later readback fails (2026-12-07: the config() read below threw
  // and the hashes had to be recovered by scanning blocks).
  const out = {
    settlement,
    payout,
    deployTxHash: deployHash,
    deployBlock: Number(deployReceipt.blockNumber),
    deployGasUsed: deployReceipt.gasUsed.toString(),
    deployCostWei: deployCost.toString(),
    setDelegateSourceTxHash: setHash,
    setDelegateSourceBlock: Number(setReceipt.blockNumber),
    setDelegateSourceGasUsed: setReceipt.gasUsed.toString(),
    setDelegateSourceCostWei: setCost.toString(),
    config: null, // filled below from the decoded deploy input
    delegate: null, // filled below
    delegateAgentId: null, // filled below
    tagChecks: null, // filled below
    fixtureOnlyZkey: true,
    noRescueFunction: true,
    deployedAtUtc: new Date().toISOString(),
  };
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(out, null, 2)}\n`);

  // Verify the deployment reads back exactly as configured.
  // NOTE: `Config private config;` — there is NO public config() getter
  // (the first version of this script wrongly assumed one and threw).
  // The config is verified by decoding the constructor args from the
  // deploy tx input (creation bytecode + ABI-encoded Config struct).
  // Bounded retries on the reads: Forno is load-balanced and a read right
  // after the receipt can hit a lagging node.
  const { decodeAbiParameters } = require('viem');
  const deployTx = await publicClient.getTransaction({ hash: deployHash });
  const creation = artifact.bytecode.object || artifact.bytecode;
  if (!deployTx.input.startsWith(creation)) throw new Error('deploy tx input does not start with the artifact creation bytecode');
  const ctor = artifact.abi.find((x) => x.type === 'constructor');
  const [decodedCfg] = decodeAbiParameters(ctor.inputs, `0x${deployTx.input.slice(creation.length)}`);
  const onchainCfg = {
    governed: decodedCfg.governed, payout: decodedCfg.payout, lenderSigner: decodedCfg.lenderSigner,
    verifier: decodedCfg.verifier, usdt: decodedCfg.usdt, cngn: decodedCfg.cngn,
    issuerX: decodedCfg.issuerX.toString(), issuerY: decodedCfg.issuerY.toString(),
    business: decodedCfg.business.toString(), maxInput: decodedCfg.maxInput.toString(),
  };
  if (onchainCfg.payout.toLowerCase() !== lower) throw new Error(`deployed payout ${onchainCfg.payout} != ${payout}`);
  if (onchainCfg.verifier.toLowerCase() !== VERIFIER.toLowerCase()) throw new Error('deployed verifier mismatch');
  if (onchainCfg.governed.toLowerCase() !== LENDER.toLowerCase()) throw new Error('deployed governed mismatch');
  if (onchainCfg.usdt.toLowerCase() !== USDT.toLowerCase() || onchainCfg.cngn.toLowerCase() !== CNGN.toLowerCase()) {
    throw new Error('deployed usdt/cngn mismatch');
  }

  let delegate;
  let delegateAgentId;
  for (let attempt = 1; attempt <= 5; attempt++) {
    [delegate, delegateAgentId] = await Promise.all([
      publicClient.readContract({ address: settlement, abi: SETTLEMENT_ABI_FRAGMENT, functionName: 'currentDelegate' }),
      publicClient.readContract({ address: settlement, abi: SETTLEMENT_ABI_FRAGMENT, functionName: 'delegateAgentId' }),
    ]);
    if (delegate.toLowerCase() === AGENT.toLowerCase() && delegateAgentId === BigInt(AGENT_ID)) break;
    if (attempt < 5) await new Promise((r) => setTimeout(r, 6000));
  }
  if (delegate.toLowerCase() !== AGENT.toLowerCase()) throw new Error(`currentDelegate() = ${delegate}, expected agent ${AGENT}`);
  if (delegateAgentId !== BigInt(AGENT_ID)) throw new Error(`delegateAgentId() = ${delegateAgentId}, expected ${AGENT_ID}`);

  const tagChecks = {};
  for (const [label, hash] of [['deploy', deployHash], ['setDelegateSource', setHash]]) {
    const decoded = await verifyTaggedTx(hash);
    tagChecks[label] = decoded ? decoded.codes : null;
    if (!decoded || !decoded.codes.includes(ASSIGNED_TAG)) {
      throw new Error(`tag check FAILED for ${label} tx ${hash}: decoded ${JSON.stringify(decoded)}`);
    }
  }

  out.config = onchainCfg;
  out.delegate = delegate;
  out.delegateAgentId = delegateAgentId.toString();
  out.tagChecks = tagChecks;
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(out, null, 2)}\n`);
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(`DEPLOY-SETTLEMENT FAILED: ${e && e.name ? e.name : 'Error'}: ${e && e.message}`);
  process.exit(1);
});
