// Sepolia recorded run — Sepolia task S5 (TDD).
//
// The recorded Sepolia run end-to-end on the LIVE Sepolia settlement
// (no Anvil, no fork, Celo Sepolia only, chain 11142220, RPC
// https://celo-sepolia.drpc.org): fresh proof for the 1 USDT run
// economics, lender-signed quote, agent Accept, settlement funded with
// exactly the advance in stand-in TNGN, close() executed via the LENDER
// EOA, and the recipient paid exactly the advance.
//
// Run economics (1 USDT, at the recorded preview rate):
//   amountIn 1,000,000 raw (1 USDT, 6 decimals)
//   face     1,829,328,137 raw — the SMALLEST integer face whose 80%
//            covers the advance (0.8 x 1,829,328,137 = 1,463,462,509.6)
//   advance  1,463,462,509 raw TNGN (exactly 1,463.46 units)
// Do NOT use face 1,829,328,136: its 80% is 1,463,462,508.8, BELOW the
// advance, and the proof would fail.
//
// Honest limits, stated in every doc this task writes:
// - Textile has NO Celo Sepolia corridor (mainnet-only): there is no
//   USDT -> cNGN conversion on Sepolia. The close settles in the
//   stand-in TNGN ("Sepolia Test Naira"), NOT real cNGN.
// - The payout goes to RECIPIENT-DEV (TEST/DEV only), NOT an
//   independent recipient. This run is NOT a counted payout.
// - The close is executed by the lender EOA (documented fallback):
//   the Altana session is BLOCKED (S3/S4 deterministic relay nonce
//   refusal), so no session key exists. This is NOT a session-key close.
// - The verifier is built from a fixture-only zkey (single-operator
//   setup), not a trusted setup — never use it for real financing.
// - What this run proves on Sepolia is the per-quote binding (S2/S4)
//   plus the exact-advance payout mechanics. It is NOT a closed loop.
//
// TDD note: the test self-executes the run, so a first full run can
// pass outright; discrimination is demonstrated by a sabotage run
// (same revert-and-must-fail pattern as S2): with S5_SKIP_FUNDING=1
// the funding leg is skipped, close() reverts PayoutFailed on the
// empty settlement, and the success assertions fail — proving the test
// asserts the settled state, not merely "close did not revert".
// The sabotage costs one reverting close (~0.017 CELO) and moves no
// TNGN, so the settlement stays clean for the green run. A funding
// sabotage (wrong amount) is NOT used: mis-funded TNGN cannot be
// withdrawn from the settlement and would pollute the green run.
//
// Re-run safety: every run uses a fresh nonce (Date.now()) and a fresh
// invoiceId/tag, so tags/nonces never collide with a previous run.
// The run CONSUMES its tag and nonce on success — a second run of this
// file is a NEW run with a NEW nonce/tag, not a replay.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createPublicClient, createWalletClient, http } = require('viem');
const { celoSepolia } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');
const { fixture, prove } = require('../src/proof/proof.cjs');

const SEPOLIA_RPC = 'https://celo-sepolia.drpc.org';
const CHAIN_ID = 11142220;
const REGISTRY = '0x8004A818BFB912233c491871b3d84c89A494BD9e';
const AGENT_ID = 1252n;
const SETTLEMENT = '0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C';
const VERIFIER = '0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486';
// Real Sepolia USDT (the settlement's `usdt` config).
const USDT = '0xd077A400968890Eacc75cdc901F0356c943e4fDb';
// TNGN stand-in (the settlement's `cngn` config) — Sepolia ONLY, NOT cNGN.
const TNGN = '0x3D9B49d4730eB8882c793d7750187B74eE26fb88';
const AGENT_WALLET = '0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17';
const LENDER = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78';
// RECIPIENT-DEV — TEST/DEV address only, never an independent recipient.
const RECIPIENT_DEV = '0xC933D26230F9D2124b315b037c71d7DC7271EFBF';

