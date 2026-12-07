// Payout tests — Phase 4, Task 4.2 (TDD: written before src/payout/textile.cjs).
// Textile FX USDT -> cNGN payout for the independent recipient, settled via
// Task 4.1 close() on the bound deployment.
//
// Fork test: run from the repo root against the Anvil fork of Celo mainnet
// (chain 42220) on http://127.0.0.1:8545, bound settlement
// 0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94 (see src/contracts/DEPLOYMENT.md).
//   node --test tests/payout.test.cjs
//
// The live RFQ preview test calls the public Textile RFQ API (read-only,
// no key). The firm quote is BLOCKED (Jason-only): it needs the taker wallet
// holding USDT plus the ~12h proof-of-control taker signature, so
// getFirmQuote() must refuse loudly without them — that refusal is tested,
// not a live firm quote. The Altana session is DESIGNED-ONLY (Task 3.1), so
// no live swap executes on the fork; executeSwap() refuses without a firm
// quote, and the tag-append is tested against a stubbed executor (labelled
// simulated). The full-flow fork test settles through close() with
// fork-funded balances (converted cNGN + unspent USDT only) and asserts the
// funding-model gate in src/contracts/FUNDING_MODEL.md.
//
// Recipients: the full-flow close pays the deployment's configured payout,
// Anvil account 2 (0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC) — a fork
// TEST account, NOT an independent recipient and NOT RECIPIENT-DEV. The
// named, consented, independent recipient is still TBD; a counted payout to
// it needs a redeploy with payout set to that recipient. RECIPIENT-DEV
// (0xC933D26230F9D2124b315b037c71d7DC7271EFBF) is a TEST/DEV address only:
// the refusal test below proves close() will NOT pay it on this deployment.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  previewQuote,
  getFirmQuote,
  executeSwap,
  executePayout,
  appendAttributionTag,
  decodeAttributionTag,
  erc8021Suffix,
  USDT,
  CNGN,
  REACTOR,
  SETTLEMENT,
  ERC8021_TAG,
  FORK_RPC,
} = require('../src/payout/textile.cjs');
const { fixture, prove } = require('../src/proof/proof.cjs');
const { decodeTag } = require('../src/attribution/tag.cjs');
const { createPublicClient, http } = require('viem');
const { celo } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');

// Anvil default test keys — well-known, public, fork-only. Never real funds.
// Same keys as test/InvoiceCloseCelo.t.sol (LENDER_PK / RECIPIENT_PK).
const LENDER_PK = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';
const LENDER = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8'; // Anvil account 1, governed lender
// Configured payout of the bound deployment (src/contracts/DEPLOYMENT.md):
// Anvil account 2 — fork TEST account, NOT an independent recipient.
const PAYOUT_TEST = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC';
// RECIPIENT-DEV — TEST/DEV address only, never an independent recipient.
const RECIPIENT_DEV = '0xC933D26230F9D2124b315b037c71d7DC7271EFBF';

// Full-flow economics (src/contracts/FUNDING_MODEL.md): amountIn 100 USDT,
// advance 160 cNGN = exactly 80% of face 200 cNGN. The contract is funded
// with 170 cNGN converted + 25 USDT unspent excess; the 75 USDT spent on the
// conversion is absent by construction.
const AMOUNT_IN = 100_000_000n;
const ADVANCE = 160_000_000n;
const FACE = 200_000_000n;
const CNGN_FUNDED = 170_000_000n;
const USDT_FUNDED = 25_000_000n; // == AMOUNT_IN - 75_000_000n spent
const BUSINESS = 7n;

// --- live RFQ preview (read-only, no key) ---------------------------------

