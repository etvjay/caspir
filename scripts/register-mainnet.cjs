// Mainnet ERC-8004 registration — Caspir flip, step (d).
//
// Mirrors src/identity/register.cjs (Sepolia flow) for Celo mainnet:
// fund the agent wallet from the lender, register FROM the agent wallet
// (register() sets agentWallet to the sender — the Loops form ties the
// score to that wallet, so it MUST be the agent address, never the
// lender), then setAgentURI to the updated agent.json and verify the
// readback exactly as on Sepolia.
//
// ALL sends go through the ONE tagged client in
// src/attribution/tagged-client.cjs (viem dataSuffix, multi-code
// [celo_b836e07bbac8, celo_b4f5e7ee7c29]). No cast/forge send path.
//
// Funding: the agent holds 0 mainnet CELO; the lender holds ~30.11.
// Registration gas is estimated live (register) + the fork figure for
// setAgentURI (223,030 gas — it cannot be estimated before the agentId
// is owned, it reverts "Not authorized"). Funding = max(0.25 CELO,
// estimated total x 1.5), capped at 0.5 CELO; above the cap the script
// stops and sends nothing. Unspent funding stays in the agent wallet
// (recoverable later by a plain transfer back to the lender).
//
// Agent-wallet rule: the agent wallet MUST stay the same for the whole
// event — no setAgentWallet on mainnet, no replacement test on mainnet.
//
// Keys are read from wallets/*.key at run time only and never printed,
// logged, or committed. Prints a JSON summary (hashes, blocks, costs,
// agentId, tag verification) and nothing else sensitive.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseEventLogs } = require('viem');
const {
  buildTaggedClient,
  mainnetPublicClient,
  verifyTaggedTx,
  ASSIGNED_TAG,
  MAINNET_RPC,
  CHAIN_ID,
  AGENT_WALLET,
} = require('../src/attribution/tagged-client.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const LENDER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'lender.key');
const AGENT_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'agent.key');
const AGENT_JSON_PATH = path.join(REPO_ROOT, 'src', 'identity', 'agent.json');
const STATE_PATH = path.join(REPO_ROOT, 'src', 'identity', '.registration-mainnet.json');

const REGISTRY = '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432';
const LENDER_ADDRESS = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78';
// Fork setAgentURI gas (same registry deployment family as mainnet):
// 223,030 gas. Used only for the funding estimate — the real setAgentURI
// gas is estimated live once the agentId is owned.
const SET_URI_GAS_ASSUMED = 223_030n;
const FUND_MIN = 250_000_000_000_000_000n; // 0.25 CELO
const FUND_MAX = 500_000_000_000_000_000n; // 0.5 CELO

const IDENTITY_REGISTRY_ABI = [
  { type: 'function', name: 'register', stateMutability: 'nonpayable',
    inputs: [{ name: 'agentURI', type: 'string' }], outputs: [{ name: 'agentId', type: 'uint256' }] },
  { type: 'function', name: 'setAgentURI', stateMutability: 'nonpayable',
    inputs: [{ name: 'agentId', type: 'uint256' }, { name: 'newURI', type: 'string' }], outputs: [] },
  { type: 'function', name: 'tokenURI', stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }], outputs: [{ name: '', type: 'string' }] },
  { type: 'function', name: 'ownerOf', stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }], outputs: [{ name: '', type: 'address' }] },
  { type: 'function', name: 'getAgentWallet', stateMutability: 'view',
    inputs: [{ name: 'agentId', type: 'uint256' }], outputs: [{ name: '', type: 'address' }] },
  { type: 'function', name: 'name', stateMutability: 'view', inputs: [], outputs: [{ name: '', type: 'string' }] },
  { type: 'event', name: 'Registered',
    inputs: [
      { name: 'agentId', type: 'uint256', indexed: true },
      { name: 'agentURI', type: 'string', indexed: false },
      { name: 'owner', type: 'address', indexed: true },
    ] },
];

