// Sepolia per-quote binding negative control — Sepolia task S2 (TDD).
//
// Mirrors the fork Task 5.1 control (tests/replacement.test.cjs,
// evidence/replacement.md) on the LIVE Sepolia settlement — no Anvil, no
// fork, Celo Sepolia only (chain 11142220, RPC
// https://celo-sepolia.drpc.org). The settlement is the S1/S1b deployment
// 0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C, delegate bound to Sepolia
// agentId 1252; the cNGN leg is the labelled TNGN stand-in
// 0x3D9B49d4730eB8882c793d7750187B74eE26fb88 (Sepolia ONLY, NOT cNGN).
//
// Recorded trace (live Sepolia):
//   1. Pre-control checks: delegate = agent wallet, settlement holds 0
//      TNGN, setDelegateSource is one-time (second call reverts
//      DelegateSourceAlreadySet, verified by simulation — no broadcast),
//      close() is fail-closed on an unset delegate (guard path read from
//      the contract source, NOT by unsetting the live delegate source).
//   2. Denials, each broadcast as a real tx from the governed lender and
//      each wrong in EXACTLY ONE WAY, reverting for the binding reason:
//      (a) advance 170,000,000 asked for against a proof binding
//          160,000,000 (80% of face 200,000,000) -> WrongQuoteHash;
//      (b) fresh nonce, quote outside the proof-bound hash
//          -> WrongQuoteHash;
//      (c) post-rotation, Accept from the rotated-out agent wallet
//          -> AcceptNotCurrentDelegate.
//      Each denial leaves tag/nonce unconsumed (financed/usedQuote false).
//   3. Rotation: real ERC-8004 setAgentWallet(agentId, newWallet,
//      deadline, signature) to a FRESH throwaway keypair generated
//      in-memory for this run (address recorded only; the key is never
//      persisted, printed, or committed). The new wallet signs the
//      EIP-712 AgentWalletSet proof; the NFT owner (the agent wallet)
//      sends the tx. agentId 1252 is UNCHANGED.
//   4. Should-have-succeeded probe: a CORRECT close() (right quote /
//      proof / current delegate, fresh tag/nonce) must get PAST the
//      binding checks and fail ONLY at the payout step — the settlement
//      holds 0 TNGN, so the expected revert is PayoutFailed, NOT a
//      binding error. This proves the binding layer passes on Sepolia;
//      it does NOT settle anything.
//   5. Rotate back to the agent wallet and verify the readback, then
//      write verification/sepolia-binding.md from the recorded trace.
//
// What this does NOT do (explicit):
// - No funding of the settlement with TNGN (that is S5's job). No close()
//   settles anything in this task; the settlement still holds 0 TNGN.
// - No payout to any recipient: every close attempt reverts.
// - No Self passport scan, no faucet agent-key flow, no mainnet anything.
// - The payout in any control run is RECIPIENT-DEV (TEST/DEV only).
//
// TDD note: the test self-executes the control, so a first full run can
// pass outright; discrimination is demonstrated by a sabotage run (see
// the S2 report): denial (a) temporarily given the UNMUTATED good terms
// reverts PayoutFailed (binding passed, payout empty) instead of
// WrongQuoteHash, so the test fails — proving it asserts the binding
// reason, not merely "reverted". Same revert-and-must-fail pattern as
// Task 5.1. A full "close succeeds" sabotage is impossible here without
// funding the settlement, which is out of scope for this task.
//
// Re-run safety: every run uses a fresh nonce (Date.now()) and a fresh
// rotation-target keypair, so tags/nonces never collide with a previous
// run; the test rotates the delegate back at the end, leaving the
// shared Sepolia state as found.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createPublicClient, createWalletClient, http } = require('viem');
const { celoSepolia } = require('viem/chains');
const { privateKeyToAccount, generatePrivateKey } = require('viem/accounts');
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

