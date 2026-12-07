// Attribution tests — Phase 4, Task 4.3 (TDD: written before src/attribution/tag.cjs).
//
// ERC-8021 attribution: tag every counted tx as a calldata suffix, decode
// it back from the tx input on the fork before any filing.
//
// Fork test: run from the repo root against the Anvil fork of Celo mainnet
// (chain 42220) on http://127.0.0.1:8545, bound settlement
// 0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94 (see src/contracts/DEPLOYMENT.md).
//   node --test tests/attribution.test.cjs
//
// PROVISIONAL tag: `celo_6da5a2dee2e2`, derived from the candidate entry repo
// `etvjay/scoped-celo` via codeFromRepo (sha256("etvjay/scoped-celo")[:12]).
// The final Loops-assigned code at registration may differ — txs tagged with
// this provisional code are NOT credited until the Loops-assigned code is in
// the suffix. See src/attribution/TAG.md and src/attribution/tag.cjs.
//
// The bundler test documents the known failure mode (BUILDERS.md): a
// relayer/bundler tx whose outer input does not end with the marker decodes
// to null and must NOT be counted — the tag lives inside the inner calldata,
// not at the end of the outer tx. Only an EOA-broadcast tx (or a
// verifyTx-style inner decoder) can be credited from the outer input.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  tagCalldata,
  decodeTag,
  decodeAttributionTag,
  appendAttributionTag,
  erc8021Suffix,
  ERC8021_TAG,
  ERC8021_MARKER,
  FORK_RPC,
} = require('../src/attribution/tag.cjs');
const { createPublicClient, createWalletClient, http } = require('viem');
const { celo } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');

// Anvil default test account 0 — well-known, public, fork-only. Never real funds.
const ANVIL0_PK = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f3f80';
const ANVIL0 = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

// Sends a REAL tx on the Anvil fork from an Anvil test account (EOA), with
// the tag as a calldata suffix, and returns its hash. The tag must survive
// on the wire and decode back from the tx input via decodeTag.
async function sendTaggedProbe() {
  const account = privateKeyToAccount(ANVIL0_PK);
  const walletClient = createWalletClient({ account, chain: celo, transport: http(FORK_RPC) });
  const publicClient = createPublicClient({ chain: celo, transport: http(FORK_RPC) });
  const txHash = await walletClient.sendTransaction({
    to: ANVIL0, // self-send: no contract semantics, the suffix is the payload
    value: 0n,
    data: tagCalldata('0x'),
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  assert.equal(receipt.status, 'success', 'probe tx did not succeed on the fork');
  return txHash;
}

async function sendRawTx(data) {
  const account = privateKeyToAccount(ANVIL0_PK);
  const walletClient = createWalletClient({ account, chain: celo, transport: http(FORK_RPC) });
  const publicClient = createPublicClient({ chain: celo, transport: http(FORK_RPC) });
  const txHash = await walletClient.sendTransaction({ to: ANVIL0, value: 0n, data });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  assert.equal(receipt.status, 'success', 'raw probe tx did not succeed on the fork');
  return txHash;
}

// --- pure suffix behaviour ---------------------------------------------------

test('tagCalldata appends the ERC-8021 suffix and decodeAttributionTag round-trips', () => {
  const tagged = tagCalldata('0xabcdef');
  assert.equal(decodeAttributionTag(tagged).codes[0], ERC8021_TAG);
  assert.equal(decodeAttributionTag(tagged).schema, 0);
  assert.equal(decodeAttributionTag('0xabcdef'), null, 'untagged data decodes to null');
  assert.equal(tagCalldata('0xabcdef'), appendAttributionTag('0xabcdef'), 'tagCalldata is the canonical append');
});

test('provisional tag is codeFromRepo(etvjay/scoped-celo) and is marked PROVISIONAL', () => {
  const derived = 'celo_' + crypto.createHash('sha256').update('etvjay/scoped-celo').digest('hex').slice(0, 12);
  assert.equal(ERC8021_TAG, derived, 'tag does not match codeFromRepo derivation');
  assert.equal(ERC8021_TAG, 'celo_6da5a2dee2e2');
  // Suffix wire format (Schema 0): [code][codesLength:1][schemaId 0x00][marker:16].
  assert.equal(erc8021Suffix(ERC8021_TAG).slice(2), Buffer.from(ERC8021_TAG, 'ascii').toString('hex') + '11' + '00' + ERC8021_MARKER);
});

test('tagCalldata refuses to double-tag (indexers read only the last tag)', () => {
  const tagged = tagCalldata('0xabcdef');
  assert.throws(() => tagCalldata(tagged), /already tagged/i);
});

test('src/payout/textile.cjs re-exports the canonical helpers (single source of truth)', () => {
  const textile = require('../src/payout/textile.cjs');
  const tag = require('../src/attribution/tag.cjs');
  assert.equal(textile.appendAttributionTag, tag.appendAttributionTag, 'textile appendAttributionTag diverged from canonical');
  assert.equal(textile.decodeAttributionTag, tag.decodeAttributionTag, 'textile decodeAttributionTag diverged from canonical');
  assert.equal(textile.erc8021Suffix, tag.erc8021Suffix, 'textile erc8021Suffix diverged from canonical');
  assert.equal(textile.ERC8021_TAG, tag.ERC8021_TAG, 'textile ERC8021_TAG diverged from canonical');
});

// --- real fork txs -----------------------------------------------------------

test('tag survives on an EOA-broadcast tx and decodes back', { timeout: 60_000 }, async () => {
  const txHash = await sendTaggedProbe();
  assert.match(txHash, /^0x[0-9a-f]{64}$/);
  assert.equal(await decodeTag(txHash), ERC8021_TAG, 'tag did not decode back from the fork tx input');
});

test('tag is absent from inner bundler calldata', { timeout: 60_000 }, async () => {
  // Untagged outer tx: nothing to decode.
  const untaggedHash = await sendRawTx('0x1234');
  assert.equal(await decodeTag(untaggedHash), null, 'untagged tx decoded a tag');
  // Tag buried inside outer calldata (what a bundler/relayer tx looks like
  // from the outside): the suffix is present in the inner bytes but the
  // outer input does not end with the marker, so decodeTag must return null
  // and this tx must NOT be counted.
  const innerTagged = tagCalldata('0x1234');
  assert.equal(decodeAttributionTag(innerTagged).codes[0], ERC8021_TAG, 'inner calldata is tagged (setup check)');
  const wrappedHash = await sendRawTx(innerTagged + 'deadbeef');
  assert.equal(await decodeTag(wrappedHash), null, 'bundler-wrapped tx decoded a tag from the outer input');
});

test('decodeTag returns null for an unknown tx hash (never throws)', async () => {
  const unknown = '0x' + '00'.repeat(32);
  assert.equal(await decodeTag(unknown), null, 'unknown tx hash did not decode to null');
});