function loadKey(p) {
  const raw = fs.readFileSync(p, 'utf8').trim();
  return raw.startsWith('0x') ? raw : `0x${raw}`;
}

function readAgentJson() {
  return JSON.parse(fs.readFileSync(AGENT_JSON_PATH, 'utf8'));
}

function publishedAgentJsonUrl() {
  const doc = readAgentJson();
  return `data:application/json;base64,${Buffer.from(JSON.stringify(doc)).toString('base64')}`;
}

function upsertRegistration(chainId, registry, agentId) {
  const doc = readAgentJson();
  doc.registrations = (doc.registrations || []).filter(
    (r) => !(r.chainId === chainId && r.registry.toLowerCase() === registry.toLowerCase()),
  );
  doc.registrations.push({ chainId, registry, agentId });
  fs.writeFileSync(AGENT_JSON_PATH, `${JSON.stringify(doc, null, 2)}\n`);
}

async function mainnetFees(client) {
  const block = await client.getBlock();
  const baseFee = block.baseFeePerGas;
  return {
    baseFee,
    maxFeePerGas: (baseFee * 125n) / 100n + 1_000_000_000n, // +25% + 1 gwei headroom (base fee moves)
    maxPriorityFeePerGas: 1_000_000_000n, // 1 gwei
  };
}

