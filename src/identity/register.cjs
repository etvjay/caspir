// ERC-8004 registration — Phase 2, Task 2.1.
//
// registerAgent(rpcUrl) registers the Scoped agent on the ERC-8004 Identity
// Registry on an Anvil fork of Celo mainnet or on Celo Sepolia, and points
// the entry at agent.json.
//
// agentURI is a `data:` URI: there is no public entry repo yet, so no public
// HTTPS URL exists to publish agent.json at (see REGISTRATION.md). The flow
// follows the Celo ERC-8004 docs: publish the file without `registrations`,
// register, then update the file with the returned agentId and call
// setAgentURI() to point the registry at the updated file.
//
// SAFETY: registerAgent() allows exactly two rpcUrls — a local fork
// (127.0.0.1 / localhost) and the Celo Sepolia drpc URL. It refuses
// mainnet and every other URL with an explicit error: mainnet registration
// needs Jason's explicit approval for that exact tx. The agent private key
// is read from wallets/agent.key (chmod 600, gitignored) and is never
// printed, logged, or written to any committed file.
//
// Fork funding: the agent key holds 0 CELO on the fork (it is unfunded on
// mainnet). When the balance is too low to pay gas, registerAgent() funds
// it with 1 ETH from Anvil's default test account 0 — the well-known public
// Anvil/Hardhat test key, usable only on a local fork, never a secret.
// Fork txs only; no real funds move.
//
// Sepolia funding: the agent key holds exactly 1 Sepolia CELO (verified
// 2026-12-07 ~04:53 WAT). No funding from anywhere else: before each Sepolia
// tx the gas is estimated and the cost checked against the live balance —
// if it does not fit, registerAgent() stops with the exact shortfall and
// sends nothing. Sepolia base fee is pinned at 50 gwei (0xba43b7400,
// verified across 100 blocks on drpc and Forno); the GasPriceOracle and
// both receipts report an L1 data fee of 0, so the whole flow cost
// 0.04882 CELO (register 661,558 gas + setAgentURI 314,861 gas at
// 50.001 gwei). NOTE: viem's default fee estimator returns maxFeePerGas
// 60 gwei on Celo Sepolia — above the 50 gwei base fee, so a default-fee
// tx would land but overpay; Sepolia sends therefore set maxFeePerGas
// explicitly from the latest block's baseFeePerGas. NOTE 2: estimating
// setAgentURI before the agent owns the agentId reverts ("Not authorized")
// and surfaces as a spurious "insufficient funds, want 1.5 CELO" from the
// node — that figure is the 30M block-gas-limit cap x 50 gwei, an
// estimation artefact, not the real cost; only estimate setAgentURI once
// the agentId is owned.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createPublicClient, createWalletClient, http, parseEventLogs } = require('viem');
const { celo, celoSepolia } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');

// ERC-8004 Identity Registry, Celo mainnet deployment (chain 42220).
const IDENTITY_REGISTRY = '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432';

// ERC-8004 Identity Registry, Celo Sepolia (chain 11142220). Resolved
// 2026-12-07 ~05:00 WAT: eth_getCode returns code AND name() returns
// "AgentIdentity" (symbol "AGENT"). The other candidate,
// 0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379, returns name()
// "Self Agent ID" — it is the SelfAgentRegistry, NOT the ERC-8004 registry.
const SEPOLIA_IDENTITY_REGISTRY = '0x8004A818BFB912233c491871b3d84c89A494BD9e';
const SEPOLIA_RPC = 'https://celo-sepolia.drpc.org';
const SEPOLIA_CHAIN_ID = 11142220;

// Agent signing key (Self Agent ID registration + Altana session key).
const AGENT_ADDRESS = '0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17';
const AGENT_KEY_PATH = path.join(__dirname, '..', '..', 'wallets', 'agent.key');
const AGENT_JSON_PATH = path.join(__dirname, 'agent.json');
const STATE_PATH = path.join(__dirname, '.registration.json');
const SEPOLIA_STATE_PATH = path.join(__dirname, '.registration-sepolia.json');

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

// Resolve the network for an rpcUrl. Throws for anything that is not the
// local fork or the Celo Sepolia drpc URL — mainnet included.
function networkConfig(rpcUrl) {
  if (isLocalRpc(rpcUrl)) {
    return {
      label: 'fork',
      chain: celo,
      chainId: 42220,
      registry: IDENTITY_REGISTRY,
      statePath: STATE_PATH,
    };
  }
  if (rpcUrl === SEPOLIA_RPC) {
    return {
      label: 'sepolia',
      chain: celoSepolia,
      chainId: SEPOLIA_CHAIN_ID,
      registry: SEPOLIA_IDENTITY_REGISTRY,
      statePath: SEPOLIA_STATE_PATH,
    };
  }
  throw new Error(
    `registerAgent refuses rpcUrl ${rpcUrl}: only the local fork and Celo Sepolia (${SEPOLIA_RPC}) are allowed. ` +
      'Mainnet registration needs Jason\'s explicit approval for that exact tx.',
  );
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
  const { chain } = networkConfig(rpcUrl);
  return createPublicClient({ chain, transport: http(rpcUrl, { timeout: 60000 }) });
}