const AMOUNT_IN = 100_000_000n;
const ADVANCE = 160_000_000n;
const FACE = 200_000_000n;
const BUSINESS = 7n;
// Above the per-quote bound: the proof binds advance 160 (80% of face).
const ADVANCE_ABOVE_BOUND = 170_000_000n;
// Stop condition (brief): total spend in this task must stay under ~0.5 CELO.
const SPEND_CAP_WEI = 500_000_000_000_000_000n;

const REPO_ROOT = path.join(__dirname, '..');

// Recorded trace: every tx hash / block / gas / revert reason the
// evidence file must cite. Filled in by the tests below, written out by
// the last test.
const TRACE = {
  chainId: null,
  blockAtStart: null,
  delegateBefore: null,
  settlementTngnBefore: null,
  denials: [], // { id, mutation, txHash, block, gasUsed, gasPrice, costWei, reason }
  rotationTx: null,
  rotationBlock: null,
  rotationDeadline: null,
  rotationTarget: null,
  probe: null, // { txHash, block, gasUsed, gasPrice, costWei, reason }
  rotateBackTx: null,
  rotateBackBlock: null,
  delegateAfter: null,
  totalCostWei: 0n,
};

const REGISTRY_ABI = [
  { name: 'getAgentWallet', type: 'function', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'address' }] },
  { name: 'ownerOf', type: 'function', stateMutability: 'view', inputs: [{ type: 'uint256' }], outputs: [{ type: 'address' }] },
  {
    name: 'setAgentWallet', type: 'function', stateMutability: 'nonpayable',
    inputs: [
      { name: 'agentId', type: 'uint256' },
      { name: 'newWallet', type: 'address' },
      { name: 'deadline', type: 'uint256' },
      { name: 'signature', type: 'bytes' },
    ],
    outputs: [],
  },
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
  {
    name: 'setDelegateSource', type: 'function', stateMutability: 'nonpayable',
    inputs: [{ name: 'registry', type: 'address' }, { name: 'agentId', type: 'uint256' }],
    outputs: [],
  },
  { name: 'DelegateSourceAlreadySet', type: 'error', inputs: [] },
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
  { name: 'DelegateSourceAlreadySet', type: 'error', inputs: [] },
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

const BINDING_REASONS = [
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
    `spend cap breached: total ${TRACE.totalCostWei} wei > 0.5 CELO cap — STOP`,
  );
  return cost;
}

// --- close args (quote + proof + signatures) --------------------------------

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

async function buildGoodClose(settlement, nonce, lenderAccount, agentAccount) {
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
  assert.equal(ok, true, 'fresh 80% proof (face 200M, advance 160M) must verify on the Sepolia verifier');
  const sigs = await signQuoteAndAccept(client, settlement, terms, tag, lenderAccount, agentAccount);
  return { terms, proof, tag, ...sigs };
}

async function resignForTerms(settlement, terms, tag, lenderAccount, agentAccount) {
  // Fresh lender + agent signatures for MUTATED terms (same proof/tag).
  // Without these, a stale signature would revert WrongLenderSignature /
  // AcceptNotCurrentDelegate before the quote-hash check is reached, and
  // the attempt would be wrong in TWO ways instead of one.
  const client = publicClient();
  const { lenderSignature, agentSignature } = await signQuoteAndAccept(
    client, settlement, terms, tag, lenderAccount, agentAccount,
  );
  return { lenderSignature, agentSignature };
}

// --- broadcast a close and surface its on-chain revert reason ---------------