// 1 USDT run size (see header). amountIn is 1 USDT at 6 decimals.
const AMOUNT_IN = 1_000_000n;
const ADVANCE = 1_463_462_509n;
const FACE = 1_829_328_137n;
const BUSINESS = 7n;
// Nonces that must never be reused: S2 controls + S4 run nonce.
const FORBIDDEN_NONCES = [1796618480430n, 1796618480431n, 1796618480432n, 1796619429927n];
// Stop condition (brief): total spend in this task must stay under ~0.1 CELO.
const SPEND_CAP_WEI = 100_000_000_000_000_000n;
// Sabotage flag for the TDD RED run only (see header): skip funding so
// close() reverts PayoutFailed and the success assertions fail.
const SKIP_FUNDING = process.env.S5_SKIP_FUNDING === '1';

const REPO_ROOT = path.join(__dirname, '..');

// Recorded trace: every tx hash / block / gas / outcome the evidence
// file must cite. Filled in by the tests below, written out by the
// last test.
const TRACE = {
  chainId: null,
  blockAtStart: null,
  delegateBefore: null,
  settlementTngnBefore: null,
  settlementUsdtBefore: null,
  lenderTngnBefore: null,
  recipientTngnBefore: null,
  lenderCeloBefore: null,
  nonce: null,
  tag: null,
  quote: null,
  proofMs: null,
  liveVerify: null,
  funding: null, // { txHash, block, gasUsed, gasPrice, costWei }
  close: null, // { txHash, block, gasUsed, gasPrice, costWei, status, reason }
  recipientTngnAfter: null,
  settlementTngnAfter: null,
  settlementUsdtAfter: null,
  lenderTngnAfter: null,
  financedAfter: null,
  usedQuoteAfter: null,
  delegateAfter: null,
  totalCostWei: 0n,
};

const REGISTRY_ABI = [
  { name: 'getAgentWallet', type: 'function', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'address' }] },
];