async function readIdentityRegistry(rpcUrl, agentId) {
  const { registry } = networkConfig(rpcUrl);
  const client = publicClient(rpcUrl);
  const id = BigInt(agentId);
  const [agentURI, owner, agentWallet] = await Promise.all([
    client.readContract({ address: registry, abi: IDENTITY_REGISTRY_ABI, functionName: 'tokenURI', args: [id] }),
    client.readContract({ address: registry, abi: IDENTITY_REGISTRY_ABI, functionName: 'ownerOf', args: [id] }),
    client.readContract({ address: registry, abi: IDENTITY_REGISTRY_ABI, functionName: 'getAgentWallet', args: [id] }),
  ]);
  return { agentId: Number(id), agentURI, owner, agentWallet };
}

function readState(statePath) {
  try {
    return JSON.parse(fs.readFileSync(statePath, 'utf8'));
  } catch {
    return null;
  }
}

// A read that reverts on-chain proves the recorded token does not exist:
// the ERC-8004 registry is an ERC-721, and ownerOf/tokenURI revert for a
// nonexistent tokenId (revert signature 0x7e273289,
// ERC721NonexistentToken). viem surfaces that as a
// ContractFunctionExecutionError whose cause is a
// ContractFunctionRevertedError — walk the cause chain, because the outer
// error's own name is ContractFunctionExecutionError. A transport/RPC
// failure (HttpRequestError, TimeoutError, ...) has no such cause and
// proves nothing.
function isTokenAbsentError(err) {
  let cur = err;
  while (cur) {
    if (cur.name === 'ContractFunctionRevertedError') return true;
    cur = cur.cause;
  }
  return false;
}

// Decide what a recorded registration means, given a read function
// (injected so tests can stub the read without sending a live tx).
// Returns { outcome: 'current', onchain } when the recorded token exists
// and belongs to the agent, or { outcome: 'absent' } when the read PROVES
// the token absent (on-chain revert) or owned by someone else. Any other
// read error is rethrown: on Sepolia a transient drpc failure must never
// fall through to a fresh register(), which would mint a second agentId
// (~0.033 CELO) and orphan the recorded one.
async function checkRecordedRegistration(readFn, agentId) {
  let onchain;
  try {
    onchain = await readFn(agentId);
  } catch (err) {
    if (isTokenAbsentError(err)) return { outcome: 'absent' };
    throw err;
  }
  if (
    onchain.owner.toLowerCase() !== AGENT_ADDRESS.toLowerCase() ||
    onchain.agentWallet.toLowerCase() !== AGENT_ADDRESS.toLowerCase()
  ) {
    return { outcome: 'absent' };
  }
  return { outcome: 'current', onchain };
}

// Upsert the registration for this network into agent.json, keeping the
// other networks' entries. Appending a Sepolia entry changes the published
// file, which makes the fork entry's on-chain URI stale — the fork leg is
// re-pointed (setAgentURI, no new mint) by registerAgent's idempotency
// path below, never by re-registering.
function upsertRegistration(chainId, registry, agentId) {
  const doc = readAgentJson();
  doc.registrations = (doc.registrations || []).filter(
    (r) => !(r.chainId === chainId && r.registry.toLowerCase() === registry.toLowerCase()),
  );
  doc.registrations.push({ chainId, registry, agentId });
  fs.writeFileSync(AGENT_JSON_PATH, `${JSON.stringify(doc, null, 2)}\n`);
}

// Sepolia fee fields, set explicitly: viem's default estimator returns
// maxFeePerGas 60 gwei on Celo Sepolia, above the 50 gwei base fee, so a
// default-fee tx would land but overpay ~20%. Returns
// { maxFeePerGas, maxPriorityFeePerGas } and the base fee for cost checks.
async function sepoliaFees(client) {
  const block = await client.getBlock();
  const baseFee = block.baseFeePerGas;
  return {
    baseFee,
    maxFeePerGas: baseFee + 10_000_000n, // 0.01 gwei headroom over base fee
    maxPriorityFeePerGas: 1_000_000n, // 0.001 gwei, matches viem's default
  };
}