test('live RFQ preview converts 100 USDT to cNGN at a live rate', async () => {
  const q = await previewQuote(100n * 10n ** 6n);
  assert.equal(q.status, 'preview');
  assert(q.buyAmount > 0n, 'preview buyAmount must be positive');
  assert.equal(q.takerPays, q.sellAmount, 'preview takerPays == sellAmount');
  // Fee is 2 bps on Celo: feeAmount must be positive and within 2 bps + dust.
  assert(q.feeAmount > 0n && q.feeAmount <= q.sellAmount / 5000n + 1n, 'fee not ~2 bps');
  assert(q.rateCngnPerUsdt > 1000 && q.rateCngnPerUsdt < 2000, 'rate outside sane band');
  assert(q.availableSellAmount > 0n, 'no maker depth at this size');
});

test('live RFQ preview below the $1 corridor floor is refused by the API', async () => {
  await assert.rejects(() => previewQuote(1n), /no_quote|400|floor|minimum/i);
});

// --- firm quote: BLOCKED without a funded taker + proof of control ---------

test('getFirmQuote without a funded taker wallet refuses loudly (Jason-only)', async () => {
  await assert.rejects(
    () => getFirmQuote(100n * 10n ** 6n),
    (err) => {
      assert.match(err.message, /FIRM_QUOTE_BLOCKED/);
      assert.match(err.message, /taker wallet/i);
      assert.match(err.message, /proof-of-control|proof of control/i);
      assert.match(err.message, /Jason-only/i);
      return true;
    }
  );
});

test('getFirmQuote parses a firm quote from a stubbed RFQ response', async () => {
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  const stubFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      data: {
        rfqId: 'rfq_stub',
        claimToken: 'rfqc_stub',
        status: 'quoted',
        quote: {
          sellAmount: '100000000',
          buyAmount: '146355108009',
          feeAmount: '19996',
          takerPays: '100000000',
          rateRay: '683133000003333009736633',
          expiresAt,
          orderDeadline: expiresAt,
          latestOrderDeadline: expiresAt,
          reactor: REACTOR,
          spender: REACTOR,
          taker: '0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd',
          encodedOrder: '0x1234',
          signature: '0x5678',
          orders: [],
        },
        transactions: {
          approval: { to: USDT, data: '0x095ea7b3', value: '0', chainId: 42220 },
          swap: { to: REACTOR, data: '0xabcdef', value: '0', chainId: 42220 },
        },
      },
    }),
  });
  const q = await getFirmQuote(100n * 10n ** 6n, {
    taker: '0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd',
    takerProof: { nonce: '0x00', issuedAt: Date.now(), signature: '0x00' },
    fetchImpl: stubFetch,
  });
  assert.equal(q.status, 'quoted');
  assert(q.buyAmount === 146355108009n && q.expiresAt > Date.now(), 'quote must be live');
  assert.equal(q.transactions.swap.to.toLowerCase(), REACTOR.toLowerCase());
});

// --- lapsed quotes refuse instead of executing ------------------------------

test('payout on a lapsed quote refuses instead of executing', async () => {
  const lapsedTerms = {
    amountIn: AMOUNT_IN,
    advance: ADVANCE,
    recipient: PAYOUT_TEST,
    deadline: BigInt(Math.floor(Date.now() / 1000) - 3600), // 1h ago
    nonce: 999001n,
  };
  await assert.rejects(
    () =>
      executePayout({
        rpcUrl: FORK_RPC,
        settlement: SETTLEMENT,
        lenderPrivateKey: LENDER_PK,
        terms: lapsedTerms,
        lenderSignature: { v: 27, r: '0x00', s: '0x00' },
        agentSignature: { v: 27, r: '0x00', s: '0x00' },
        proof: { a: [0n, 0n], b: [[0n, 0n], [0n, 0n]], c: [0n, 0n], signals: Array(9).fill(0n) },
      }),
    /lapsed|expired/i
  );
});

test('executeSwap on a lapsed firm quote refuses instead of executing', async () => {
  let sent = false;
  const lapsed = {
    status: 'quoted',
    expiresAt: Date.now() - 1000,
    transactions: { swap: { to: REACTOR, data: '0xabcdef', value: '0', chainId: 42220 } },
  };
  await assert.rejects(
    () => executeSwap(lapsed, { executor: async () => { sent = true; return '0xdead'; } }),
    /lapsed|expired/i
  );
  assert.equal(sent, false, 'lapsed quote must not reach the executor');
});