async function attemptClose(settlement, terms, lenderSignature, agentSignature, proof, lenderAccount) {
  const client = publicClient();
  const fees = await sepoliaFees(client);
  const wallet = createWalletClient({ account: lenderAccount, chain: celoSepolia, transport: http(SEPOLIA_RPC, { timeout: 60_000, retryCount: 2 }) });
  // Explicit gas: no estimation step (estimation on a reverting tx is
  // client-dependent). The denials revert before the Groth16 verifier, so
  // 1M gas is ample.
  const txHash = await wallet.writeContract({
    address: settlement, abi: CLOSE_ABI, functionName: 'close',
    args: [terms, lenderSignature, agentSignature, proof],
    gas: 1_000_000n,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const receipt = await client.waitForTransactionReceipt({ hash: txHash });
  assert.equal(receipt.status, 'reverted', `close tx ${txHash} did NOT revert — status ${receipt.status}`);
  // The revert consumed no state, so a post-hoc simulation surfaces the
  // same on-chain reason the broadcast hit.
  let reason = null;
  try {
    await client.simulateContract({
      address: settlement, abi: CLOSE_ABI, functionName: 'close',
      args: [terms, lenderSignature, agentSignature, proof], account: lenderAccount,
    });
  } catch (err) {
    const text = `${err.shortMessage || ''}\n${err.message || ''}\n${String(err)}`;
    reason = BINDING_REASONS.find((r) => text.includes(r)) || null;
    assert(reason, `could not extract a binding revert reason for tx ${txHash} from: ${text.slice(0, 500)}`);
  }
  assert(reason, `simulateContract did not revert for tx ${txHash} — the broadcast revert reason is unrecoverable`);
  const cost = trackCost(receipt);
  return { txHash, block: receipt.blockNumber, gasUsed: receipt.gasUsed, gasPrice: receipt.effectiveGasPrice, costWei: cost, reason };
}

// --- ERC-8004 rotation -------------------------------------------------------
// Real registry semantics (IdentityRegistryUpgradeable v2.0.0, verified
// against the Sepolia deployment: eip712Domain() returns
// ("ERC8004IdentityRegistry","1",11142220,registry); a dummy-signature
// eth_call of setAgentWallet reverts "deadline too far", proving the
// 4-argument form and the 5-minute deadline window exist on Sepolia):
// setAgentWallet(agentId, newWallet, deadline, signature) — the NEW
// wallet signs AgentWalletSet (proving control), the NFT owner sends the
// tx, deadline must be <= now + 5 minutes.

async function rotateWallet(newWallet, newWalletAccount, ownerAccount) {
  const client = publicClient();
  const owner = await client.readContract({
    address: REGISTRY, abi: REGISTRY_ABI, functionName: 'ownerOf', args: [AGENT_ID],
  });
  assert.equal(
    owner.toLowerCase(), ownerAccount.address.toLowerCase(),
    `rotation sender ${ownerAccount.address} is not ownerOf(${AGENT_ID}) (${owner})`,
  );
  const block = await client.getBlock();
  const deadline = block.timestamp + 240n; // 4 min: inside the 5-min max window
  const signature = await newWalletAccount.signTypedData({
    domain: { name: 'ERC8004IdentityRegistry', version: '1', chainId: CHAIN_ID, verifyingContract: REGISTRY },
    types: {
      AgentWalletSet: [
        { name: 'agentId', type: 'uint256' },
        { name: 'newWallet', type: 'address' },
        { name: 'owner', type: 'address' },
        { name: 'deadline', type: 'uint256' },
      ],
    },
    primaryType: 'AgentWalletSet',
    message: { agentId: AGENT_ID, newWallet, owner, deadline },
  });
  const fees = await sepoliaFees(client);
  const wallet = createWalletClient({ account: ownerAccount, chain: celoSepolia, transport: http(SEPOLIA_RPC, { timeout: 60_000, retryCount: 2 }) });
  const txHash = await wallet.writeContract({
    address: REGISTRY, abi: REGISTRY_ABI, functionName: 'setAgentWallet',
    args: [AGENT_ID, newWallet, deadline, signature],
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const receipt = await client.waitForTransactionReceipt({ hash: txHash });
  assert.equal(receipt.status, 'success', `setAgentWallet tx ${txHash} failed`);
  const after = await client.readContract({
    address: REGISTRY, abi: REGISTRY_ABI, functionName: 'getAgentWallet', args: [AGENT_ID],
  });
  assert.equal(after.toLowerCase(), newWallet.toLowerCase(), 'getAgentWallet did not move to the new wallet');
  const cost = trackCost(receipt);
  return { txHash, block: receipt.blockNumber, gasUsed: receipt.gasUsed, gasPrice: receipt.effectiveGasPrice, costWei: cost, deadline };
}

async function currentDelegate() {
  return publicClient().readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'currentDelegate', args: [],
  });
}

async function assertUnconsumed(tag, nonce, label) {
  const client = publicClient();
  assert.equal(
    await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'financed', args: [tag] }),
    false, `${label}: failed close consumed the tag`,
  );
  assert.equal(
    await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'usedQuote', args: [nonce] }),
    false, `${label}: failed close consumed the nonce`,
  );
}