async function setAgentURI(client, wallet, config, agentId, agentURI) {
  const args = {
    address: config.registry,
    abi: IDENTITY_REGISTRY_ABI,
    functionName: 'setAgentURI',
    args: [BigInt(agentId), agentURI],
  };
  if (config.label === 'sepolia') {
    const fees = await sepoliaFees(client);
    args.maxFeePerGas = fees.maxFeePerGas;
    args.maxPriorityFeePerGas = fees.maxPriorityFeePerGas;
  }
  const hash = await wallet.writeContract(args);
  const receipt = await client.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') {
    throw new Error(`setAgentURI() tx ${hash} reverted on ${config.label}`);
  }
  return { hash, receipt };
}

// Register the agent on the fork's or Sepolia's Identity Registry.
// Returns { agentId, txHash, setAgentUriTxHash, agentURI, chainId, registry }.
// Idempotent: if a previous registration is recorded and the on-chain
// entry still belongs to the agent, it is kept — re-pointed with
// setAgentURI() when the published file changed (e.g. the other network's
// entry was appended), never re-minted. Re-running the suite must not mint
// a new agentId every time. Only when no usable recorded registration
// exists is a fresh register() sent.
async function registerAgent(rpcUrl) {
  const config = networkConfig(rpcUrl);
  const client = publicClient(rpcUrl);
  const chainId = await client.getChainId();
  if (chainId !== config.chainId) {
    throw new Error(`registerAgent expects chainId ${config.chainId}, got ${chainId} from ${rpcUrl}`);
  }

  const account = privateKeyToAccount(loadAgentKey());
  if (account.address.toLowerCase() !== AGENT_ADDRESS.toLowerCase()) {
    throw new Error(`wallets/agent.key does not match AGENT_ADDRESS ${AGENT_ADDRESS}`);
  }
  const wallet = createWalletClient({ account, chain: config.chain, transport: http(rpcUrl, { timeout: 60000 }) });

  // Idempotency: a recorded registration that still belongs to the agent
  // on-chain is the current registration. If the published file changed
  // since (other network's entry appended), re-point it with setAgentURI
  // instead of minting a new token.
  const state = readState(config.statePath);
  if (state && state.agentId !== undefined) {
    // Stale state (e.g. Anvil restarted on a fresh fork) reverts on the
    // read — only then do we fall through to re-register below. A failed
    // re-point must NOT fall through: it would mint a second agentId.
    // Any other read error (RPC down, timeout) throws and sends nothing.
    const { outcome, onchain } = await checkRecordedRegistration(
      (id) => readIdentityRegistry(rpcUrl, id),
      state.agentId,
    );
    if (outcome === 'current') {
      if (onchain.agentURI === publishedAgentJsonUrl()) {
        return state;
      }
      const agentURI = publishedAgentJsonUrl();
      if (config.label === 'sepolia') {
        // Affordability gate for the re-point setAgentURI (same gate as
        // the fresh-register path below): estimate first, and stop with
        // the exact shortfall instead of sending a tx the balance
        // cannot pay for.
        const fees = await sepoliaFees(client);
        const gas = await client.estimateGas({
          account,
          address: config.registry,
          abi: IDENTITY_REGISTRY_ABI,
          functionName: 'setAgentURI',
          args: [BigInt(state.agentId), agentURI],
        });
        const cost = gas * fees.maxFeePerGas;
        const balance = await client.getBalance({ address: account.address });
        if (cost > balance) {
          throw new Error(
            `Sepolia setAgentURI() (re-point) unaffordable: estimated ${gas} gas x ${fees.maxFeePerGas} wei = ${cost} wei, ` +
              `balance ${balance} wei, shortfall ${cost - balance} wei. No tx sent.`,
          );
        }
      }
      const { hash, receipt } = await setAgentURI(client, wallet, config, state.agentId, agentURI);
      const updated = {
        ...state,
        agentURI,
        setAgentUriTxHash: hash,
        setAgentUriBlock: Number(receipt.blockNumber),
      };
      fs.writeFileSync(config.statePath, `${JSON.stringify(updated, null, 2)}\n`);
      return updated;
    }
  }

  // Fork funding: the agent key is unfunded on mainnet, hence 0 on the
  // fork. Top it up from Anvil test account 0 (local fork only, no real funds).
  if (config.label === 'fork') {
    const balance = await client.getBalance({ address: account.address });
    if (balance < 10n ** 16n) {
      const funder = privateKeyToAccount(ANVIL_ACCOUNT_0_KEY);
      const funderWallet = createWalletClient({ account: funder, chain: config.chain, transport: http(rpcUrl) });
      const fundHash = await funderWallet.sendTransaction({
        to: account.address,
        value: 10n ** 18n, // 1 ETH (fork only)
      });
      await client.waitForTransactionReceipt({ hash: fundHash });
    }
  }

  // Step 1: register with the agent.json as published now (no registrations
  // yet — the agentId is only known once the tx is mined).
  const baseDoc = readAgentJson();
  baseDoc.registrations = [];
  const baseUri = `data:application/json;base64,${Buffer.from(JSON.stringify(baseDoc)).toString('base64')}`;
  let registerArgs = {
    address: config.registry,
    abi: IDENTITY_REGISTRY_ABI,
    functionName: 'register',
    args: [baseUri],
  };
  if (config.label === 'sepolia') {
    // Affordability gate (Sepolia only): estimate first, and stop with the
    // exact shortfall instead of sending a tx the balance cannot pay for.
    // L1 data fee is 0 on Celo Sepolia (GasPriceOracle getL1Fee), so the
    // L2 gas cost is the whole cost.
    const fees = await sepoliaFees(client);
    const gas = await client.estimateGas({
      account,
      address: config.registry,
      abi: IDENTITY_REGISTRY_ABI,
      functionName: 'register',
      args: [baseUri],
    });
    const cost = gas * fees.maxFeePerGas;
    const balance = await client.getBalance({ address: account.address });
    if (cost > balance) {
      throw new Error(
        `Sepolia register() unaffordable: estimated ${gas} gas x ${fees.maxFeePerGas} wei = ${cost} wei, ` +
          `balance ${balance} wei, shortfall ${cost - balance} wei. No tx sent.`,
      );
    }
    registerArgs.maxFeePerGas = fees.maxFeePerGas;
    registerArgs.maxPriorityFeePerGas = fees.maxPriorityFeePerGas;
  }
  const txHash = await wallet.writeContract(registerArgs);
  const receipt = await client.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') {
    throw new Error(`register() tx ${txHash} reverted on ${config.label}`);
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

  // Step 2: update agent.json with the registration (keeping the other
  // network's entry), then point the registry at the updated file (the URI
  // changes because the file does).
  upsertRegistration(config.chainId, config.registry, agentId);
  const agentURI = publishedAgentJsonUrl();
  if (config.label === 'sepolia') {
    // Affordability gate for setAgentURI, now that the agentId is owned
    // (estimating before this point reverts "Not authorized" and surfaces
    // as a spurious "insufficient funds, want 1.5 CELO" — see header).
    const fees = await sepoliaFees(client);
    const gas = await client.estimateGas({
      account,
      address: config.registry,
      abi: IDENTITY_REGISTRY_ABI,
      functionName: 'setAgentURI',
      args: [BigInt(agentId), agentURI],
    });
    const cost = gas * fees.maxFeePerGas;
    const balance = await client.getBalance({ address: account.address });
    if (cost > balance) {
      throw new Error(
        `Sepolia setAgentURI() unaffordable after register: estimated ${gas} gas x ${fees.maxFeePerGas} wei = ${cost} wei, ` +
          `balance ${balance} wei, shortfall ${cost - balance} wei. ` +
          `Registration agentId ${agentId} LANDED with the base URI; re-run to point it at the updated file once funded.`,
      );
    }
  }
  const { hash: setAgentUriTxHash, receipt: setReceipt } = await setAgentURI(
    client, wallet, config, agentId, agentURI,
  );

  // Step 3: verify the on-chain entry matches the published file exactly.
  const onchain = await readIdentityRegistry(rpcUrl, agentId);
  if (onchain.agentURI !== agentURI) {
    throw new Error(`on-chain agentURI mismatch after setAgentURI for agentId ${agentId}`);
  }

  const result = {
    agentId,
    txHash,
    registerBlock: Number(receipt.blockNumber),
    registerGasUsed: receipt.gasUsed.toString(),
    setAgentUriTxHash,
    setAgentUriBlock: Number(setReceipt.blockNumber),
    setAgentUriGasUsed: setReceipt.gasUsed.toString(),
    agentURI,
    chainId: config.chainId,
    registry: config.registry,
  };
  fs.writeFileSync(config.statePath, `${JSON.stringify(result, null, 2)}\n`);
  return result;
}

module.exports = {
  IDENTITY_REGISTRY,
  SEPOLIA_IDENTITY_REGISTRY,
  SEPOLIA_RPC,
  SEPOLIA_CHAIN_ID,
  AGENT_ADDRESS,
  registerAgent,
  readIdentityRegistry,
  publishedAgentJsonUrl,
  checkRecordedRegistration,
};