const SETTLEMENT_READ_ABI = [
  { name: 'currentDelegate', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { name: 'delegateRegistry', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { name: 'delegateAgentId', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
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
  { name: 'Denied', type: 'error', inputs: [] },
  { name: 'PayoutFailed', type: 'error', inputs: [] },
  { name: 'DelegateUnset', type: 'error', inputs: [] },
  { name: 'QuoteExpired', type: 'error', inputs: [] },
  { name: 'AcceptNotCurrentDelegate', type: 'error', inputs: [] },
  { name: 'WrongQuoteHash', type: 'error', inputs: [] },
  { name: 'NonceAlreadyUsed', type: 'error', inputs: [] },
  { name: 'TagAlreadyFinanced', type: 'error', inputs: [] },
  { name: 'WrongLenderSignature', type: 'error', inputs: [] },
  { name: 'InvalidProof', type: 'error', inputs: [] },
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
  { name: 'transfer', type: 'function', stateMutability: 'nonpayable', inputs: [{ type: 'address' }, { type: 'uint256' }], outputs: [{ type: 'bool' }] },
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

// Sepolia fee fields, set explicitly (mirrors src/identity/register.cjs):
// viem's default estimator returns maxFeePerGas 60 gwei, above the 50 gwei
// base fee, so a default-fee tx would overpay ~20%.
async function sepoliaFees(client) {
  const block = await client.getBlock();
  const baseFee = block.baseFeePerGas;
  return {
    baseFee,
    maxFeePerGas: baseFee + 10_000_000n, // 0.01 gwei headroom over base fee
    maxPriorityFeePerGas: 1_000_000n, // 0.001 gwei, matches viem's default
  };
}

function trackCost(receipt) {
  const cost = receipt.gasUsed * receipt.effectiveGasPrice;
  TRACE.totalCostWei += cost;
  assert(
    TRACE.totalCostWei <= SPEND_CAP_WEI,
    `spend cap breached: total ${TRACE.totalCostWei} wei > 0.1 CELO cap — STOP`,
  );
  return cost;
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

async function signQuoteAndAccept(client, settlement, terms, tag, lenderAccount, agentAccount) {
  const quote = await client.readContract({
    address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'quoteDigest', args: [terms],
  });
  const domain = quoteDomain(settlement);
  const lenderSignature = split(await lenderAccount.signTypedData({
    domain, types: QUOTE_TYPES, primaryType: 'Quote', message: terms,
  }));
  const acceptance = await client.readContract({
    address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'acceptanceDigest', args: [quote, tag],
  });
  const agentSignature = split(await agentAccount.signTypedData({
    domain, types: ACCEPT_TYPES, primaryType: 'Accept', message: { quote, invoiceTag: tag },
  }));
  return { quote, lenderSignature, agentSignature };
}

async function buildRunClose(settlement, nonce, lenderAccount, agentAccount) {
  const client = publicClient();
  const terms = {
    amountIn: AMOUNT_IN,
    advance: ADVANCE,
    recipient: RECIPIENT_DEV,
    deadline: BigInt(Math.floor(Date.now() / 1000) + 86400),
    nonce,
  };
  const quote = await client.readContract({
    address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'quoteDigest', args: [terms],
  });
  const started = Date.now();
  const input = await fixture({
    face: FACE,
    business: BUSINESS,
    asset: BigInt(TNGN),
    advance: ADVANCE,
    quote,
    // Fresh invoiceId per run: the circuit tag is Poseidon(issuerX,
    // issuerY, invoiceId), so a fresh invoiceId keeps the tag fresh and a
    // re-run can never collide with a previous run's tag.
    invoiceId: 1029384756n + nonce,
  });
  const { solidity: p } = await prove(input);
  const proofMs = Date.now() - started;
  const proof = {
    a: p.a.map(BigInt),
    b: p.b.map((row) => row.map(BigInt)),
    c: p.c.map(BigInt),
    signals: p.signals.map(BigInt),
  };
  const tag = proof.signals[0];
  // Sanity: the proof must verify on the live Sepolia verifier before it
  // is used in any close attempt.
  const ok = await client.readContract({
    address: VERIFIER, abi: VERIFIER_ABI, functionName: 'verifyProof',
    args: [proof.a, proof.b, proof.c, proof.signals],
  });
  assert.equal(ok, true, 'fresh 80% proof (face 1,829,328,137, advance 1,463,462,509) must verify on the Sepolia verifier');
  const sigs = await signQuoteAndAccept(client, settlement, terms, tag, lenderAccount, agentAccount);
  return { terms, proof, tag, proofMs, liveVerify: ok, ...sigs };
}

// --- shared run state --------------------------------------------------------

let S = null; // { nonce, run, lenderAccount, agentAccount }

test('pre-flight: Sepolia state — chain, delegate, empty settlement, lender TNGN, fresh tag/nonce unconsumed', { timeout: 300_000 }, async () => {
  const client = publicClient();
  TRACE.chainId = await client.getChainId();
  assert.equal(TRACE.chainId, CHAIN_ID, 'not on Celo Sepolia (11142220)');
  TRACE.blockAtStart = await client.getBlockNumber();
  const lenderAccount = privateKeyToAccount(loadKey('lender'));
  const agentAccount = privateKeyToAccount(loadKey('agent'));
  assert.equal(lenderAccount.address.toLowerCase(), LENDER.toLowerCase(), 'lender key does not match the governed lender');
  assert.equal(agentAccount.address.toLowerCase(), AGENT_WALLET.toLowerCase(), 'agent key does not match the Sepolia agent wallet');
  assert.equal(
    (await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'delegateRegistry', args: [] })).toLowerCase(),
    REGISTRY.toLowerCase(), 'delegate registry mismatch',
  );
  assert.equal(
    await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'delegateAgentId', args: [] }),
    AGENT_ID, 'delegate agentId mismatch (must be 1252, never the orphan 1253)',
  );
  TRACE.delegateBefore = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'currentDelegate', args: [],
  });
  assert.equal(TRACE.delegateBefore.toLowerCase(), AGENT_WALLET.toLowerCase(), 'currentDelegate() is not the agent wallet — STOP, do not re-point anything');
  assert.equal(
    (await client.readContract({ address: REGISTRY, abi: REGISTRY_ABI, functionName: 'getAgentWallet', args: [AGENT_ID] })).toLowerCase(),
    AGENT_WALLET.toLowerCase(), 'getAgentWallet(1252) is not the agent wallet',
  );
  TRACE.settlementTngnBefore = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });
  assert.equal(TRACE.settlementTngnBefore, 0n, 'settlement already holds TNGN — run precondition broken');
  TRACE.settlementUsdtBefore = await client.readContract({
    address: USDT, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });
  assert.equal(TRACE.settlementUsdtBefore, 0n, 'settlement already holds USDT — the excess leg would not return 0');
  TRACE.lenderTngnBefore = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [LENDER],
  });
  assert.equal(TRACE.lenderTngnBefore, 100_000_000_000n, 'lender does not hold exactly 100,000 TNGN (100,000,000,000 raw)');
  TRACE.recipientTngnBefore = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [RECIPIENT_DEV],
  });
  TRACE.lenderCeloBefore = await client.getBalance({ address: LENDER });
  // Fresh nonce: Date.now()-based, and never one of the forbidden
  // S2/S4 nonces.
  const nonce = BigInt(Date.now());
  assert(!FORBIDDEN_NONCES.includes(nonce), `fresh nonce ${nonce} collides with a forbidden S2/S4 nonce`);
  const run = await buildRunClose(SETTLEMENT, nonce, lenderAccount, agentAccount);
  assert.equal(
    await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'financed', args: [run.tag] }),
    false, 'fresh tag already financed',
  );
  assert.equal(
    await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'usedQuote', args: [nonce] }),
    false, 'fresh nonce already used',
  );
  TRACE.nonce = nonce.toString();
  TRACE.tag = run.tag.toString();
  TRACE.quote = run.quote;
  TRACE.proofMs = run.proofMs;
  TRACE.liveVerify = run.liveVerify;
  S = { nonce, run, lenderAccount, agentAccount };
});