// --- shared run state --------------------------------------------------------

let S = null; // { nonce, good, lenderAccount, agentAccount, rotationTarget, rotationAccount }

test('setup: Sepolia pre-state — chain, delegate, empty settlement, one-time delegate source, fail-closed guard', { timeout: 300_000 }, async () => {
  const client = publicClient();
  TRACE.chainId = await client.getChainId();
  assert.equal(TRACE.chainId, CHAIN_ID, 'not on Celo Sepolia (11142220)');
  TRACE.blockAtStart = await client.getBlockNumber();
  const lenderAccount = privateKeyToAccount(loadKey('lender'));
  const agentAccount = privateKeyToAccount(loadKey('agent'));
  assert.equal(lenderAccount.address.toLowerCase(), LENDER.toLowerCase(), 'lender key does not match the governed lender');
  assert.equal(agentAccount.address.toLowerCase(), AGENT_WALLET.toLowerCase(), 'agent key does not match the Sepolia agent wallet');
  // Delegate source is the Sepolia registry + agentId 1252; delegate is the agent wallet.
  assert.equal(
    (await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'delegateRegistry', args: [] })).toLowerCase(),
    REGISTRY.toLowerCase(), 'delegate registry mismatch',
  );
  assert.equal(
    await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'delegateAgentId', args: [] }),
    AGENT_ID, 'delegate agentId mismatch',
  );
  TRACE.delegateBefore = await currentDelegate();
  assert.equal(TRACE.delegateBefore.toLowerCase(), AGENT_WALLET.toLowerCase(), 'currentDelegate() is not the agent wallet');
  // Re-run safety: a previous run leaves the rotation target in place.
  // Rotate back to the agent wallet first so the denials below test the
  // PRE-rotation agent. (First run: delegate is already the agent wallet.)
  if (TRACE.delegateBefore.toLowerCase() !== AGENT_WALLET.toLowerCase()) {
    const back = await rotateWallet(AGENT_WALLET, agentAccount, agentAccount);
    TRACE.rotateBackTx = back.txHash;
    TRACE.rotateBackBlock = back.block.toString();
    assert.equal((await currentDelegate()).toLowerCase(), AGENT_WALLET.toLowerCase());
  }
  // The settlement holds 0 TNGN: the should-have-succeeded probe must
  // fail at the payout step, and no close() can settle in this task.
  TRACE.settlementTngnBefore = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });
  assert.equal(TRACE.settlementTngnBefore, 0n, 'settlement already holds TNGN — probe precondition broken');
  // setDelegateSource is one-time: a second call must revert
  // DelegateSourceAlreadySet. Verified by SIMULATION only — no broadcast,
  // no state change to the live delegate source.
  let secondCallReason = null;
  try {
    await client.simulateContract({
      address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'setDelegateSource',
      args: [REGISTRY, AGENT_ID], account: lenderAccount,
    });
  } catch (err) {
    const text = `${err.shortMessage || ''}\n${err.message || ''}\n${String(err)}`;
    secondCallReason = text.includes('DelegateSourceAlreadySet') ? 'DelegateSourceAlreadySet' : null;
    assert(secondCallReason, `second setDelegateSource call reverted for an unexpected reason: ${text.slice(0, 300)}`);
  }
  assert.equal(secondCallReason, 'DelegateSourceAlreadySet', 'second setDelegateSource call did not revert — one-time rule unproven');
  // close() is fail-closed when the delegate source is unset: verified by
  // READING the guard path in the contract source, NOT by unsetting the
  // live delegate source (there is no unsetter; the source is one-time).
  const sol = fs.readFileSync(path.join(REPO_ROOT, 'src', 'contracts', 'InvoiceCloseCelo.sol'), 'utf8');
  assert(
    sol.includes('if (delegateRegistry == address(0)) return address(0);'),
    'guard path missing: currentDelegate() must return address(0) when no source is configured',
  );
  assert(
    sol.includes('if (delegate == address(0)) revert DelegateUnset();'),
    'guard path missing: close() must revert DelegateUnset when the delegate is address(0)',
  );
  // Fresh throwaway rotation target, generated in-memory for this run
  // only. The key is NEVER persisted, printed, or committed; only the
  // address is recorded. It must differ from the fork rotation target.
  const rotationKey = generatePrivateKey();
  const rotationAccount = privateKeyToAccount(rotationKey);
  assert.notEqual(
    rotationAccount.address.toLowerCase(), '0x19e7e376e7c213b7e7e7e46cc70a5dd086daff2a',
    'rotation target reused the fork address — generate a fresh one',
  );
  TRACE.rotationTarget = rotationAccount.address;
  const nonce = BigInt(Date.now());
  const good = await buildGoodClose(SETTLEMENT, nonce, lenderAccount, agentAccount);
  assert.equal(
    await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'financed', args: [good.tag] }),
    false, 'fresh tag already financed',
  );
  assert.equal(
    await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'usedQuote', args: [nonce] }),
    false, 'fresh nonce already used',
  );
  S = { nonce, good, lenderAccount, agentAccount, rotationAccount };
});

