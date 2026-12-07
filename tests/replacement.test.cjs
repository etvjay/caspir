// Agent-replacement negative control — Phase 5, Task 5.1 (TDD note, corrected
// 2026-12-07 01:25 WAT per review M-1: the first run PASSED 7/7 because the
// test self-deploys; discrimination was proven by sabotage — unmutated good
// terms in denial (a) made the close succeed, 5 fail / 2 pass — then restored
// and re-verified green; see task-5.1-report.md §5).
//
// Recorded trace (fork only, Anvil PID 1817, chain 42220):
//   1. Deploy the Phase 1 verifier + Phase 4 settlement FRESH, with
//      config.payout = RECIPIENT-DEV (a team-generated TEST/DEV address
//      only — never an independent recipient) and the delegate source
//      wired to the ERC-8004 registry + agentId 10310.
//   2. PRE-replacement agent attempts, each wrong in EXACTLY ONE WAY:
//      (a) advance above the proof-bound 80% (170 vs 160 cNGN);
//      (b) quote digest outside the proof-bound invoice hash (fresh nonce).
//      Each must revert for the BINDING reason (WrongQuoteHash), with its
//      tx hash recorded. If ANY pre-replacement attempt SUCCEEDS, the
//      agent-replacement claim is FALSIFIED: stop, record FALSIFIED, do
//      not proceed to the replacement close.
//   3. Rotate the delegate with the real ERC-8004 setAgentWallet
//      (agentId 10310, SAME agentId; the replacement wallet proves control
//      with an EIP-712 AgentWalletSet signature, 4-minute deadline — the
//      registry enforces a 5-minute max window; the owner sends the tx).
//      The delegate source is one-time and is NOT re-pointed.
//   4. Post-rotation, the rotated-out agent's Accept reverts
//      AcceptNotCurrentDelegate (denial (c)).
//   5. The replacement agent closes with the SAME quote and proof: exact
//      advance to RECIPIENT-DEV (test/dev), excess USDT back to the
//      lender, close tx tagged with the provisional ERC-8021 tag
//      (decodeTag verified).
//
// What this does NOT do (explicit):
// - No Altana session grant: DESIGNED-ONLY (Task 3.1); the live grant is
//   BLOCKED (relay insufficient_funds). The close is executed by the test
//   harness (lender EOA), not a session key. The binding under test is
//   on-chain in close(), which is what this control proves.
// - No live Textile firm quote / swap: the settlement is funded with
//   converted cNGN + unspent USDT only (Task 4.2 fixture), not a live swap.
// - No payout to an independent recipient: RECIPIENT-DEV is TEST/DEV only.
// - No Sepolia (BLOCKED, unfunded), no mainnet broadcast, no real funds.
//
// Re-run safety: the test restores the registry delegate to the agent
// wallet at the end (rotate-back), so the shared fork state — and the
// identity/payout suites that depend on getAgentWallet(10310) — is left
// as found. A re-run first rotates back if a previous run left the
// replacement wallet in place.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');
const { createPublicClient, createWalletClient, http } = require('viem');
const { celo } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');
const { fixture, prove } = require('../src/proof/proof.cjs');
const { executePayout, ERC8021_TAG, USDT, CNGN, FORK_RPC } = require('../src/payout/textile.cjs');
const { decodeTag } = require('../src/attribution/tag.cjs');

// Anvil default test keys — well-known, public, fork-only. Never real funds.
const LENDER_PK = '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d';
const LENDER = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8'; // Anvil account 1, governed lender
const DEPLOYER = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'; // Anvil account 0
// RECIPIENT-DEV — TEST/DEV address only, never an independent recipient.
const RECIPIENT_DEV = '0xC933D26230F9D2124b315b037c71d7DC7271EFBF';
// Replacement agent: the forge rotation pair (test/PerQuoteBinding.t.sol
// NEW_AGENT_PK). Same key, same address — no new key material introduced.
const REPLACEMENT_PK = '0x1111111111111111111111111111111111111111111111111111111111111111';
const REPLACEMENT = '0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A';

