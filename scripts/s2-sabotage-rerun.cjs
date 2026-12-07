// S2 sabotage re-run — record the tx hash the S2 report did NOT capture.
//
// Re-runs the S2 TDD sabotage on live Celo Sepolia (chain 11142220):
// denial (a) given the UNMUTATED good terms (advance 160,000,000, the
// proof-bound 80% of face 200,000,000), so the close passes every
// binding check and reverts ONLY at the empty payout (PayoutFailed).
// This proves the binding test asserts the specific binding reason, not
// merely "reverted" — and this time the broadcast tx hash, block, gas,
// cost, and the unconsumed tag/nonce are all recorded to
// verification/s2-sabotage-rerun.json.
//
// One reverting close only (~0.017 CELO). No funding is sent, the
// settlement stays empty (0 TNGN), no state is consumed: the fresh
// tag/nonce are verified unconsumed afterwards. Sepolia ONLY — no
// mainnet, no Anvil, no fork. Keys are read from wallets/*.key at run
// time only and never printed, logged, or committed.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createPublicClient, createWalletClient, http } = require('viem');
const { celoSepolia } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');
const { fixture, prove } = require('../src/proof/proof.cjs');

const SEPOLIA_RPC = 'https://celo-sepolia.drpc.org';
const CHAIN_ID = 11142220;
const SETTLEMENT = '0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C';
const VERIFIER = '0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486';
const TNGN = '0x3D9B49d4730eB8882c793d7750187B74eE26fb88';
const AGENT_WALLET = '0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17';
const LENDER = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78';
const RECIPIENT_DEV = '0xC933D26230F9D2124b315b037c71d7DC7271EFBF';

const AMOUNT_IN = 100_000_000n;
const ADVANCE = 160_000_000n;
const FACE = 200_000_000n;
const BUSINESS = 7n;

const REPO_ROOT = path.join(__dirname, '..');

const SETTLEMENT_READ_ABI = [
  { name: 'currentDelegate', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { name: 'financed', type: 'function', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'bool' }] },
  { name: 'usedQuote', type: 'function', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'bool' }] },
  {
    name: 'quoteDigest', type: 'function', stateMutability: 'view',
    inputs: [{
      name: 't', type: 'tuple',
      components: [
        { name: 'amountIn', type: 'uint256' },
        { name: 'advance', type: 'uint64' },
        { name: 'recipient', type: 'address' },
        { name: 'deadline', type: 'uint64' },
        { name: 'nonce', type: 'uint256' },
      ],
    }],
    outputs: [{ type: 'bytes32' }],
  },
  {
    name: 'acceptanceDigest', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'quote', type: 'bytes32' }, { name: 'tag', type: 'uint256' }],
    outputs: [{ type: 'bytes32' }],
  },
];

const CLOSE_ABI = [
  {
    name: 'close', type: 'function', stateMutability: 'nonpayable',
    inputs: [
      {
        name: 't', type: 'tuple',
        components: [
          { name: 'amountIn', type: 'uint256' },
          { name: 'advance', type: 'uint64' },
          { name: 'recipient', type: 'address' },
          { name: 'deadline', type: 'uint64' },
          { name: 'nonce', type: 'uint256' },
        ],
      },
      { name: 'lender', type: 'tuple', components: [{ name: 'v', type: 'uint8' }, { name: 'r', type: 'bytes32' }, { name: 's', type: 'bytes32' }] },
      { name: 'agent', type: 'tuple', components: [{ name: 'v', type: 'uint8' }, { name: 'r', type: 'bytes32' }, { name: 's', type: 'bytes32' }] },
      {
        name: 'p', type: 'tuple',
        components: [
          { name: 'a', type: 'uint256[2]' },
          { name: 'b', type: 'uint256[2][2]' },
          { name: 'c', type: 'uint256[2]' },
          { name: 'signals', type: 'uint256[9]' },
        ],
      },
    ],
    outputs: [],
  },
  { name: 'PayoutFailed', type: 'error', inputs: [] },
  { name: 'WrongQuoteHash', type: 'error', inputs: [] },
];