test('denial (a): pre-rotation agent, advance above the proof-bound 80% reverts WrongQuoteHash', { timeout: 300_000 }, async () => {
  assert(S, 'setup test must run first');
  const { good, lenderAccount, agentAccount } = S;
  // Wrong in EXACTLY ONE WAY: same proof, same economics except the
  // advance asked for (170 > the 160 the proof binds). Fresh lender +
  // agent signatures for the mutated quote, so no signature check can
  // fire first.
  const terms = { ...good.terms, advance: ADVANCE_ABOVE_BOUND };
  const { lenderSignature, agentSignature } = await resignForTerms(SETTLEMENT, terms, good.tag, lenderAccount, agentAccount);
  const r = await attemptClose(SETTLEMENT, terms, lenderSignature, agentSignature, good.proof, lenderAccount);
  assert.equal(r.reason, 'WrongQuoteHash', `denial (a) reverted for ${r.reason}, not WrongQuoteHash`);
  await assertUnconsumed(good.tag, good.terms.nonce, 'denial (a)');
  TRACE.denials.push({ id: 'a', mutation: 'advance 170,000,000 (> proof-bound 160,000,000 = 80% of face 200,000,000), same proof, fresh lender + agent signatures', ...r });
});

test('denial (b): pre-rotation agent, quote outside the proof-bound invoice hash reverts WrongQuoteHash', { timeout: 300_000 }, async () => {
  assert(S, 'setup test must run first');
  const { good, lenderAccount, agentAccount } = S;
  // Wrong in EXACTLY ONE WAY: same proof, same economics, but a fresh
  // nonce — the presented quote digest falls outside what the proof's
  // quoteHi/quoteLo bind. Fresh signatures so only the quote-hash check
  // can fire.
  const terms = { ...good.terms, nonce: good.terms.nonce + 1n };
  const { lenderSignature, agentSignature } = await resignForTerms(SETTLEMENT, terms, good.tag, lenderAccount, agentAccount);
  const r = await attemptClose(SETTLEMENT, terms, lenderSignature, agentSignature, good.proof, lenderAccount);
  assert.equal(r.reason, 'WrongQuoteHash', `denial (b) reverted for ${r.reason}, not WrongQuoteHash`);
  await assertUnconsumed(good.tag, terms.nonce, 'denial (b)');
  TRACE.denials.push({ id: 'b', mutation: 'fresh nonce (quote digest differs from the proof-bound digest), same advance/recipient/deadline, same proof, fresh lender + agent signatures', ...r });
});

