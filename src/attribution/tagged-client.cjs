// ONE tagged wallet client for the Caspir mainnet flip.
//
// Every mainnet send in the flip goes through a client built here, and
// nowhere else: the ERC-8021 suffix is attached where the client is built
// (BUILDERS.md, "Recommended setup — tag every transaction once"), so no
// call site can forget it. Do NOT append a suffix at call sites, and do NOT
// build a second wallet client for mainnet sends (cast/forge paths are
// banned for the flip for exactly this reason).
//
// Codes (assigned first — decodeTag/verifyTx returns the first code):
//   ASSIGNED_TAG = 'celo_b836e07bbac8' — the Loops-assigned code Jason
//     supplied 2026-12-07. This is the code Loops credits; it MUST be in
//     every mainnet tx's suffix.
//   REPO_TAG = 'celo_b4f5e7ee7c29' — codeFromRepo('etvjay/caspir'),
//     verified by recomputation (node, 2026-12-07; same computation
//     reproduces celo_6da5a2dee2e2 for etvjay/scoped-celo). The public
//     repo etvjay/caspir exists (git ls-remote HEAD 6a0c2bd, 2026-12-07),
//     so the repo-derived code rides alongside the assigned code.
// Suffix layout: ERC-8021 Schema 0, comma-joined codes
//   [codes ASCII][length:1][schema 0x00][marker:16]
// — identical to the SDK's toDataSuffix (resources/loops/
// attribution-tags/sdk/src/index.ts: comma-joined, length byte caps at
// 255). Verified at load by round-tripping through the canonical
// decoder in tag.cjs; the module refuses to load if the layout is wrong.
//
// EXCEPTION (named, not silent): the Altana grant is relay-submitted —
// the relay builds and broadcasts the KeyStore txs, so they do NOT go
// through this client and the suffix may not survive. The grant leg
// records exactly which txs exist and whether the assigned code survived.
// Everything else (funding transfer, registration, verifier deployment,
// settlement deployment, close) goes through this client.
//
// Agent-wallet rule (Loops form, Jason 2026-12-07): the agent wallet
// 0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17 is the identity anchor the
// score ties to. It MUST stay the same for the whole event: no
// setAgentWallet on mainnet, no replacement test on mainnet.
'use strict';

const { createPublicClient, createWalletClient, http } = require('viem');
const { celo } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');
const { decodeAttributionTag, ERC8021_MARKER } = require('./tag.cjs');

const ASSIGNED_TAG = 'celo_b836e07bbac8';
const REPO_TAG = 'celo_b4f5e7ee7c29';
const CODES = [ASSIGNED_TAG, REPO_TAG];
const MAINNET_RPC = 'https://forno.celo.org';
const CHAIN_ID = 42220;
const AGENT_WALLET = '0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17';

function multiCodeSuffix(codes) {
  for (const c of codes) {
    if (typeof c !== 'string' || !/^[a-z0-9_]{1,32}$/.test(c)) {
      throw new Error(`tagged-client: invalid ERC-8021 code ${JSON.stringify(c)} (must match /^[a-z0-9_]{1,32}$/)`);
    }
  }
  const joined = codes.join(',');
  if (joined.length > 255) {
    throw new Error(`tagged-client: combined codes ${joined.length} bytes exceed the 255-byte length cap`);
  }
  const codeHex = Buffer.from(joined, 'ascii').toString('hex');
  return '0x' + codeHex + joined.length.toString(16).padStart(2, '0') + '00' + ERC8021_MARKER;
}

const DATA_SUFFIX = multiCodeSuffix(CODES);

// Load-time self-check: the suffix must round-trip through the canonical
// decoder to exactly the codes this client claims to tag.
const _selfCheck = decodeAttributionTag(`0x1234${DATA_SUFFIX.slice(2)}`);
if (!_selfCheck || _selfCheck.schema !== 0 || _selfCheck.codes.join(',') !== CODES.join(',')) {
  throw new Error(
    `tagged-client: suffix self-check failed — decoded ${JSON.stringify(_selfCheck)}, expected codes ${CODES.join(',')}`,
  );
}

function loadKeyHex(raw) {
  const k = String(raw).trim();
  return k.startsWith('0x') ? k : `0x${k}`;
}

// The ONE tagged client builder for the flip. privateKeyHex is the key
// material for the signer (lender or agent); the caller owns it and this
// module never prints, logs, or stores it.
function buildTaggedClient(privateKeyHex) {
  const account = privateKeyToAccount(loadKeyHex(privateKeyHex));
  const client = createWalletClient({
    account,
    chain: celo,
    transport: http(MAINNET_RPC, { timeout: 60000 }),
    dataSuffix: DATA_SUFFIX,
  });
  return client;
}

function mainnetPublicClient() {
  return createPublicClient({ chain: celo, transport: http(MAINNET_RPC, { timeout: 60000 }) });
}

// verifyTx equivalent (BUILDERS.md): read the tx input from mainnet and
// decode the Schema 0 suffix. Returns { schema: 0, codes } or null when
// the tx is unknown or untagged. Never throws for an unknown tx.
async function verifyTaggedTx(txHash) {
  const client = mainnetPublicClient();
  let tx;
  try {
    tx = await client.getTransaction({ hash: txHash });
  } catch (err) {
    if (err && err.name === 'TransactionNotFoundError') return null;
    throw err;
  }
  if (!tx || typeof tx.input !== 'string') return null;
  return decodeAttributionTag(tx.input);
}

module.exports = {
  ASSIGNED_TAG,
  REPO_TAG,
  CODES,
  DATA_SUFFIX,
  MAINNET_RPC,
  CHAIN_ID,
  AGENT_WALLET,
  multiCodeSuffix,
  buildTaggedClient,
  mainnetPublicClient,
  verifyTaggedTx,
};