const VERIFIER_ABI = [
  {
    type: 'function', name: 'verifyProof', stateMutability: 'view',
    inputs: [
      { name: 'a', type: 'uint256[2]' },
      { name: 'b', type: 'uint256[2][2]' },
      { name: 'c', type: 'uint256[2]' },
      { name: 'signals', type: 'uint256[9]' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
];

const ERC20_ABI = [
  { name: 'balanceOf', type: 'function', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] },
];

const REVERT_REASONS = [
  'WrongQuoteHash', 'AcceptNotCurrentDelegate', 'InvalidProof', 'WrongLenderSignature',
  'QuoteExpired', 'DelegateUnset', 'Denied', 'TagAlreadyFinanced', 'NonceAlreadyUsed', 'PayoutFailed',
];

function publicClient() {
  return createPublicClient({ chain: celoSepolia, transport: http(SEPOLIA_RPC, { timeout: 60_000, retryCount: 2 }) });
}

function loadKey(name) {
  const raw = fs.readFileSync(path.join(REPO_ROOT, 'wallets', `${name}.key`), 'utf8').trim();
  return raw.startsWith('0x') ? raw : `0x${raw}`;
}

async function sepoliaFees(client) {
  const block = await client.getBlock();
  const baseFee = block.baseFeePerGas;
  return {
    baseFee,
    maxFeePerGas: baseFee + 10_000_000n,
    maxPriorityFeePerGas: 1_000_000n,
  };
}

const split = (hex) => ({ v: Number('0x' + hex.slice(-2)), r: '0x' + hex.slice(2, 66), s: '0x' + hex.slice(66, 130) });

function quoteDomain(settlement) {
  return { name: 'InvoiceClose', version: '1', chainId: CHAIN_ID, verifyingContract: settlement };
}

const QUOTE_TYPES = {
  Quote: [
    { name: 'amountIn', type: 'uint256' },
    { name: 'advance', type: 'uint64' },
    { name: 'recipient', type: 'address' },
    { name: 'deadline', type: 'uint64' },
    { name: 'nonce', type: 'uint256' },
  ],
};

const ACCEPT_TYPES = {
  Accept: [{ name: 'quote', type: 'bytes32' }, { name: 'invoiceTag', type: 'uint256' }],
};

async function main() {
  const client = publicClient();
  assert.equal(await client.getChainId(), CHAIN_ID, 'not on Celo Sepolia (11142220)');
  const lenderAccount = privateKeyToAccount(loadKey('lender'));
  const agentAccount = privateKeyToAccount(loadKey('agent'));
  assert.equal(lenderAccount.address.toLowerCase(), LENDER.toLowerCase(), 'lender key mismatch');
  assert.equal(agentAccount.address.toLowerCase(), AGENT_WALLET.toLowerCase(), 'agent key mismatch');
  const delegate = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'currentDelegate', args: [],
  });
  assert.equal(delegate.toLowerCase(), AGENT_WALLET.toLowerCase(), 'currentDelegate() is not the agent wallet — STOP');
  const settlementTngn = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });
  assert.equal(settlementTngn, 0n, 'settlement already holds TNGN — sabotage precondition broken');

  // Fresh nonce/tag (Date.now()-based, same scheme as the S2 control).
  const nonce = BigInt(Date.now());
  const terms = {
    amountIn: AMOUNT_IN,
    advance: ADVANCE,
    recipient: RECIPIENT_DEV,
    deadline: BigInt(Math.floor(Date.now() / 1000) + 86400),
    nonce,
  };
  const quote = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'quoteDigest', args: [terms],
  });
  const input = await fixture({
    face: FACE,
    business: BUSINESS,
    asset: BigInt(TNGN),
    advance: ADVANCE,
    quote,
    invoiceId: 1029384756n + nonce,
  });
  const started = Date.now();
  const { solidity: p } = await prove(input);
  const proofMs = Date.now() - started;
  const proof = {
    a: p.a.map(BigInt),
    b: p.b.map((row) => row.map(BigInt)),
    c: p.c.map(BigInt),
    signals: p.signals.map(BigInt),
  };
  const tag = proof.signals[0];
  const ok = await client.readContract({
    address: VERIFIER, abi: VERIFIER_ABI, functionName: 'verifyProof',
    args: [proof.a, proof.b, proof.c, proof.signals],
  });
  assert.equal(ok, true, 'fresh 80% proof must verify on the Sepolia verifier before use');
  const domain = quoteDomain(SETTLEMENT);
  const lenderSignature = split(await lenderAccount.signTypedData({
    domain, types: QUOTE_TYPES, primaryType: 'Quote', message: terms,
  }));
  const acceptance = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'acceptanceDigest', args: [quote, tag],
  });
  const agentSignature = split(await agentAccount.signTypedData({
    domain, types: ACCEPT_TYPES, primaryType: 'Accept', message: { quote, invoiceTag: tag },
  }));

  // SABOTAGE: broadcast the UNMUTATED good close. Binding must pass;
  // the close must revert ONLY at the empty payout.
  const fees = await sepoliaFees(client);
  const wallet = createWalletClient({ account: lenderAccount, chain: celoSepolia, transport: http(SEPOLIA_RPC, { timeout: 60_000, retryCount: 2 }) });
  const txHash = await wallet.writeContract({
    address: SETTLEMENT, abi: CLOSE_ABI, functionName: 'close',
    args: [terms, lenderSignature, agentSignature, proof],
    gas: 1_000_000n,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const receipt = await client.waitForTransactionReceipt({ hash: txHash });
  assert.equal(receipt.status, 'reverted', `sabotage close tx ${txHash} did NOT revert — status ${receipt.status}`);
  let reason = null;
  try {
    await client.simulateContract({
      address: SETTLEMENT, abi: CLOSE_ABI, functionName: 'close',
      args: [terms, lenderSignature, agentSignature, proof], account: lenderAccount,
    });
  } catch (err) {
    const text = `${err.shortMessage || ''}\n${err.message || ''}\n${String(err)}`;
    reason = REVERT_REASONS.find((r) => text.includes(r)) || 'unknown';
  }
  const cost = receipt.gasUsed * receipt.effectiveGasPrice;
  const financedAfter = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'financed', args: [tag],
  });
  const usedQuoteAfter = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'usedQuote', args: [nonce],
  });
  const settlementTngnAfter = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });

  const record = {
    ranAtUtc: new Date().toISOString(),
    chainId: CHAIN_ID,
    sabotage: 'denial (a) given UNMUTATED good terms (advance 160,000,000 = proof-bound 80%)',
    nonce: nonce.toString(),
    tag: tag.toString(),
    quote,
    proofMs,
    liveVerify: ok,
    close: {
      txHash,
      block: receipt.blockNumber.toString(),
      gasUsed: receipt.gasUsed.toString(),
      gasPrice: receipt.effectiveGasPrice.toString(),
      costWei: cost.toString(),
      costCelo: (Number(cost) / 1e18).toFixed(8),
      status: receipt.status,
      reason,
    },
    financedAfter,
    usedQuoteAfter,
    settlementTngnAfter: settlementTngnAfter.toString(),
  };
  const outPath = path.join(REPO_ROOT, 'verification', 's2-sabotage-rerun.json');
  fs.writeFileSync(outPath, JSON.stringify(record, null, 2), 'utf8');

  console.log(`SABOTAGE close tx=${txHash} block=${receipt.blockNumber} gas=${receipt.gasUsed} cost=${record.close.costCelo} CELO status=${receipt.status} reason=${reason}`);
  console.log(`tag financed after=${financedAfter} nonce used after=${usedQuoteAfter} settlement TNGN after=${settlementTngnAfter}`);
  console.log(`record saved to verification/s2-sabotage-rerun.json`);
  assert.equal(reason, 'PayoutFailed', `sabotage reverted for ${reason}, not PayoutFailed — the binding layer did NOT pass`);
  assert.equal(financedAfter, false, 'tag was consumed by a reverted close');
  assert.equal(usedQuoteAfter, false, 'nonce was consumed by a reverted close');
  console.log('SABOTAGE VERDICT: PASS — good close passed binding, reverted PayoutFailed only, tag/nonce unconsumed');
  await globalThis.curve_bn128?.terminate();
}

main().catch(async (e) => {
  console.error(`SABOTAGE FAILED: ${e && e.message}`);
  try { await globalThis.curve_bn128?.terminate(); } catch { /* ignore */ }
  process.exit(1);
});