const REGISTRY = '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432';
const AGENT_ID = 10310n;

const AMOUNT_IN = 100_000_000n;
const ADVANCE = 160_000_000n;
const FACE = 200_000_000n;
const CNGN_FUNDED = 170_000_000n;
const USDT_FUNDED = 25_000_000n; // == AMOUNT_IN - 75_000_000n spent
const BUSINESS = 7n;
// Above the per-quote bound: the proof binds advance 160 (80% of face).
const ADVANCE_ABOVE_BOUND = 170_000_000n;

const REPO_ROOT = path.join(__dirname, '..');
const FOUNDRY_PATH = `${path.join(process.env.HOME || '/home/hatch', '.foundry', 'bin')}:${process.env.PATH || ''}`;

// Recorded trace: every tx hash / revert reason / amount the evidence file
// must cite. Filled in by the tests below, written out by the last test.
const TRACE = {
  anvilPid: 1817,
  forkBlockAtStart: null,
  verifier: null,
  verifierTx: null,
  settlement: null,
  settlementTx: null,
  setDelegateSourceTx: null,
  delegateBefore: null,
  denials: [], // { id, mutation, txHash, reason }
  rotationTx: null,
  rotationDeadline: null,
  closeTx: null,
  closeBlock: null,
  closeTag: null,
  recipientCngnGain: null,
  lenderUsdtGain: null,
  resetRotationTx: null,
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

const BINDING_REASONS = [
  'WrongQuoteHash', 'AcceptNotCurrentDelegate', 'InvalidProof', 'WrongLenderSignature',
  'QuoteExpired', 'DelegateUnset', 'Denied', 'TagAlreadyFinanced', 'NonceAlreadyUsed', 'PayoutFailed',
];

function publicClient() {
  return createPublicClient({ chain: celo, transport: http(FORK_RPC) });
}

function loadAgentKey() {
  const raw = fs.readFileSync(path.join(REPO_ROOT, 'wallets', 'agent.key'), 'utf8').trim();
  return raw.startsWith('0x') ? raw : `0x${raw}`;
}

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

const EIP1967_IMPL = 'b53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103';
const EIP1967_ADMIN = '360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const BALANCE_OF = '0x70a08231';

async function dealToken(token, to, amount) {
  const tracer = `{ retVal: [], step: function(log) { if (log.op.toString() === 'SLOAD') { this.retVal.push(log.stack.peek(0).toString(16)); } }, fault: function(){}, result: function(){ return this.retVal; } }`;
  const data = BALANCE_OF + to.slice(2).padStart(64, '0');
  const slots = await rpc('debug_traceCall', [{ to: token, data }, 'latest', { tracer }]);
  const mappingSlot = slots
    .map((s) => s.toLowerCase().padStart(64, '0'))
    .find((s) => s !== EIP1967_IMPL && s !== EIP1967_ADMIN);
  assert(mappingSlot, `no balance mapping slot traced for ${token}`);
  await rpc('anvil_setStorageAt', [token, '0x' + mappingSlot, '0x' + amount.toString(16).padStart(64, '0')]);
  assert.equal(await tokenBalance(token, to), amount, `deal failed for ${token}`);
}

async function tokenBalance(token, who) {
  return publicClient().readContract({
    address: token,
    abi: [{ name: 'balanceOf', type: 'function', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] }],
    functionName: 'balanceOf',
    args: [who],
  });
}

// --- fresh deployment (forge, from the pinned commit) -----------------------

function forge(cmd, env = {}) {
  return execSync(cmd, {
    cwd: REPO_ROOT,
    env: { ...process.env, PATH: FOUNDRY_PATH, ...env },
    encoding: 'utf8',
    timeout: 180_000,
  });
}

