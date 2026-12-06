// ERC-8004 registration, fork-first — Phase 2, Task 2.1.
//
// registerAgent(rpcUrl) registers the Scoped agent on the ERC-8004 Identity
// Registry (Celo mainnet deployment, 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432)
// on an Anvil fork of Celo mainnet, and points the entry at agent.json.
//
// agentURI is a `data:` URI: there is no public entry repo yet, so no public
// HTTPS URL exists to publish agent.json at (see REGISTRATION.md). The flow
// follows the Celo ERC-8004 docs: publish the file without `registrations`,
// register, then update the file with the returned agentId and call
// setAgentURI() to point the registry at the updated file.
//
// SAFETY: registerAgent() refuses any rpcUrl that is not a local fork
// (127.0.0.1 / localhost). Mainnet registration needs Jason's explicit
// approval for that exact tx; Sepolia is BLOCKED (agent key unfunded,
// Ruling 12) — do not point this at a live network. The agent private key
// is read from wallets/agent.key (chmod 600, gitignored) and is never
// printed, logged, or written to any committed file.
//
// Fork funding: the agent key holds 0 CELO on the fork (it is unfunded on
// mainnet). When the balance is too low to pay gas, registerAgent() funds
// it with 1 ETH from Anvil's default test account 0 — the well-known public
// Anvil/Hardhat test key, usable only on a local fork, never a secret.
// Fork txs only; no real funds move.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createPublicClient, createWalletClient, http, parseEventLogs } = require('viem');
const { celo } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');

// ERC-8004 Identity Registry, Celo mainnet (chain 42220).
// Sepolia registry 0x8004A818BFB912233c491871b3d84c89A494BD9e — NOT used here:
// Sepolia is BLOCKED (Ruling 12).
const IDENTITY_REGISTRY = '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432';

// Agent signing key (Self Agent ID registration + Altana session key).
const AGENT_ADDRESS = '0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17';
const AGENT_KEY_PATH = path.join(__dirname, '..', '..', 'wallets', 'agent.key');
const AGENT_JSON_PATH = path.join(__dirname, 'agent.json');
const STATE_PATH = path.join(__dirname, '.registration.json');

// Anvil default test account 0 — well-known PUBLIC test key (Hardhat/Anvil
// default), used only to fund the agent key on a local fork. Not a secret;
// never usable on a live network (it holds no mainnet funds).
const ANVIL_ACCOUNT_0_KEY = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';

const IDENTITY_REGISTRY_ABI = [
  {
    type: 'function',
    name: 'register',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'agentURI', type: 'string' }],
    outputs: [{ name: 'agentId', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'setAgentURI',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'agentId', type: 'uint256' },
      { name: 'newURI', type: 'string' },
    ],
    outputs: [],
  },
  {
    type: 'function',
    name: 'tokenURI',
    stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    outputs: [{ name: '', type: 'string' }],
  },
  {
    type: 'function',
    name: 'ownerOf',
    stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'function',
    name: 'getAgentWallet',
    stateMutability: 'view',
    inputs: [{ name: 'agentId', type: 'uint256' }],
    outputs: [{ name: '', type: 'address' }],
  },
  {
    type: 'event',
    name: 'Registered',
    inputs: [
      { name: 'agentId', type: 'uint256', indexed: true },
      { name: 'agentURI', type: 'string', indexed: false },
      { name: 'owner', type: 'address', indexed: true },
    ],
  },
];

function isLocalRpc(rpcUrl) {
  try {
    const u = new URL(rpcUrl);
    return u.hostname === '127.0.0.1' || u.hostname === 'localhost';
  } catch {
    return false;
  }
}

function loadAgentKey() {
  const raw = fs.readFileSync(AGENT_KEY_PATH, 'utf8').trim();
  return raw.startsWith('0x') ? raw : `0x${raw}`;
}

function readAgentJson() {
  return JSON.parse(fs.readFileSync(AGENT_JSON_PATH, 'utf8'));
}

// The published agent.json URL. With no public entry repo yet this is a
// data: URI (base64) of the file as it currently sits on disk.
function publishedAgentJsonUrl() {
  const doc = readAgentJson();
  return `data:application/json;base64,${Buffer.from(JSON.stringify(doc)).toString('base64')}`;
}

function publicClient(rpcUrl) {
  return createPublicClient({ chain: celo, transport: http(rpcUrl) });
}

async function readIdentityRegistry(rpcUrl, agentId) {
  const client = publicClient(rpcUrl);
  const id = BigInt(agentId);
  const [agentURI, owner, agentWallet] = await Promise.all([
    client.readContract({ address: IDENTITY_REGISTRY, abi: IDENTITY_REGISTRY_ABI, functionName: 'tokenURI', args: [id] }),
    client.readContract({ address: IDENTITY_REGISTRY, abi: IDENTITY_REGISTRY_ABI, functionName: 'ownerOf', args: [id] }),
    client.readContract({ address: IDENTITY_REGISTRY, abi: IDENTITY_REGISTRY_ABI, functionName: 'getAgentWallet', args: [id] }),
  ]);
  return { agentId: Number(id), agentURI, owner, agentWallet };
}