// --- ERC-8021 tag ------------------------------------------------------------

test('ERC-8021 tag appends the provisional Loops code as a Schema 0 suffix', () => {
  const suffix = erc8021Suffix(ERC8021_TAG);
  assert.equal(
    suffix,
    '0x63656c6f5f366461356132646565326532110080218021802180218021802180218021',
    'suffix must be [code: 17 bytes][len 0x11][schema 0x00][marker 8021 x8]'
  );
  const tagged = appendAttributionTag('0xabcdef', ERC8021_TAG);
  assert(tagged.endsWith(suffix.slice(2)), 'tagged data must end with the suffix');
  assert.deepEqual(decodeAttributionTag(tagged).codes, [ERC8021_TAG]);
  assert.equal(decodeAttributionTag('0xabcdef'), null, 'untagged data decodes to null');
  assert.throws(() => appendAttributionTag(tagged, ERC8021_TAG), /already tagged/i);
});

// --- swap execution: no live session, no live firm quote --------------------

test('executeSwap without a firm quote refuses (no live Textile swap on the fork)', async () => {
  await assert.rejects(
    () => executeSwap(null, { executor: async () => '0xdead' }),
    /no firm quote/i
  );
});

test('executeSwap appends the tag before sending (simulated executor)', async () => {
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  const quote = {
    status: 'quoted',
    expiresAt: new Date(expiresAt).getTime(),
    transactions: { swap: { to: REACTOR, data: '0xabcdef', value: '0', chainId: 42220 } },
  };
  let seen = null;
  const txHash = await executeSwap(quote, {
    executor: async (tx) => {
      seen = tx;
      return '0x' + 'ab'.repeat(32);
    },
  });
  assert.equal(txHash, '0x' + 'ab'.repeat(32));
  assert.equal(seen.to.toLowerCase(), REACTOR.toLowerCase());
  assert.equal(seen.value, '0');
  assert.equal(decodeAttributionTag(seen.data).codes[0], ERC8021_TAG);
});

// --- full-flow close on the fork (funding-model gate) ------------------------
// Fork-only helpers: deal ERC20 balances by tracing the balanceOf mapping
// slot (Anvil debug_traceCall JS tracer) and writing it with
// anvil_setStorageAt. This mutates fork state only; it never touches
// mainnet. Mirrors the forge _dealToken approach in test/InvoiceCloseCelo.t.sol.

const EIP1967_IMPL = 'b53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103';
const EIP1967_ADMIN = '360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';

async function rpc(method, params) {
  const r = await fetch(FORK_RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const j = await r.json();
  if (j.error) throw new Error(`${method}: ${JSON.stringify(j.error)}`);
  return j.result;
}

const BALANCE_OF = '0x70a08231';
const CLOSE_ABI = [
  {
    name: 'quoteDigest',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      {
        name: 't',
        type: 'tuple',
        components: [
          { name: 'amountIn', type: 'uint256' },
          { name: 'advance', type: 'uint64' },
          { name: 'recipient', type: 'address' },
          { name: 'deadline', type: 'uint64' },
          { name: 'nonce', type: 'uint256' },
        ],
      },
    ],
    outputs: [{ name: '', type: 'bytes32' }],
  },
  {
    name: 'acceptanceDigest',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'quote', type: 'bytes32' },
      { name: 'tag', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bytes32' }],
  },
  {
    name: 'financed',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'tag', type: 'uint256' }],
    outputs: [{ name: '', type: 'bool' }],
  },
];