test('funding: lender transfers EXACTLY the advance (1,463,462,509 raw TNGN) to the settlement', { timeout: 300_000 }, async () => {
  assert(S, 'pre-flight test must run first');
  const { lenderAccount } = S;
  if (SKIP_FUNDING) {
    // TDD RED sabotage: no funding tx is sent. The settlement stays
    // empty, so the close below reverts PayoutFailed and this test's
    // assertion fails — proving the test asserts the funded state.
    const client = publicClient();
    const bal = await client.readContract({
      address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
    });
    assert.equal(bal, ADVANCE, `SABOTAGE (S5_SKIP_FUNDING=1): settlement holds ${bal} TNGN, not the advance ${ADVANCE} — no funding was sent`);
    return;
  }
  const client = publicClient();
  const fees = await sepoliaFees(client);
  const wallet = createWalletClient({ account: lenderAccount, chain: celoSepolia, transport: http(SEPOLIA_RPC, { timeout: 60_000, retryCount: 2 }) });
  const txHash = await wallet.writeContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'transfer',
    args: [SETTLEMENT, ADVANCE],
    gas: 100_000n,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const receipt = await client.waitForTransactionReceipt({ hash: txHash });
  assert.equal(receipt.status, 'success', `funding transfer tx ${txHash} failed`);
  const cost = trackCost(receipt);
  TRACE.funding = { txHash, block: receipt.blockNumber.toString(), gasUsed: receipt.gasUsed.toString(), gasPrice: receipt.effectiveGasPrice.toString(), costWei: cost.toString() };
  const bal = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });
  assert.equal(bal, ADVANCE, `settlement holds ${bal} TNGN after funding, not exactly the advance ${ADVANCE}`);
  const lenderBal = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [LENDER],
  });
  assert.equal(lenderBal, TRACE.lenderTngnBefore - ADVANCE, 'lender TNGN did not fall by exactly the advance');
});