function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  } catch {
    return null;
  }
}

// Register the agent on the fork's Identity Registry.
// Returns { agentId, txHash, setAgentUriTxHash, agentURI }.
// Idempotent: if a previous registration is recorded in .registration.json
// and the on-chain entry still matches the agent.json on disk, it is
// returned without sending another tx (re-running the suite must not mint
// a new agentId every time).
async function registerAgent(rpcUrl) {
  if (!isLocalRpc(rpcUrl)) {
    throw new Error(
      `registerAgent refuses non-local rpcUrl ${rpcUrl}: fork-first only. ` +
        'Mainnet registration needs Jason\'s explicit approval for that exact tx; Sepolia is BLOCKED (Ruling 12).',
    );
  }
  const client = publicClient(rpcUrl);
  const chainId = await client.getChainId();
  if (chainId !== 42220) {
    throw new Error(`registerAgent expects chainId 42220, got ${chainId} from ${rpcUrl}`);
  }

  // Idempotency: a recorded registration whose on-chain URI still matches
  // the agent.json on disk is the current registration.
  const state = readState();
  if (state && state.agentId !== undefined && state.agentURI) {
    try {
      const onchain = await readIdentityRegistry(rpcUrl, state.agentId);
      if (onchain.agentURI === state.agentURI && onchain.agentURI === publishedAgentJsonUrl()) {
        return state;
      }
    } catch {
      // Stale state (e.g. Anvil restarted on a fresh fork) — re-register below.
    }
  }

  const account = privateKeyToAccount(loadAgentKey());
  if (account.address.toLowerCase() !== AGENT_ADDRESS.toLowerCase()) {
    throw new Error(`wallets/agent.key does not match AGENT_ADDRESS ${AGENT_ADDRESS}`);
  }
  const wallet = createWalletClient({ account, chain: celo, transport: http(rpcUrl) });

  // Fork funding: the agent key is unfunded on mainnet, hence 0 on the
  // fork. Top it up from Anvil test account 0 (local fork only, no real funds).
  const balance = await client.getBalance({ address: account.address });
  if (balance < 10n ** 16n) {
    const funder = privateKeyToAccount(ANVIL_ACCOUNT_0_KEY);
    const funderWallet = createWalletClient({ account: funder, chain: celo, transport: http(rpcUrl) });
    const fundHash = await funderWallet.sendTransaction({
      to: account.address,
      value: 10n ** 18n, // 1 ETH (fork only)
    });
    await client.waitForTransactionReceipt({ hash: fundHash });
  }

  // Step 1: register with the agent.json as published now (no registrations
  // yet — the agentId is only known once the tx is mined).
  const baseDoc = readAgentJson();
  baseDoc.registrations = [];
  const baseUri = `data:application/json;base64,${Buffer.from(JSON.stringify(baseDoc)).toString('base64')}`;
  const txHash = await wallet.writeContract({
    address: IDENTITY_REGISTRY,
    abi: IDENTITY_REGISTRY_ABI,
    functionName: 'register',
    args: [baseUri],
  });
  const receipt = await client.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') {
    throw new Error(`register() tx ${txHash} reverted on the fork`);
  }
  const registered = parseEventLogs({
    abi: IDENTITY_REGISTRY_ABI,
    eventName: 'Registered',
    logs: receipt.logs,
  });
  if (registered.length !== 1) {
    throw new Error(`expected exactly 1 Registered event in ${txHash}, got ${registered.length}`);
  }
  const agentId = Number(registered[0].args.agentId);

  // Step 2: update agent.json with the registration, then point the
  // registry at the updated file (the URI changes because the file does).
  const finalDoc = readAgentJson();
  finalDoc.registrations = [{ chainId: 42220, registry: IDENTITY_REGISTRY, agentId }];
  fs.writeFileSync(AGENT_JSON_PATH, `${JSON.stringify(finalDoc, null, 2)}\n`);
  const agentURI = publishedAgentJsonUrl();
  const setAgentUriTxHash = await wallet.writeContract({
    address: IDENTITY_REGISTRY,
    abi: IDENTITY_REGISTRY_ABI,
    functionName: 'setAgentURI',
    args: [BigInt(agentId), agentURI],
  });
  const setReceipt = await client.waitForTransactionReceipt({ hash: setAgentUriTxHash });
  if (setReceipt.status !== 'success') {
    throw new Error(`setAgentURI() tx ${setAgentUriTxHash} reverted on the fork`);
  }

  // Step 3: verify the on-chain entry matches the published file exactly.
  const onchain = await readIdentityRegistry(rpcUrl, agentId);
  if (onchain.agentURI !== agentURI) {
    throw new Error(`on-chain agentURI mismatch after setAgentURI for agentId ${agentId}`);
  }

  const result = { agentId, txHash, setAgentUriTxHash, agentURI };
  fs.writeFileSync(STATE_PATH, `${JSON.stringify(result, null, 2)}\n`);
  return result;
}

module.exports = {
  IDENTITY_REGISTRY,
  AGENT_ADDRESS,
  registerAgent,
  readIdentityRegistry,
  publishedAgentJsonUrl,
};