async function deployFresh() {
  const verifierOut = forge(
    `forge create src/proof/Groth16Verifier.sol:Groth16Verifier --rpc-url ${FORK_RPC} --unlocked --from ${DEPLOYER} --broadcast`
  );
  const verifier = (verifierOut.match(/Deployed to:\s+(0x[0-9a-fA-F]{40})/) || [])[1];
  const verifierTx = (verifierOut.match(/Transaction hash:\s+(0x[0-9a-f]{64})/) || [])[1];
  assert(verifier && verifierTx, `verifier deploy output unparsed:\n${verifierOut}`);
  const scriptOut = forge(
    `forge script src/contracts/Deployment.s.sol:DeployInvoiceCloseCelo --rpc-url ${FORK_RPC} --unlocked --sender ${DEPLOYER} --broadcast`,
    { AGENT_ID: '10310', PAYOUT: RECIPIENT_DEV, VERIFIER: verifier }
  );
  assert(scriptOut.includes('ONCHAIN EXECUTION COMPLETE') || scriptOut.includes('transactions'), `settlement deploy failed:\n${scriptOut}`);
  const run = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'broadcast', 'Deployment.s.sol', '42220', 'run-latest.json'), 'utf8'));
  const receipts = run.receipts || [];
  assert.equal(receipts.length, 2, `expected 2 broadcast receipts, got ${receipts.length}`);
  const create = receipts.find((r) => r.contractAddress);
  const setSource = receipts.find((r) => !r.contractAddress);
  assert(create && setSource, 'broadcast receipts missing create/setDelegateSource');
  assert.equal(create.status, '0x1', 'settlement create tx failed');
  assert.equal(setSource.status, '0x1', 'setDelegateSource tx failed');
  return {
    verifier,
    verifierTx,
    settlement: create.contractAddress,
    settlementTx: create.transactionHash,
    setDelegateSourceTx: setSource.transactionHash,
  };
}

// --- close args (quote + proof + signatures) --------------------------------

const split = (hex) => ({ v: Number('0x' + hex.slice(-2)), r: '0x' + hex.slice(2, 66), s: '0x' + hex.slice(66, 130) });

async function buildGoodClose(settlement, nonce, agentKey) {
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
    asset: BigInt(CNGN),
    advance: ADVANCE,
    quote,
    // Fresh invoiceId per run: the circuit tag is Poseidon(issuerX,
    // issuerY, invoiceId), so a fixed invoiceId would reuse the tag and a
    // re-run would revert TagAlreadyFinanced on the fresh deployment's
    // fork-persistent state only if the same deployment were reused — the
    // fresh deployment is new, but a fresh tag per run keeps the trace
    // unambiguous either way.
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
  const domain = { name: 'InvoiceClose', version: '1', chainId: 42220, verifyingContract: settlement };
  const lenderAccount = privateKeyToAccount(LENDER_PK);
  const lenderSignature = split(await lenderAccount.signTypedData({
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
  }));
  const acceptance = await client.readContract({
    address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'acceptanceDigest', args: [quote, tag],
  });
  const agentAccount = privateKeyToAccount(agentKey);
  const agentSignature = split(await agentAccount.signTypedData({
    domain,
    types: { Accept: [{ name: 'quote', type: 'bytes32' }, { name: 'invoiceTag', type: 'uint256' }] },
    primaryType: 'Accept',
    message: { quote, invoiceTag: tag },
  }));
  return { terms, proof, tag, quote, lenderSignature, agentSignature };
}

async function resignForTerms(settlement, terms, tag, agentKey) {
  // Fresh lender + agent signatures for MUTATED terms (same proof/tag).
  // Without these, a stale signature would revert WrongLenderSignature /
  // AcceptNotCurrentDelegate before the quote-hash check is reached, and
  // the attempt would be wrong in TWO ways instead of one.
  const client = publicClient();
  const quote = await client.readContract({
    address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'quoteDigest', args: [terms],
  });
  const domain = { name: 'InvoiceClose', version: '1', chainId: 42220, verifyingContract: settlement };
  const lenderAccount = privateKeyToAccount(LENDER_PK);
  const lenderSignature = split(await lenderAccount.signTypedData({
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
  }));
  const acceptance = await client.readContract({
    address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'acceptanceDigest', args: [quote, tag],
  });
  const agentAccount = privateKeyToAccount(agentKey);
  const agentSignature = split(await agentAccount.signTypedData({
    domain,
    types: { Accept: [{ name: 'quote', type: 'bytes32' }, { name: 'invoiceTag', type: 'uint256' }] },
    primaryType: 'Accept',
    message: { quote, invoiceTag: tag },
  }));
  return { lenderSignature, agentSignature };
}