test('close: lender EOA executes close() with the run tag/nonce/quote/proof (Altana fallback — NOT a session-key close)', { timeout: 300_000 }, async (t) => {
  // snarkjs caches a worker pool that keeps node alive; terminate it now
  // that the proof has been generated.
  t.after(async () => { await globalThis.curve_bn128?.terminate(); });
  assert(S, 'pre-flight test must run first');
  const { run, lenderAccount } = S;
  const client = publicClient();
  const fees = await sepoliaFees(client);
  const wallet = createWalletClient({ account: lenderAccount, chain: celoSepolia, transport: http(SEPOLIA_RPC, { timeout: 60_000, retryCount: 2 }) });
  // Explicit gas: no estimation step (estimation on a reverting tx is
  // client-dependent). A successful close does the Groth16 verification
  // plus two token movements; 1M gas is ample.
  const txHash = await wallet.writeContract({
    address: SETTLEMENT, abi: CLOSE_ABI, functionName: 'close',
    args: [run.terms, run.lenderSignature, run.agentSignature, run.proof],
    gas: 1_000_000n,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const receipt = await client.waitForTransactionReceipt({ hash: txHash });
  const cost = trackCost(receipt);
  let reason = null;
  if (receipt.status !== 'success') {
    // Surface the on-chain revert reason by post-hoc simulation with
    // identical args (same method as the S2 binding test), and record it
    // before failing — a reverted run is a finding, not a retry prompt.
    try {
      await client.simulateContract({
        address: SETTLEMENT, abi: CLOSE_ABI, functionName: 'close',
        args: [run.terms, run.lenderSignature, run.agentSignature, run.proof], account: lenderAccount,
      });
    } catch (err) {
      const text = `${err.shortMessage || ''}\n${err.message || ''}\n${String(err)}`;
      reason = REVERT_REASONS.find((r) => text.includes(r)) || 'unknown';
    }
  }
  TRACE.close = {
    txHash, block: receipt.blockNumber.toString(), gasUsed: receipt.gasUsed.toString(),
    gasPrice: receipt.effectiveGasPrice.toString(), costWei: cost.toString(),
    status: receipt.status, reason,
  };
  assert.equal(receipt.status, 'success', `close() tx ${txHash} did NOT succeed — status ${receipt.status}, reason ${reason} — STOP, do not retry with different terms`);
});

test('verify: recipient +exactly the advance, settlement 0/0, tag + nonce consumed, delegate still the agent wallet', { timeout: 300_000 }, async () => {
  assert(S, 'pre-flight test must run first');
  assert(TRACE.close && TRACE.close.status === 'success', 'close() did not succeed — verification cannot pass');
  const client = publicClient();
  TRACE.recipientTngnAfter = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [RECIPIENT_DEV],
  });
  assert.equal(
    TRACE.recipientTngnAfter - TRACE.recipientTngnBefore, ADVANCE,
    `recipient TNGN increased by ${TRACE.recipientTngnAfter - TRACE.recipientTngnBefore}, not exactly the advance ${ADVANCE}`,
  );
  TRACE.settlementTngnAfter = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });
  assert.equal(TRACE.settlementTngnAfter, 0n, `settlement still holds ${TRACE.settlementTngnAfter} TNGN after close`);
  TRACE.settlementUsdtAfter = await client.readContract({
    address: USDT, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });
  assert.equal(TRACE.settlementUsdtAfter, 0n, `settlement still holds ${TRACE.settlementUsdtAfter} USDT after close (excess leg must return 0)`);
  TRACE.lenderTngnAfter = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [LENDER],
  });
  assert.equal(TRACE.lenderTngnAfter, TRACE.lenderTngnBefore - ADVANCE, 'lender TNGN after close is not before-minus-advance');
  TRACE.financedAfter = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'financed', args: [BigInt(TRACE.tag)],
  });
  assert.equal(TRACE.financedAfter, true, 'run tag was not consumed (financed(tag) is false after a successful close)');
  TRACE.usedQuoteAfter = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'usedQuote', args: [BigInt(TRACE.nonce)],
  });
  assert.equal(TRACE.usedQuoteAfter, true, 'run nonce was not consumed (usedQuote(nonce) is false after a successful close)');
  TRACE.delegateAfter = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'currentDelegate', args: [],
  });
  assert.equal(TRACE.delegateAfter.toLowerCase(), AGENT_WALLET.toLowerCase(), 'currentDelegate() moved during the run');
  assert(
    TRACE.totalCostWei <= SPEND_CAP_WEI,
    `total spend ${TRACE.totalCostWei} wei exceeded the 0.1 CELO cap`,
  );
});

