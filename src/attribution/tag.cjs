// ERC-8021 attribution tagging — Phase 4, Task 4.3.
//
// CANONICAL tag helper for the Scoped-on-Celo build. Single source of truth:
// src/payout/textile.cjs (Task 4.2) re-exports these functions — do NOT create
// a second implementation. Append the tag as a calldata suffix in the code
// that builds and sends transactions (never in the smart contract); the EVM
// discards trailing bytes, so the suffix never changes execution semantics.
//
// PROVISIONAL TAG — READ BEFORE FILING:
//   ERC8021_TAG = 'celo_6da5a2dee2e2', derived from the candidate entry repo
//   `etvjay/scoped-celo` via codeFromRepo (sha256("etvjay/scoped-celo")[:12];
//   see src/attribution/TAG.md and resources/loops/attribution-tags/BUILDERS.md).
//   The final Loops-assigned code at registration may differ. Txs tagged
//   with this provisional code are NOT credited until the Loops-assigned code
//   is in the suffix — re-derive from the actual public entry repo once Jason
//   creates it and update ERC8021_TAG (and TAG.md) before any filing.
//   A code derived from the wrong repo tags transactions that credit nobody,
//   and nothing on-chain tells you.
//
// Interfaces (plan Task 4.3):
//   tagCalldata(calldata) -> taggedCalldata   (append the suffix; default code ERC8021_TAG)
//   decodeTag(txHash)     -> tag | null       (read the tx input from the RPC, return the
//                                              first Schema 0 code, or null when untagged)
//
// Known failure mode (BUILDERS.md): a relayer/bundler tx (ERC-4337 handleOps,
// EIP-7702 Orchestrator.execute) carries the tag inside the inner calldata,
// not at the end of the outer tx input, so decodeTag returns null for it and
// it must NOT be counted from the outer input alone. Only an EOA-broadcast
// tx decodes here; inner decoding needs a verifyTx-style decoder.
'use strict';

const crypto = require('node:crypto');
const { createPublicClient, http } = require('viem');
const { celo } = require('viem/chains');

const FORK_RPC = 'http://127.0.0.1:8545';

// Provisional ERC-8021 attribution tag for the Loops event. See the
// PROVISIONAL warning at the top of this file before relying on it.
const ERC8021_TAG = 'celo_6da5a2dee2e2';
// ERC-8021 marker: "8021" repeated (16 bytes), Schema 0 layout:
// [code ASCII][codesLength:1][schemaId 0x00][marker:16].
const ERC8021_MARKER = '80218021802180218021802180218021';

// codeFromRepo("owner/repo") — reproduces the Celo Builders platform
// derivation exactly: "celo_" + sha256("<owner>/<repo>" trimmed, lowercased)
// .hex.slice(0, 12). Accepts a bare slug or a full github.com URL.
function codeFromRepo(slug) {
  if (typeof slug !== 'string' || slug.trim().length === 0) {
    throw new Error(`codeFromRepo needs a non-empty "owner/repo" slug, got: ${JSON.stringify(slug)}`);
  }
  const cleaned = slug.trim().toLowerCase().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(cleaned)) {
    throw new Error(`codeFromRepo needs an "owner/repo" slug, got: ${JSON.stringify(slug)}`);
  }
  return 'celo_' + crypto.createHash('sha256').update(cleaned).digest('hex').slice(0, 12);
}

function erc8021Suffix(code) {
  if (typeof code !== 'string' || code.length === 0 || code.length > 32) {
    throw new Error(`ERC-8021 code must be 1-32 ASCII chars, got: ${JSON.stringify(code)}`);
  }
  if (!/^[\x20-\x7e]+$/.test(code) || code.includes(',')) {
    throw new Error(`ERC-8021 code must be printable ASCII without commas, got: ${JSON.stringify(code)}`);
  }
  const codeHex = Buffer.from(code, 'ascii').toString('hex');
  const len = codeHex.length / 2;
  return '0x' + codeHex + len.toString(16).padStart(2, '0') + '00' + ERC8021_MARKER;
}

// Decode a Schema 0 tag from raw calldata. Returns { schema: 0, codes }
// or null when the calldata does not end with a Schema 0 suffix.
// Pure/offline: no RPC round-trip.
function decodeAttributionTag(data) {
  if (typeof data !== 'string' || !data.startsWith('0x')) return null;
  const hex = data.slice(2).toLowerCase();
  const marker = ERC8021_MARKER;
  if (hex.length < marker.length + 4 || !hex.endsWith(marker)) return null;
  const schemaId = hex.slice(-marker.length - 2, -marker.length);
  if (schemaId !== '00') return null; // only Schema 0 (canonical registry) decoded here
  const codesLen = parseInt(hex.slice(-marker.length - 4, -marker.length - 2), 16);
  const codesHex = hex.slice(-marker.length - 4 - codesLen * 2, -marker.length - 4);
  if (codesHex.length !== codesLen * 2) return null;
  const codes = Buffer.from(codesHex, 'hex').toString('ascii').split(',');
  return { schema: 0, codes };
}

// Append the ERC-8021 suffix to calldata. Refuses to double-tag: indexers
// read only the last tag, so a second suffix would silently orphan the first.
function appendAttributionTag(calldata, code = ERC8021_TAG) {
  if (typeof calldata !== 'string' || !calldata.startsWith('0x')) {
    throw new Error(`calldata must be 0x-prefixed hex, got: ${String(calldata).slice(0, 40)}`);
  }
  if (decodeAttributionTag(calldata) !== null) {
    throw new Error('calldata already tagged: refusing to append a second ERC-8021 suffix (indexers read only the last tag)');
  }
  return calldata + erc8021Suffix(code).slice(2);
}

// Plan interface: tagCalldata(calldata) -> taggedCalldata. The canonical
// append; appendAttributionTag is the same function under its Task 4.2 name.
function tagCalldata(calldata, code = ERC8021_TAG) {
  return appendAttributionTag(calldata, code);
}

// Plan interface: decodeTag(txHash) -> tag | null. Reads the tx input from
// the RPC (Anvil fork by default) and returns the first Schema 0 code, or
// null when the tx is unknown or its input carries no Schema 0 suffix.
// Never throws for an unknown/untagged tx (mirrors verifyTx semantics in
// BUILDERS.md); transport errors propagate.
async function decodeTag(txHash, { rpcUrl = FORK_RPC } = {}) {
  const publicClient = createPublicClient({ chain: celo, transport: http(rpcUrl) });
  let tx;
  try {
    tx = await publicClient.getTransaction({ hash: txHash });
  } catch (err) {
    // viem throws TransactionNotFoundError for an unknown hash; an unknown
    // tx is untagged, not an error (verifyTx semantics: null, never throws).
    if (err && err.name === 'TransactionNotFoundError') return null;
    throw err;
  }
  if (!tx || typeof tx.input !== 'string') return null;
  const decoded = decodeAttributionTag(tx.input);
  return decoded ? decoded.codes[0] : null;
}

module.exports = {
  tagCalldata,
  decodeTag,
  appendAttributionTag,
  decodeAttributionTag,
  erc8021Suffix,
  codeFromRepo,
  ERC8021_TAG,
  ERC8021_MARKER,
  FORK_RPC,
};