test('rotation: setAgentWallet rotates the delegate to the fresh throwaway target for the SAME agentId', { timeout: 300_000 }, async () => {
  assert(S, 'setup test must run first');
  const { agentAccount, rotationAccount } = S;
  // The NFT owner (the agent wallet) sends the tx; the NEW wallet signs
  // the AgentWalletSet proof. agentId 1252 is UNCHANGED.
  const r = await rotateWallet(TRACE.rotationTarget, rotationAccount, agentAccount);
  TRACE.rotationTx = r.txHash;
  TRACE.rotationBlock = r.block.toString();
  TRACE.rotationDeadline = r.deadline.toString();
  assert.equal((await currentDelegate()).toLowerCase(), TRACE.rotationTarget.toLowerCase(), 'currentDelegate() did not move to the rotation target');
  // The delegate source was NOT re-pointed: same registry + agentId.
  const client = publicClient();
  assert.equal(
    (await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'delegateRegistry', args: [] })).toLowerCase(),
    REGISTRY.toLowerCase(), 'delegate source re-pointed during rotation',
  );
  assert.equal(
    await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'delegateAgentId', args: [] }),
    AGENT_ID, 'delegate agentId changed during rotation',
  );
});

test('denial (c): rotated-out agent Accept reverts AcceptNotCurrentDelegate', { timeout: 300_000 }, async () => {
  assert(S, 'setup test must run first');
  const { good, lenderAccount } = S;
  // Wrong in EXACTLY ONE WAY: the quote, proof, lender signature and
  // funding are all valid; only the Accept is from the rotated-out agent.
  const r = await attemptClose(SETTLEMENT, good.terms, good.lenderSignature, good.agentSignature, good.proof, lenderAccount);
  assert.equal(r.reason, 'AcceptNotCurrentDelegate', `denial (c) reverted for ${r.reason}, not AcceptNotCurrentDelegate`);
  await assertUnconsumed(good.tag, good.terms.nonce, 'denial (c)');
  TRACE.denials.push({ id: 'c', mutation: 'Accept signed by the rotated-out (pre-rotation) agent; same quote, same proof, same lender signature', ...r });
});

test('probe: a CORRECT close gets past the binding checks and fails ONLY at payout (PayoutFailed, settlement holds 0 TNGN)', { timeout: 300_000 }, async () => {
  assert(S, 'setup test must run first');
  const { nonce, lenderAccount, rotationAccount } = S;
  // Fresh tag/nonce so the probe cannot collide with the denials; the
  // Accept is signed by the CURRENT delegate (the rotation target).
  const probeNonce = nonce + 2n;
  const probeGood = await buildGoodClose(SETTLEMENT, probeNonce, lenderAccount, rotationAccount);
  const r = await attemptClose(
    SETTLEMENT, probeGood.terms, probeGood.lenderSignature, probeGood.agentSignature, probeGood.proof, lenderAccount,
  );
  assert.equal(r.reason, 'PayoutFailed', `probe reverted for ${r.reason}, not PayoutFailed — the binding layer did not pass`);
  await assertUnconsumed(probeGood.tag, probeNonce, 'probe');
  TRACE.probe = { ...r, tag: probeGood.tag.toString(), nonce: probeNonce.toString() };
});