test('record: write verification/sepolia-run-trace.md from the recorded trace', { timeout: 60_000 }, async () => {
  assert(TRACE.funding, 'no funding leg recorded');
  assert(TRACE.close && TRACE.close.status === 'success', 'no successful close recorded');
  assert(TRACE.financedAfter === true && TRACE.usedQuoteAfter === true, 'tag/nonce consumption not verified');
  const fmt = (wei) => `${(Number(BigInt(wei)) / 1e18).toFixed(8)} CELO`;
  const md = `# Recorded Sepolia run — Sepolia task S5 (recorded trace)

Celo Sepolia ONLY (chain 11142220, \`https://celo-sepolia.drpc.org\`);
Sepolia block ${TRACE.blockAtStart} at run start. No Anvil, no fork, no
mainnet broadcast, no real funds. Verdict: **PASS** — the recorded run
settled on Sepolia: the recipient received exactly the advance in
stand-in TNGN, the settlement ends 0 TNGN / 0 USDT, and the run tag
and nonce are consumed.

## Honest limits (read first)

- **Not a closed loop.** Textile has NO Celo Sepolia corridor
  (mainnet-only), so there is no USDT -> cNGN conversion on Sepolia.
  The close settles in the stand-in TNGN ("Sepolia Test Naira",
  \`0x3D9B49d4730eB8882c793d7750187B74eE26fb88\`), NOT real cNGN.
- **Not a counted or independent payout.** The payout goes to
  RECIPIENT-DEV (\`${RECIPIENT_DEV}\`, TEST/DEV only). The independent
  recipient is still TBD.
- **Not a session-key close.** The close was executed by the lender
  EOA (documented fallback). The Altana session is BLOCKED (S3/S4
  deterministic relay nonce refusal), so no session key exists.
- **Fixture-only verifier.** The Groth16 verifier
  (\`${VERIFIER}\`) is built from a fixture-only zkey
  (single-operator setup), not a trusted setup — never use it for real
  financing.
- What this run proves on Sepolia is the per-quote binding (S2/S4)
  plus the exact-advance payout mechanics.

## Deployment under test (live Sepolia)

| Field | Value |
|---|---|
| Settlement (\`InvoiceCloseCelo\`) | \`${SETTLEMENT}\` (tasks S1/S1b) |
| Groth16 verifier | \`${VERIFIER}\` (fixture-only zkey) |
| Delegate source | registry \`${REGISTRY}\`, agentId \`1252\` (NOT the orphan 1253) |
| currentDelegate() before | \`${TRACE.delegateBefore}\` (the agent wallet) |
| currentDelegate() after | \`${TRACE.delegateAfter}\` (the agent wallet — unchanged) |
| config.payout | \`${RECIPIENT_DEV}\` — RECIPIENT-DEV, **TEST/DEV only, never an independent recipient** |
| config.cngn | \`${TNGN}\` — "Sepolia Test Naira" / TNGN stand-in, **Sepolia ONLY, NOT cNGN, NOT a real stablecoin** |
| config.usdt | \`${USDT}\` — real Sepolia USDT |
| Lender (governed funder, close sender) | \`${LENDER}\` |

## Run economics (1 USDT run size)

| Field | Value |
|---|---|
| amountIn | \`1,000,000\` raw (1 USDT, 6 decimals) |
| face | \`1,829,328,137\` raw — the smallest integer face whose 80% covers the advance (0.8 x 1,829,328,137 = 1,463,462,509.6) |
| advance | \`1,463,462,509\` raw TNGN (exactly 1,463.46 units) |
| business | \`7\` |
| asset | uint160(TNGN stand-in) |
| nonce (fresh) | \`${TRACE.nonce}\` (not an S2/S4 nonce) |
| tag (fresh) | \`${TRACE.tag}\` |
| quote digest | \`${TRACE.quote}\` |
| Proof generation | \`${TRACE.proofMs}\` ms; local + live Sepolia verifier: \`${TRACE.liveVerify}\` |

## Pre-flight (read-only, before any tx)

- Chain \`11142220\`; settlement TNGN before \`${TRACE.settlementTngnBefore}\`; settlement USDT before \`${TRACE.settlementUsdtBefore}\`.
- Lender TNGN before \`${TRACE.lenderTngnBefore}\` raw (100,000 TNGN, the minted supply).
- Recipient TNGN before \`${TRACE.recipientTngnBefore}\` raw.
- Fresh tag/nonce unconsumed before the run (\`financed\` / \`usedQuote\` false).

## Per-leg table

| Leg | Tx | Block | Gas used | Cost | Outcome |
|---|---|---|---|---|---|
| Proof | off-chain (generated fresh for these economics; verified against the live Sepolia verifier before use, ${TRACE.proofMs} ms) | — | — | 0 | verifies on live verifier |
| Quote + Accept | off-chain EIP-712 (lender-signed Quote, agent Accept by the current delegate; quote digest \`${TRACE.quote}\`) | — | — | 0 | signed by lender + agent wallet |
| Funding | \`${TRACE.funding.txHash}\` | ${TRACE.funding.block} | ${TRACE.funding.gasUsed} | ${fmt(TRACE.funding.costWei)} | lender -> settlement, exactly \`1,463,462,509\` raw TNGN |
| Close (lender EOA fallback) | \`${TRACE.close.txHash}\` | ${TRACE.close.block} | ${TRACE.close.gasUsed} | ${fmt(TRACE.close.costWei)} | status \`${TRACE.close.status}\` — settled |
| Payout | (in the close tx) | ${TRACE.close.block} | — | — | recipient +exactly \`1,463,462,509\` raw TNGN; settlement 0 TNGN / 0 USDT after |

## Post-run verification (independent read calls)

| Check | Value |
|---|---|
| Recipient TNGN after | \`${TRACE.recipientTngnAfter}\` raw (before \`${TRACE.recipientTngnBefore}\`; delta exactly \`1,463,462,509\`) |
| Settlement TNGN after | \`${TRACE.settlementTngnAfter}\` |
| Settlement USDT after | \`${TRACE.settlementUsdtAfter}\` (excess leg returned 0 — the settlement held 0 USDT) |
| Lender TNGN after | \`${TRACE.lenderTngnAfter}\` raw (before minus exactly the advance) |
| financed(tag) after | \`${TRACE.financedAfter}\` |
| usedQuote(nonce) after | \`${TRACE.usedQuoteAfter}\` |
| currentDelegate() after | \`${TRACE.delegateAfter}\` (agent wallet — unchanged) |

## Spend

Total spend for this run: **${fmt(TRACE.totalCostWei)}** (${TRACE.totalCostWei} wei) — under the brief's ~0.1 CELO stop. (Funding + close, lender EOA; no agent tx in this task.)

## Verdict

**PASS.** The recorded Sepolia run settled: proof verified on the
live Sepolia verifier, lender-signed quote + agent Accept, settlement
funded with exactly the advance, close() executed by the lender EOA
(documented Altana fallback) and succeeded, recipient
RECIPIENT-DEV (TEST/DEV only) received exactly 1,463,462,509 raw
stand-in TNGN, the settlement ends 0 TNGN / 0 USDT, and the run tag
and nonce are consumed. This is not a closed loop, not a Textile
conversion, not real cNGN, and not a counted/independent payout —
see the honest-limits section above.
`;
  const outPath = path.join(REPO_ROOT, 'verification', 'sepolia-run-trace.md');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, md);
  assert(md.includes(TRACE.funding.txHash), 'evidence file missing funding tx');
  assert(md.includes(TRACE.close.txHash), 'evidence file missing close tx');
  assert(md.includes('Verdict') && md.includes('PASS'), 'evidence file missing PASS verdict');
});

module.exports = { TRACE, ADVANCE, FACE, AMOUNT_IN };