async function main() {
  const publicClient = mainnetPublicClient();
  const chainId = await publicClient.getChainId();
  if (chainId !== CHAIN_ID) throw new Error(`expected chainId ${CHAIN_ID}, got ${chainId} from ${MAINNET_RPC}`);

  // Pre-checks: registry code + name.
  const code = await publicClient.getCode({ address: REGISTRY });
  if (!code || code === '0x') throw new Error(`mainnet registry ${REGISTRY} has no code`);
  const name = await publicClient.readContract({ address: REGISTRY, abi: IDENTITY_REGISTRY_ABI, functionName: 'name' });
  if (name !== 'AgentIdentity') throw new Error(`mainnet registry name() = ${JSON.stringify(name)}, expected "AgentIdentity"`);

  const lenderClient = buildTaggedClient(loadKey(LENDER_KEY_PATH));
  const agentClient = buildTaggedClient(loadKey(AGENT_KEY_PATH));
  if (lenderClient.account.address.toLowerCase() !== LENDER_ADDRESS.toLowerCase()) {
    throw new Error('wallets/lender.key does not match the lender address');
  }
  if (agentClient.account.address.toLowerCase() !== AGENT_WALLET.toLowerCase()) {
    throw new Error('wallets/agent.key does not match the agent address');
  }
  const lenderBalance = await publicClient.getBalance({ address: LENDER_ADDRESS });
  const agentBalanceBefore = await publicClient.getBalance({ address: AGENT_WALLET });

  // Funding math: estimate register gas live (agent as sender, base URI);
  // setAgentURI gas is the fork figure x1.5 (cannot estimate pre-ownership).
  const baseDoc = readAgentJson();
  baseDoc.registrations = [];
  const baseUri = `data:application/json;base64,${Buffer.from(JSON.stringify(baseDoc)).toString('base64')}`;
  const fees = await mainnetFees(publicClient);
  const registerGas = await publicClient.estimateGas({
    account: AGENT_WALLET,
    address: REGISTRY,
    abi: IDENTITY_REGISTRY_ABI,
    functionName: 'register',
    args: [baseUri],
  });
  const setUriGasEst = (SET_URI_GAS_ASSUMED * 150n) / 100n;
  const estimatedTotal = (registerGas + setUriGasEst) * fees.maxFeePerGas;
  let funding = estimatedTotal * 150n / 100n;
  if (funding < FUND_MIN) funding = FUND_MIN;
  if (funding > FUND_MAX) {
    throw new Error(
      `mainnet registration funding ${funding} wei exceeds the 0.5 CELO cap ` +
      `(register gas ${registerGas}, baseFee ${fees.baseFee}). No tx sent.`,
    );
  }
  if (funding > lenderBalance) {
    throw new Error(`lender balance ${lenderBalance} wei cannot cover funding ${funding} wei. No tx sent.`);
  }

  // Step 0: fund the agent from the lender (tagged client).
  const fundHash = await lenderClient.sendTransaction({ to: AGENT_WALLET, value: funding });
  const fundReceipt = await publicClient.waitForTransactionReceipt({ hash: fundHash });
  if (fundReceipt.status !== 'success') throw new Error(`funding tx ${fundHash} reverted`);
  const agentBalanceAfterFund = await publicClient.getBalance({ address: AGENT_WALLET });
  const fundCost = fundReceipt.gasUsed * (fundReceipt.effectiveGasPrice || 0n);

  // Step 1: register FROM the agent wallet (tagged client).
  const txHash = await agentClient.writeContract({
    address: REGISTRY,
    abi: IDENTITY_REGISTRY_ABI,
    functionName: 'register',
    args: [baseUri],
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') throw new Error(`register() tx ${txHash} reverted`);
  const registered = parseEventLogs({ abi: IDENTITY_REGISTRY_ABI, eventName: 'Registered', logs: receipt.logs });
  if (registered.length !== 1) throw new Error(`expected exactly 1 Registered event in ${txHash}, got ${registered.length}`);
  const agentId = Number(registered[0].args.agentId);
  const registerCost = receipt.gasUsed * (receipt.effectiveGasPrice || 0n);

  // Step 2: update agent.json with the mainnet entry, then point the
  // registry at the updated file.
  upsertRegistration(CHAIN_ID, REGISTRY, agentId);
  const agentURI = publishedAgentJsonUrl();
  const fees2 = await mainnetFees(publicClient);
  const setUriGas = await publicClient.estimateGas({
    account: AGENT_WALLET,
    address: REGISTRY,
    abi: IDENTITY_REGISTRY_ABI,
    functionName: 'setAgentURI',
    args: [BigInt(agentId), agentURI],
  });
  const setUriCostEst = setUriGas * fees2.maxFeePerGas;
  const agentBalanceNow = await publicClient.getBalance({ address: AGENT_WALLET });
  if (setUriCostEst > agentBalanceNow) {
    throw new Error(
      `setAgentURI() unaffordable after register: estimated ${setUriGas} gas x ${fees2.maxFeePerGas} wei = ${setUriCostEst} wei, ` +
      `agent balance ${agentBalanceNow} wei. Registration agentId ${agentId} LANDED with the base URI; re-run to point it at the updated file once funded.`,
    );
  }
  const setHash = await agentClient.writeContract({
    address: REGISTRY,
    abi: IDENTITY_REGISTRY_ABI,
    functionName: 'setAgentURI',
    args: [BigInt(agentId), agentURI],
    maxFeePerGas: fees2.maxFeePerGas,
    maxPriorityFeePerGas: fees2.maxPriorityFeePerGas,
  });
  const setReceipt = await publicClient.waitForTransactionReceipt({ hash: setHash });
  if (setReceipt.status !== 'success') throw new Error(`setAgentURI() tx ${setHash} reverted`);
  const setUriCost = setReceipt.gasUsed * (setReceipt.effectiveGasPrice || 0n);

  // Persist state BEFORE verification: the tx hashes must never be lost
  // again if a later readback fails (2026-12-07: step 3 threw on a stale
  // Forno read and the hashes had to be recovered by scanning blocks).
  const result = {
    agentId,
    registry: REGISTRY,
    chainId: CHAIN_ID,
    fundingTxHash: fundHash,
    fundingBlock: Number(fundReceipt.blockNumber),
    fundingWei: funding.toString(),
    fundingTxCostWei: fundCost.toString(),
    txHash,
    registerBlock: Number(receipt.blockNumber),
    registerGasUsed: receipt.gasUsed.toString(),
    registerCostWei: registerCost.toString(),
    setAgentUriTxHash: setHash,
    setAgentUriBlock: Number(setReceipt.blockNumber),
    setAgentUriGasUsed: setReceipt.gasUsed.toString(),
    setAgentUriCostWei: setUriCost.toString(),
    totalRegistrationCostWei: (fundCost + registerCost + setUriCost).toString(),
    agentBalanceBeforeWei: agentBalanceBefore.toString(),
    agentBalanceAfterWei: agentBalanceAfterFund.toString(),
    lenderBalanceBeforeWei: lenderBalance.toString(),
    agentURI,
    readback: null, // filled below
    tagChecks: null, // filled below
    assignedTag: ASSIGNED_TAG,
  };
  fs.writeFileSync(STATE_PATH, `${JSON.stringify(result, null, 2)}\n`);

  // Step 3: verify the on-chain entry matches the published file exactly.
  // Bounded retry: Forno is load-balanced and a read immediately after the
  // receipt can hit a lagging node returning the pre-setAgentURI value
  // (observed 2026-12-07 for agentId 10324 — the state was correct, the
  // first read was stale). Re-read up to 5 times, 6 s apart.
  let onchainURI;
  let owner;
  let agentWallet;
  let readbackAttempts = 0;
  for (let attempt = 1; attempt <= 5; attempt++) {
    readbackAttempts = attempt;
    [onchainURI, owner, agentWallet] = await Promise.all([
      publicClient.readContract({ address: REGISTRY, abi: IDENTITY_REGISTRY_ABI, functionName: 'tokenURI', args: [BigInt(agentId)] }),
      publicClient.readContract({ address: REGISTRY, abi: IDENTITY_REGISTRY_ABI, functionName: 'ownerOf', args: [BigInt(agentId)] }),
      publicClient.readContract({ address: REGISTRY, abi: IDENTITY_REGISTRY_ABI, functionName: 'getAgentWallet', args: [BigInt(agentId)] }),
    ]);
    if (onchainURI === agentURI) break;
    if (attempt < 5) await new Promise((r) => setTimeout(r, 6000));
  }
  if (onchainURI !== agentURI) throw new Error(`on-chain agentURI mismatch after setAgentURI for agentId ${agentId} (after ${readbackAttempts} reads)`);
  if (owner.toLowerCase() !== AGENT_WALLET.toLowerCase()) throw new Error(`ownerOf(${agentId}) = ${owner}, expected agent wallet`);
  if (agentWallet.toLowerCase() !== AGENT_WALLET.toLowerCase()) throw new Error(`getAgentWallet(${agentId}) = ${agentWallet}, expected agent wallet`);

  // Step 4: verify the assigned tag is on-chain in each sent tx.
  const tagChecks = {};
  for (const [label, hash] of [['funding', fundHash], ['register', txHash], ['setAgentURI', setHash]]) {
    const decoded = await verifyTaggedTx(hash);
    tagChecks[label] = decoded ? decoded.codes : null;
    if (!decoded || !decoded.codes.includes(ASSIGNED_TAG)) {
      throw new Error(`tag check FAILED for ${label} tx ${hash}: decoded ${JSON.stringify(decoded)}, assigned ${ASSIGNED_TAG} missing`);
    }
  }

  const agentBalanceAfter = await publicClient.getBalance({ address: AGENT_WALLET });
  result.readback = { owner, agentWallet, tokenUriMatchesDisk: onchainURI === agentURI, readbackAttempts };
  result.tagChecks = tagChecks;
  result.agentBalanceAfterWei = agentBalanceAfter.toString();
  fs.writeFileSync(STATE_PATH, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
}

main().catch((e) => {
  console.error(`REGISTER-MAINNET FAILED: ${e && e.name ? e.name : 'Error'}: ${e && e.message}`);
  process.exit(1);
});