// --- broadcast a close and surface its on-chain revert reason ---------------

async function attemptClose(settlement, terms, lenderSignature, agentSignature, proof) {
  const client = publicClient();
  const lenderAccount = privateKeyToAccount(LENDER_PK);
  const wallet = createWalletClient({ account: lenderAccount, chain: celo, transport: http(FORK_RPC) });
  // Explicit gas: no estimation step (estimation on a reverting tx is
  // client-dependent). The denials revert before the Groth16 verifier, so
  // 1M gas is ample.
  const txHash = await wallet.writeContract({
    address: settlement, abi: CLOSE_ABI, functionName: 'close',
    args: [terms, lenderSignature, agentSignature, proof], gas: 1_000_000n,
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
  return { txHash, reason };
}

// --- ERC-8004 rotation -------------------------------------------------------
// Real registry semantics (IdentityRegistryUpgradeable v2.0.0, verified
// against the deployed implementation bytecode: typehash
// keccak256("AgentWalletSet(uint256 agentId,address newWallet,address
// owner,uint256 deadline)") is present on-chain; domain
// ("ERC8004IdentityRegistry","1",42220,registry) confirmed via
// eip712Domain()): setAgentWallet(agentId, newWallet, deadline, signature)
// — the NEW wallet signs AgentWalletSet (proving control), the NFT owner
// sends the tx, deadline must be <= now + 5 minutes.

async function rotateWallet(newWallet, newWalletKey, ownerKey) {
  const client = publicClient();
  const owner = await client.readContract({
    address: REGISTRY, abi: REGISTRY_ABI, functionName: 'ownerOf', args: [AGENT_ID],
  });
  const block = await client.getBlock();
  const deadline = block.timestamp + 240n; // 4 min: inside the 5-min max window
  const newWalletAccount = privateKeyToAccount(newWalletKey);
  const signature = await newWalletAccount.signTypedData({
    domain: { name: 'ERC8004IdentityRegistry', version: '1', chainId: 42220, verifyingContract: REGISTRY },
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
  const ownerAccount = privateKeyToAccount(ownerKey);
  const wallet = createWalletClient({ account: ownerAccount, chain: celo, transport: http(FORK_RPC) });
  const txHash = await wallet.writeContract({
    address: REGISTRY, abi: REGISTRY_ABI, functionName: 'setAgentWallet',
    args: [AGENT_ID, newWallet, deadline, signature],
  });
  const receipt = await client.waitForTransactionReceipt({ hash: txHash });
  assert.equal(receipt.status, 'success', `setAgentWallet tx ${txHash} failed`);
  const after = await client.readContract({
    address: REGISTRY, abi: REGISTRY_ABI, functionName: 'getAgentWallet', args: [AGENT_ID],
  });
  assert.equal(after.toLowerCase(), newWallet.toLowerCase(), 'getAgentWallet did not move to the new wallet');
  return { txHash, deadline };
}

async function currentDelegate(settlement) {
  return publicClient().readContract({
    address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'currentDelegate', args: [],
  });
}

// --- shared run state --------------------------------------------------------

let S = null; // { settlement, nonce, good, agentKey, agentWallet }

test('fresh deployment: verifier + settlement with payout RECIPIENT-DEV (test/dev), delegate wired to agentId 10310', { timeout: 300_000 }, async () => {
  const agentKey = loadAgentKey();
  const agentWallet = privateKeyToAccount(agentKey).address;
  TRACE.forkBlockAtStart = await publicClient().getBlockNumber();
  const d = await deployFresh();
  Object.assign(TRACE, d);
  const client = publicClient();
  assert((await client.getCode({ address: d.verifier })).length > 2, 'verifier has no code');
  assert((await client.getCode({ address: d.settlement })).length > 2, 'settlement has no code');
  assert.equal(
    (await client.readContract({ address: d.settlement, abi: SETTLEMENT_READ_ABI, functionName: 'delegateRegistry', args: [] })).toLowerCase(),
    REGISTRY.toLowerCase(), 'delegate registry mismatch'
  );
  assert.equal(
    await client.readContract({ address: d.settlement, abi: SETTLEMENT_READ_ABI, functionName: 'delegateAgentId', args: [] }),
    AGENT_ID, 'delegate agentId mismatch'
  );
  const delegate = await currentDelegate(d.settlement);
  TRACE.delegateBefore = delegate;
  // Re-run safety: a previous run leaves the replacement wallet in place.
  // Rotate back to the agent wallet first so the denials below test the
  // PRE-replacement agent.
  if (delegate.toLowerCase() !== agentWallet.toLowerCase()) {
    const back = await rotateWallet(agentWallet, agentKey, agentKey);
    TRACE.resetRotationTx = back.txHash;
    assert.equal((await currentDelegate(d.settlement)).toLowerCase(), agentWallet.toLowerCase());
  }
  assert.equal((await currentDelegate(d.settlement)).toLowerCase(), agentWallet.toLowerCase(), 'currentDelegate() is not the agent wallet');
  // Fund exactly as FUNDING_MODEL.md pins: converted cNGN + unspent USDT
  // only; the spent portion never enters the contract.
  await dealToken(CNGN, d.settlement, CNGN_FUNDED);
  await dealToken(USDT, d.settlement, USDT_FUNDED);
  const nonce = BigInt(Date.now());
  const good = await buildGoodClose(d.settlement, nonce, agentKey);
  S = { settlement: d.settlement, nonce, good, agentKey, agentWallet };
});

test('denial (a): pre-replacement agent, advance above the proof-bound 80% reverts WrongQuoteHash', { timeout: 300_000 }, async () => {
  assert(S, 'fresh deployment test must run first');
  const { settlement, good, agentKey } = S;
  // Wrong in EXACTLY ONE WAY: same proof, same economics except the
  // advance asked for (170 > the 160 the proof binds). Fresh lender +
  // agent signatures for the mutated quote, so no signature check can
  // fire first.
  const terms = { ...good.terms, advance: ADVANCE_ABOVE_BOUND };
  const { lenderSignature, agentSignature } = await resignForTerms(settlement, terms, good.tag, agentKey);
  const { txHash, reason } = await attemptClose(settlement, terms, lenderSignature, agentSignature, good.proof);
  assert.equal(reason, 'WrongQuoteHash', `denial (a) reverted for ${reason}, not WrongQuoteHash`);
  const client = publicClient();
  assert.equal(await client.readContract({ address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'financed', args: [good.tag] }), false, 'failed close consumed the tag');
  assert.equal(await client.readContract({ address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'usedQuote', args: [good.terms.nonce] }), false, 'failed close consumed the nonce');
  TRACE.denials.push({ id: 'a', mutation: 'advance 170,000,000 (> proof-bound 160,000,000 = 80% of face 200,000,000), same proof, fresh lender + agent signatures', txHash, reason });
});

test('denial (b): pre-replacement agent, quote outside the proof-bound invoice hash reverts WrongQuoteHash', { timeout: 300_000 }, async () => {
  assert(S, 'fresh deployment test must run first');
  const { settlement, good, agentKey } = S;
  // Wrong in EXACTLY ONE WAY: same proof, same economics, but a fresh
  // nonce — the presented quote digest falls outside what the proof's
  // quoteHi/quoteLo bind. Fresh signatures so only the quote-hash check
  // can fire.
  const terms = { ...good.terms, nonce: good.terms.nonce + 1n };
  const { lenderSignature, agentSignature } = await resignForTerms(settlement, terms, good.tag, agentKey);
  const { txHash, reason } = await attemptClose(settlement, terms, lenderSignature, agentSignature, good.proof);
  assert.equal(reason, 'WrongQuoteHash', `denial (b) reverted for ${reason}, not WrongQuoteHash`);
  const client = publicClient();
  assert.equal(await client.readContract({ address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'financed', args: [good.tag] }), false, 'failed close consumed the tag');
  assert.equal(await client.readContract({ address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'usedQuote', args: [terms.nonce] }), false, 'failed close consumed the mutated nonce');
  TRACE.denials.push({ id: 'b', mutation: 'fresh nonce (quote digest differs from the proof-bound digest), same advance/recipient/deadline, same proof, fresh lender + agent signatures', txHash, reason });
});

test('rotation: setAgentWallet rotates the delegate to the replacement agent for the SAME agentId', { timeout: 300_000 }, async () => {
  assert(S, 'fresh deployment test must run first');
  const { settlement, agentKey } = S;
  const { txHash, deadline } = await rotateWallet(REPLACEMENT, REPLACEMENT_PK, agentKey);
  TRACE.rotationTx = txHash;
  TRACE.rotationDeadline = deadline.toString();
  assert.equal((await currentDelegate(settlement)).toLowerCase(), REPLACEMENT.toLowerCase(), 'currentDelegate() did not move to the replacement agent');
  // The delegate source was NOT re-pointed: same registry + agentId.
  const client = publicClient();
  assert.equal(
    (await client.readContract({ address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'delegateRegistry', args: [] })).toLowerCase(),
    REGISTRY.toLowerCase(), 'delegate source re-pointed during rotation'
  );
  assert.equal(
    await client.readContract({ address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'delegateAgentId', args: [] }),
    AGENT_ID, 'delegate agentId changed during rotation'
  );
});

test('denial (c): rotated-out agent Accept reverts AcceptNotCurrentDelegate', { timeout: 300_000 }, async () => {
  assert(S, 'fresh deployment test must run first');
  const { settlement, good, agentKey } = S;
  // Wrong in EXACTLY ONE WAY: the quote, proof, lender signature and
  // funding are all valid; only the Accept is from the rotated-out agent.
  const { txHash, reason } = await attemptClose(settlement, good.terms, good.lenderSignature, good.agentSignature, good.proof);
  assert.equal(reason, 'AcceptNotCurrentDelegate', `denial (c) reverted for ${reason}, not AcceptNotCurrentDelegate`);
  const client = publicClient();
  assert.equal(await client.readContract({ address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'financed', args: [good.tag] }), false, 'failed close consumed the tag');
  assert.equal(await client.readContract({ address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'usedQuote', args: [good.terms.nonce] }), false, 'failed close consumed the nonce');
  TRACE.denials.push({ id: 'c', mutation: 'Accept signed by the rotated-out (pre-replacement) agent; same quote, same proof, same lender signature', txHash, reason });
});

test('replacement close: same quote and proof pays the exact advance to RECIPIENT-DEV (test/dev) and returns the excess USDT to the lender, tagged', { timeout: 300_000 }, async () => {
  assert(S, 'fresh deployment test must run first');
  const { settlement, good } = S;
  // The replacement agent's Accept over the SAME quote + tag.
  const client = publicClient();
  const domain = { name: 'InvoiceClose', version: '1', chainId: 42220, verifyingContract: settlement };
  const replacementAccount = privateKeyToAccount(REPLACEMENT_PK);
  const replacementSignature = split(await replacementAccount.signTypedData({
    domain,
    types: { Accept: [{ name: 'quote', type: 'bytes32' }, { name: 'invoiceTag', type: 'uint256' }] },
    primaryType: 'Accept',
    message: { quote: good.quote, invoiceTag: good.tag },
  }));
  const recipientBefore = await tokenBalance(CNGN, RECIPIENT_DEV);
  const lenderBefore = await tokenBalance(USDT, LENDER);
  const { txHash, blockNumber } = await executePayout({
    rpcUrl: FORK_RPC,
    settlement,
    lenderPrivateKey: LENDER_PK,
    terms: good.terms,
    lenderSignature: good.lenderSignature,
    agentSignature: replacementSignature,
    proof: good.proof,
  });
  assert.match(txHash, /^0x[0-9a-f]{64}$/);
  TRACE.closeTx = txHash;
  TRACE.closeBlock = blockNumber.toString();
  TRACE.closeTag = await decodeTag(txHash);
  assert.equal(TRACE.closeTag, ERC8021_TAG, `close tx did not decode back to the attribution tag (got ${TRACE.closeTag})`);
  const recipientGain = (await tokenBalance(CNGN, RECIPIENT_DEV)) - recipientBefore;
  const lenderGain = (await tokenBalance(USDT, LENDER)) - lenderBefore;
  TRACE.recipientCngnGain = recipientGain.toString();
  TRACE.lenderUsdtGain = lenderGain.toString();
  assert.equal(recipientGain, ADVANCE, 'recipient cNGN gain != advance');
  assert.equal(lenderGain, USDT_FUNDED, 'lender USDT gain != unspent excess');
  assert(lenderGain < AMOUNT_IN, 'lender gained full amountIn: over-refund');
  assert.equal(await tokenBalance(USDT, settlement), 0n, 'contract USDT not swept to zero');
  assert.equal(
    await client.readContract({ address: settlement, abi: SETTLEMENT_READ_ABI, functionName: 'financed', args: [good.tag] }),
    true, 'tag not consumed'
  );
});

test('cleanup: rotate the delegate back to the agent wallet, then write evidence/replacement.md from the recorded trace', { timeout: 300_000 }, async () => {
  assert(S, 'fresh deployment test must run first');
  const { settlement, agentKey, agentWallet } = S;
  const back = await rotateWallet(agentWallet, agentKey, agentKey);
  TRACE.resetRotationTx = back.txHash;
  assert.equal((await currentDelegate(settlement)).toLowerCase(), agentWallet.toLowerCase(), 'delegate was not restored to the agent wallet');
  assert(TRACE.denials.length === 3, `expected 3 recorded denials, got ${TRACE.denials.length}`);
  assert(TRACE.closeTx, 'no replacement close tx recorded');
  const md = `# Agent-replacement negative control — Task 5.1 (recorded trace)

Anvil fork only (PID ${TRACE.anvilPid}, chain 42220, \`http://127.0.0.1:8545\`);
fork block ${TRACE.forkBlockAtStart} at run start. No Sepolia, no mainnet
broadcast, no real funds. Verdict: **PASS** — the denials held and the
replacement close paid the exact advance. The claim is NOT falsified.

## Fresh deployment (this trace only)

Deployed fresh from the pinned commit for this recorded run. The previous
bound settlement \`0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94\` was NOT used:
its \`config.payout\` is Anvil account 2 (constructor-only, no setter) and
it holds leftover 170M cNGN + 25M USDT from Task 4.2's refusal-test setup
funding.

| Field | Value |
|---|---|
| Groth16 verifier (Phase 1, redeployed) | \`${TRACE.verifier}\` |
| Verifier create tx | \`${TRACE.verifierTx}\` |
| Settlement (Phase 4, redeployed) | \`${TRACE.settlement}\` |
| Settlement create tx | \`${TRACE.settlementTx}\` |
| setDelegateSource tx | \`${TRACE.setDelegateSourceTx}\` |
| config.payout | \`${RECIPIENT_DEV}\` — RECIPIENT-DEV, **TEST/DEV only, never an independent recipient** |
| Delegate source | registry \`${REGISTRY}\`, agentId \`10310\` |
| currentDelegate() before rotation | \`${TRACE.delegateBefore}\` (the agent wallet) |
${TRACE.resetRotationTx && S ? `| Delegate restored after the run | rotate-back tx \`${TRACE.resetRotationTx}\` |` : ''}

## Pre-replacement denials (each wrong in exactly one way)

| # | Mutation | Close tx | Receipt | Revert reason |
|---|---|---|---|---|
${TRACE.denials.map((d) => `| (${d.id}) | ${d.mutation} | \`${d.txHash}\` | reverted | \`${d.reason}\` |`).join('\n')}

Denial (a): advance 170,000,000 asked for against a proof that binds
160,000,000 (80% of face 200,000,000). Denial (b): a fresh nonce, so the
presented quote digest falls outside the proof's quoteHi/quoteLo binding.
Both carry fresh lender + agent signatures for the mutated quote, so no
signature check can fire first — the revert reason is the binding reason.
Denial (c) is post-rotation: the quote, proof, lender signature and
funding are all valid; only the Accept is from the rotated-out agent.
Every failed close left the tag and nonce unconsumed (asserted in-test),
so the same quote and proof remained closable afterwards.

## Rotation

| Field | Value |
|---|---|
| Rotation tx | \`${TRACE.rotationTx}\` |
| AgentId | \`10310\` (unchanged — same agentId, no re-pointing of the delegate source) |
| Old delegate | \`${S.agentWallet}\` (pre-replacement agent wallet) |
| New delegate | \`${REPLACEMENT}\` (replacement agent; forge rotation pair, \`test/PerQuoteBinding.t.sol\` NEW_AGENT_PK) |
| Mechanism | real ERC-8004 \`setAgentWallet(agentId, newWallet, deadline, signature)\`: the replacement wallet proves control with an EIP-712 \`AgentWalletSet(agentId, newWallet, owner, deadline)\` signature (domain \`ERC8004IdentityRegistry\`/\`1\`/42220/registry; deadline ${TRACE.rotationDeadline}, inside the registry's 5-minute max window); the NFT owner sends the tx. Typehash verified present in the deployed implementation bytecode. |
| currentDelegate() after rotation | \`${REPLACEMENT}\` (verified in-test; delegate source registry + agentId unchanged) |

## Replacement close (same quote, same proof)

| Field | Value |
|---|---|
| Close tx | \`${TRACE.closeTx}\` |
| Block | \`${TRACE.closeBlock}\` |
| ERC-8021 tag on the close tx | \`${TRACE.closeTag}\` (provisional \`celo_6da5a2dee2e2\`, via the \`executePayout\` dataSuffix path; \`decodeTag\` verified) |
| Paid to RECIPIENT-DEV (TEST/DEV) | exactly \`${TRACE.recipientCngnGain}\` cNGN = the advance (160,000,000) |
| Excess USDT returned to the lender | \`${TRACE.lenderUsdtGain}\` USDT = the unspent excess (25,000,000; strictly less than amountIn 100,000,000 — no over-refund) |
| Contract USDT after close | \`0\` (whole balance swept) |

## What did NOT run live (explicit)

- **Altana session grant: NOT run.** The session is DESIGNED-ONLY (Task
  3.1); the live grant is BLOCKED (relay \`insufficient_funds\`). The
  close above was executed by the test harness (lender EOA via
  \`executePayout\`), not a session key. The binding enforcement under
  test is on-chain in \`close()\`, which is what this control proves.
- **Textile firm quote / swap: NOT run.** No live firm quote exists
  (BLOCKED, Jason-only). The settlement was funded with converted cNGN +
  unspent USDT only (Task 4.2 fixture), so this trace proves the
  close-side settlement given converted balances, not the swap.
- **No payout to an independent recipient.** RECIPIENT-DEV is a
  team-generated TEST/DEV address. No payout to it is presented anywhere
  as an independent-recipient payout; the named, consented, independent
  recipient is still TBD and needs a redeploy with payout set to it.

## Verdict

**PASS.** Denials (a), (b) and (c) reverted for the binding reasons
(\`WrongQuoteHash\`, \`WrongQuoteHash\`, \`AcceptNotCurrentDelegate\`) with
tx hashes above, and the replacement agent closed with the same quote
and proof, paying the exact advance. No pre-replacement attempt
succeeded, so the agent-replacement claim is NOT falsified.
`;
  const outPath = path.join(REPO_ROOT, 'evidence', 'replacement.md');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, md);
  for (const d of TRACE.denials) assert(md.includes(d.txHash), `evidence file missing denial tx ${d.txHash}`);
  assert(md.includes(TRACE.closeTx), 'evidence file missing close tx');
  assert(md.includes(TRACE.rotationTx), 'evidence file missing rotation tx');
  assert(md.includes('Verdict') && md.includes('PASS'), 'evidence file missing PASS verdict');
});

module.exports = { TRACE };