async function dealToken(token, to, amount) {
  const tracer = `{ retVal: [], step: function(log) { if (log.op.toString() === 'SLOAD') { this.retVal.push(log.stack.peek(0).toString(16)); } }, fault: function(){}, result: function(){ return this.retVal; } }`;
  const data = BALANCE_OF + to.slice(2).padStart(64, '0');
  const slots = await rpc('debug_traceCall', [{ to: token, data }, 'latest', { tracer }]);
  const mappingSlot = slots
    .map((s) => s.toLowerCase().padStart(64, '0'))
    .find((s) => s !== EIP1967_IMPL && s !== EIP1967_ADMIN);
  assert(mappingSlot, `no balance mapping slot traced for ${token}`);
  await rpc('anvil_setStorageAt', [token, '0x' + mappingSlot, '0x' + amount.toString(16).padStart(64, '0')]);
  const publicClient = createPublicClient({ chain: celo, transport: http(FORK_RPC) });
  const bal = await publicClient.readContract({
    address: token,
    abi: [{ name: 'balanceOf', type: 'function', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] }],
    functionName: 'balanceOf',
    args: [to],
  });
  assert.equal(bal, amount, `deal failed for ${token}`);
}

async function buildCloseArgs(recipient, nonce) {
  const publicClient = createPublicClient({ chain: celo, transport: http(FORK_RPC) });
  const terms = {
    amountIn: AMOUNT_IN,
    advance: ADVANCE,
    recipient,
    deadline: BigInt(Math.floor(Date.now() / 1000) + 86400),
    nonce,
  };
  const quote = await publicClient.readContract({
    address: SETTLEMENT,
    abi: CLOSE_ABI,
    functionName: 'quoteDigest',
    args: [terms],
  });
  const input = await fixture({
    face: FACE,
    business: BUSINESS,
    asset: BigInt(CNGN),
    advance: ADVANCE,
    quote,
    // Fresh invoiceId per run: the circuit tag is Poseidon(issuerX,
    // issuerY, invoiceId), so a fixed invoiceId would reuse the same tag
    // and a re-run would revert TagAlreadyFinanced on the persistent fork
    // deployment. (Forge tests dodge this with a fresh contract per test.)
    invoiceId: 1029384756n + nonce,
  });
  const { solidity: p } = await prove(input);
  const proof = {
    a: p.a.map(BigInt),
    b: p.b.map((row) => row.map(BigInt)),
    c: p.c.map(BigInt),
    signals: p.signals.map(BigInt),
  };
  const tag = proof.signals[0];
  const lenderAccount = privateKeyToAccount(LENDER_PK);
  const agentKey = fs.readFileSync(path.join(__dirname, '..', 'wallets', 'agent.key'), 'utf8').trim();
  const agentAccount = privateKeyToAccount(agentKey);
  const domain = { name: 'InvoiceClose', version: '1', chainId: 42220, verifyingContract: SETTLEMENT };
  const lenderSignature = await lenderAccount.signTypedData({
    domain,
    types: {
      Quote: [
        { name: 'amountIn', type: 'uint256' },
        { name: 'advance', type: 'uint64' },
        { name: 'recipient', type: 'address' },
        { name: 'deadline', type: 'uint64' },
        { name: 'nonce', type: 'uint256' },
      ],
    },
    primaryType: 'Quote',
    message: terms,
  });
  const acceptance = await publicClient.readContract({
    address: SETTLEMENT,
    abi: CLOSE_ABI,
    functionName: 'acceptanceDigest',
    args: [quote, tag],
  });
  const agentSignature = await agentAccount.signTypedData({
    domain,
    types: {
      Accept: [
        { name: 'quote', type: 'bytes32' },
        { name: 'invoiceTag', type: 'uint256' },
      ],
    },
    primaryType: 'Accept',
    message: { quote, invoiceTag: tag },
  });
  const split = (hex) => ({
    v: Number('0x' + hex.slice(-2)),
    r: '0x' + hex.slice(2, 66),
    s: '0x' + hex.slice(66, 130),
  });
  return { terms, proof, tag, lenderSignature: split(lenderSignature), agentSignature: split(agentSignature) };
}

async function tokenBalance(token, who) {
  const publicClient = createPublicClient({ chain: celo, transport: http(FORK_RPC) });
  return publicClient.readContract({
    address: token,
    abi: [{ name: 'balanceOf', type: 'function', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] }],
    functionName: 'balanceOf',
    args: [who],
  });
}