test('cleanup: rotate the delegate back to the agent wallet, then write verification/sepolia-binding.md from the recorded trace', { timeout: 300_000 }, async (t) => {
  // snarkjs caches a worker pool that keeps node alive; terminate it now
  // that the last proof has been generated.
  t.after(async () => { await globalThis.curve_bn128?.terminate(); });
  assert(S, 'setup test must run first');
  const { agentAccount } = S;
  const back = await rotateWallet(AGENT_WALLET, agentAccount, agentAccount);
  TRACE.rotateBackTx = back.txHash;
  TRACE.rotateBackBlock = back.block.toString();
  TRACE.delegateAfter = await currentDelegate();
  assert.equal(TRACE.delegateAfter.toLowerCase(), AGENT_WALLET.toLowerCase(), 'delegate was not restored to the agent wallet');
  const client = publicClient();
  assert.equal(
    (await client.readContract({ address: REGISTRY, abi: REGISTRY_ABI, functionName: 'getAgentWallet', args: [AGENT_ID] })).toLowerCase(),
    AGENT_WALLET.toLowerCase(), 'getAgentWallet(1252) was not restored to the agent wallet',
  );
  assert(TRACE.denials.length === 3, `expected 3 recorded denials, got ${TRACE.denials.length}`);
  assert(TRACE.probe, 'no should-have-succeeded probe recorded');
  assert(
    TRACE.totalCostWei <= SPEND_CAP_WEI,
    `total spend ${TRACE.totalCostWei} wei exceeded the 0.5 CELO cap`,
  );
  const fmt = (wei) => `${(Number(wei) / 1e18).toFixed(8)} CELO`;
  const md = `# Per-quote binding negative control — Sepolia task S2 (recorded trace)

Celo Sepolia ONLY (chain 11142220, \`https://celo-sepolia.drpc.org\`);
Sepolia block ${TRACE.blockAtStart} at run start. No Anvil, no fork, no
mainnet broadcast, no real funds. Verdict: **PASS** — the denials held
for the binding reasons and the correct close passed the binding layer
(failing only at the empty payout). The per-quote binding holds on
Sepolia.

## Deployment under test (live Sepolia)

| Field | Value |
|---|---|
| Settlement (\`InvoiceCloseCelo\`) | \`${SETTLEMENT}\` (tasks S1/S1b) |
| Groth16 verifier | \`${VERIFIER}\` |
| Delegate source | registry \`${REGISTRY}\`, agentId \`1252\` |
| currentDelegate() before rotation | \`${TRACE.delegateBefore}\` (the agent wallet) |
| config.payout | \`${RECIPIENT_DEV}\` — RECIPIENT-DEV, **TEST/DEV only, never an independent recipient** |
| config.cngn | \`${TNGN}\` — "Sepolia Test Naira" / TNGN stand-in, **Sepolia ONLY, NOT cNGN, NOT a real stablecoin** |
| config.usdt | \`${USDT}\` — real Sepolia USDT |
| Settlement TNGN balance before | \`${TRACE.settlementTngnBefore}\` (0 — no close can settle in this task) |
| Control economics | face \`200,000,000\` raw, advance \`160,000,000\` raw (80%), amountIn \`100,000,000\` raw; proof generated fresh for THESE values via \`src/proof/proof.cjs\` (not the 100/80 fixture proof) |

## Pre-control checks (no broadcast)

- \`setDelegateSource\` is one-time: a second call (simulated from the
  governed lender) reverts \`DelegateSourceAlreadySet\`.
- \`close()\` is fail-closed when the delegate source is unset: guard
  path read from \`src/contracts/InvoiceCloseCelo.sol\` —
  \`currentDelegate()\` returns \`address(0)\` when no source is
  configured, and \`close()\` reverts \`DelegateUnset\` when the delegate
  is \`address(0)\`. Verified by reading, NOT by unsetting the live
  delegate source (there is no unsetter; the source is one-time).

## Denials (each wrong in exactly one way, broadcast as real txs)

| # | Mutation | Close tx | Block | Gas used | Revert reason |
|---|---|---|---|---|---|
${TRACE.denials.map((d) => `| (${d.id}) | ${d.mutation} | \`${d.txHash}\` | ${d.block} | ${d.gasUsed} | \`${d.reason}\` |`).join('\n')}

Denial (a): advance 170,000,000 asked for against a proof that binds
160,000,000 (80% of face 200,000,000). Denial (b): a fresh nonce, so the
presented quote digest falls outside the proof's quoteHi/quoteLo binding.
Both carry fresh lender + agent signatures for the mutated quote, so no
signature check can fire first — the revert reason is the binding reason.
Denial (c) is post-rotation: the quote, proof, lender signature and
funding are all valid; only the Accept is from the rotated-out agent.
Every failed close left the tag and nonce unconsumed (asserted in-test:
\`financed(tag)\` / \`usedQuote(nonce)\` still false after each denial),
so the same quote and proof remained closable afterwards.

## Rotation

| Field | Value |
|---|---|
| Rotation tx | \`${TRACE.rotationTx}\` |
| Rotation block | \`${TRACE.rotationBlock}\` |
| AgentId | \`1252\` (unchanged — same agentId, no re-pointing of the delegate source) |
| Old delegate | \`${AGENT_WALLET}\` (pre-rotation agent wallet) |
| New delegate | \`${TRACE.rotationTarget}\` (fresh throwaway keypair generated in-memory for this run; address recorded only — the key was never persisted, printed, or committed; NOT the fork rotation address) |
| Mechanism | real ERC-8004 \`setAgentWallet(agentId, newWallet, deadline, signature)\`: the rotation target proves control with an EIP-712 \`AgentWalletSet(agentId, newWallet, owner, deadline)\` signature (domain \`ERC8004IdentityRegistry\`/\`1\`/11142220/registry; deadline ${TRACE.rotationDeadline}, inside the registry's 5-minute max window); the NFT owner (the agent wallet) sends the tx. |
| currentDelegate() after rotation | \`${TRACE.rotationTarget}\` (verified in-test; delegate source registry + agentId unchanged) |
| Rotate-back tx | \`${TRACE.rotateBackTx}\` (block ${TRACE.rotateBackBlock}) |
| getAgentWallet(1252) after rotate-back | \`${TRACE.delegateAfter}\` (the agent wallet — verified in-test) |

## Should-have-succeeded probe (correct close, fresh tag/nonce)

| Field | Value |
|---|---|
| Close tx | \`${TRACE.probe.txHash}\` |
| Block | \`${TRACE.probe.block}\` |
| Gas used | \`${TRACE.probe.gasUsed}\` |
| Tag | \`${TRACE.probe.tag}\` (fresh, unconsumed after the revert) |
| Nonce | \`${TRACE.probe.nonce}\` (fresh, unconsumed after the revert) |
| Revert reason | \`${TRACE.probe.reason}\` — the close passed every binding check and reverted ONLY because the settlement holds 0 TNGN (payout step). This proves the binding layer passes on Sepolia; it does NOT settle anything. |

## Spend

Total spend for this control run: **${fmt(TRACE.totalCostWei)}** (${TRACE.totalCostWei} wei) — under the brief's ~0.5 CELO stop.

## What did NOT settle (explicit)

- **No \`close()\` settled anything on Sepolia in this task.** Every
  close attempt reverted (denials for binding reasons, probe for
  \`PayoutFailed\` on the empty settlement). The settlement still holds
  0 TNGN; funding it is S5's job, not this task's.
- **No payout to any recipient.** RECIPIENT-DEV received nothing.
- **No Altana session grant, no Textile firm quote / swap.** The
  binding enforcement under test is on-chain in \`close()\`, which is
  what this control proves.

## Verdict

**PASS.** Denials (a), (b) and (c) reverted for the binding reasons
(\`WrongQuoteHash\`, \`WrongQuoteHash\`, \`AcceptNotCurrentDelegate\`) with
tx hashes above, the correct close passed the binding layer
(\`PayoutFailed\` only, on the empty settlement), and the delegate was
rotated out and back with \`getAgentWallet(1252)\` verified restored to
the agent wallet. The per-quote binding holds on Sepolia.
`;
  const outPath = path.join(REPO_ROOT, 'verification', 'sepolia-binding.md');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, md);
  for (const d of TRACE.denials) assert(md.includes(d.txHash), `evidence file missing denial tx ${d.txHash}`);
  assert(md.includes(TRACE.rotationTx), 'evidence file missing rotation tx');
  assert(md.includes(TRACE.rotateBackTx), 'evidence file missing rotate-back tx');
  assert(md.includes(TRACE.probe.txHash), 'evidence file missing probe tx');
  assert(md.includes('Verdict') && md.includes('PASS'), 'evidence file missing PASS verdict');
});

module.exports = { TRACE };