test('full-flow close on the fork settles the funding-model gate', { timeout: 300_000 }, async () => {
  const nonce = BigInt(Date.now());
  const { terms, proof, tag, lenderSignature, agentSignature } = await buildCloseArgs(PAYOUT_TEST, nonce);
  // Fund the settlement exactly as FUNDING_MODEL.md pins: converted cNGN +
  // unspent USDT only. The 75 USDT spent on the conversion never enters.
  await dealToken(CNGN, SETTLEMENT, CNGN_FUNDED);
  await dealToken(USDT, SETTLEMENT, USDT_FUNDED);
  const recipientBefore = await tokenBalance(CNGN, PAYOUT_TEST);
  const lenderBefore = await tokenBalance(USDT, LENDER);
  const { txHash } = await executePayout({
    rpcUrl: FORK_RPC,
    settlement: SETTLEMENT,
    lenderPrivateKey: LENDER_PK,
    terms,
    lenderSignature,
    agentSignature,
    proof,
  });
  assert.match(txHash, /^0x[0-9a-f]{64}$/);
  // Task 4.3: the close() tx itself carries the ERC-8021 tag (executePayout
  // sends it via viem dataSuffix) — decode it back from the fork tx input.
  assert.equal(await decodeTag(txHash), ERC8021_TAG, 'close() tx did not decode back to the attribution tag');
  // Funding-model gate: lender gains amountIn MINUS the USDT actually spent
  // on the conversion — not the full amountIn (over-refund is a violation).
  assert.equal(await tokenBalance(CNGN, PAYOUT_TEST) - recipientBefore, ADVANCE, 'recipient cNGN != advance');
  assert.equal(await tokenBalance(USDT, LENDER) - lenderBefore, USDT_FUNDED, 'lender USDT gain != unspent excess');
  assert((await tokenBalance(USDT, LENDER)) - lenderBefore < AMOUNT_IN, 'lender gained full amountIn: over-refund');
  assert.equal(await tokenBalance(USDT, SETTLEMENT), 0n, 'contract USDT not swept to zero');
  const publicClient = createPublicClient({ chain: celo, transport: http(FORK_RPC) });
  assert.equal(
    await publicClient.readContract({ address: SETTLEMENT, abi: CLOSE_ABI, functionName: 'financed', args: [tag] }),
    true,
    'tag not consumed'
  );
});

test('executePayout refuses RECIPIENT-DEV (test/dev): settlement pays only its configured payout', { timeout: 300_000 }, async () => {
  // RECIPIENT-DEV is a TEST/DEV address, not an independent recipient, and
  // this deployment's payout is Anvil account 2 — close() must refuse it.
  const nonce = BigInt(Date.now()) + 1n;
  const { terms, proof, lenderSignature, agentSignature } = await buildCloseArgs(RECIPIENT_DEV, nonce);
  await dealToken(CNGN, SETTLEMENT, CNGN_FUNDED);
  await dealToken(USDT, SETTLEMENT, USDT_FUNDED);
  // Balance BEFORE the refused attempt: Task 5.1 legitimately pays
  // RECIPIENT-DEV (test/dev) on its own fresh deployments, so the
  // absolute-zero assertion this test used to carry is stale — what this
  // test proves is that THIS refusal moves nothing.
  const recipientDevBefore = await tokenBalance(CNGN, RECIPIENT_DEV);
  await assert.rejects(
    () =>
      executePayout({
        rpcUrl: FORK_RPC,
        settlement: SETTLEMENT,
        lenderPrivateKey: LENDER_PK,
        terms,
        lenderSignature,
        agentSignature,
        proof,
      }),
    /Denied|revert/i
  );
  // Nothing moved: no payout to RECIPIENT-DEV happened from this refusal.
  assert.equal(await tokenBalance(CNGN, RECIPIENT_DEV), recipientDevBefore, 'RECIPIENT-DEV balance moved on a refused payout');
});
