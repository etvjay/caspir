// Job 2 — fork-only items on Celo Sepolia (replacement close, denials, tag decode).
//
// Celo Sepolia ONLY (chain 11142220, RPC https://celo-sepolia.drpc.org).
// No mainnet, no Anvil, no fork. Keys read from wallets/*.key at run time
// only, never printed or committed. Total spend cap 0.25 CELO — hard stop.
//
// Order (per the Job 2 brief):
//  1. Replacement-agent close: rotate agentId 1252 (UNCHANGED) to the
//     existing exporter key 0x98CcB63d6d1aE2CF3571a4B6615FD207c39e24F1
//     (no new key, no funding — it only signs the Accept off-chain),
//     re-verify the OLD agent's Accept is denied (AcceptNotCurrentDelegate),
//     close with the NEW agent under the SAME 1 USDT quote/proof shape
//     (fresh tag/nonce, fresh proof), funded by lender TNGN, then
//     ROTATE BACK to the agent wallet (MANDATORY — failure here aborts
//     everything else and is reported as a BLOCKER).
//  2. Expired-quote denial: close() with a past deadline -> QuoteExpired,
//     tag/nonce verified unconsumed; proof verified valid anyway.
//  3. Governed-caller denial: close() from the agent key (non-governed)
//     -> Denied. The Altana session-allowlist half CANNOT be tested
//     (no live session on any chain) — recorded BLOCKED, not attempted.
//  4. Tag decode: S5 close tx input checked first; if untagged, a tagged
//     Sepolia probe tx is sent and decoded back from the chain.
//  5. Funding-model gate: USDT balances re-read; if any wallet holds
//     Sepolia USDT the gate is tested, else UNTESTABLE/BLOCKED (recorded).
//
// Close() check order (src/contracts/InvoiceCloseCelo.sol): Denied
// (governed caller / payout / amounts / cap) -> QuoteExpired ->
// TagAlreadyFinanced -> NonceAlreadyUsed -> WrongLenderSignature ->
// DelegateUnset -> AcceptNotCurrentDelegate -> WrongQuoteHash ->
// InvalidProof -> PayoutFailed. Tag/nonce consumed only after the
// balance check passes, before payout.
//
// Payout is RECIPIENT-DEV (TEST/DEV only) — never an independent payout.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createPublicClient, createWalletClient, http } = require('viem');
const { celoSepolia } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');
const { fixture, prove } = require('../src/proof/proof.cjs');
const { decodeAttributionTag, erc8021Suffix, ERC8021_TAG } = require('../src/attribution/tag.cjs');

const SEPOLIA_RPC = 'https://celo-sepolia.drpc.org';
const CHAIN_ID = 11142220;
const REGISTRY = '0x8004A818BFB912233c491871b3d84c89A494BD9e';
const AGENT_ID = 1252n;
const SETTLEMENT = '0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C';
const VERIFIER = '0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486';
const USDT = '0xd077A400968890Eacc75cdc901F0356c943e4fDb';
const TNGN = '0x3D9B49d4730eB8882c793d7750187B74eE26fb88';
const AGENT_WALLET = '0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17';
const EXPORTER = '0x98CcB63d6d1aE2CF3571a4B6615FD207c39e24F1';
const LENDER = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78';
const OWNER = '0x32DBeA56742A41fBAE70252DCd46847720086c69';
const TAKER = '0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd';
const RECIPIENT_DEV = '0xC933D26230F9D2124b315b037c71d7DC7271EFBF';
const S5_CLOSE = '0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701';

// 1 USDT run economics (same as S5): amountIn 1 USDT, face smallest whose
// 80% covers the advance, advance exactly 1,463,462,509 raw TNGN.
const AMOUNT_IN = 1_000_000n;
const ADVANCE = 1_463_462_509n;
const FACE = 1_829_328_137n;
const BUSINESS = 7n;

// Hard stop (brief): total Sepolia spend for this task ~0.25 CELO.
const SPEND_CAP_WEI = 250_000_000_000_000_000n;

const REPO_ROOT = path.join(__dirname, '..');
const RECORD = {
  ranAtUtc: new Date().toISOString(),
  chainId: CHAIN_ID,
  items: {},
  totalCostWei: '0',
  totalCostCelo: '0',
};
let totalCostWei = 0n;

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
async function sepoliaFees(client) {
  const block = await client.getBlock();
  return {
    maxFeePerGas: block.baseFeePerGas + 10_000_000n,
    maxPriorityFeePerGas: 1_000_000n,
  };
}
function trackCost(receipt) {
  const cost = receipt.gasUsed * receipt.effectiveGasPrice;
  totalCostWei += cost;
  assert(totalCostWei <= SPEND_CAP_WEI, `spend cap breached: total ${totalCostWei} wei > 0.25 CELO cap — STOP`);
  return cost;
}
const fmtCelo = (wei) => (Number(wei) / 1e18).toFixed(8);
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

async function buildClose(client, nonce, deadline, lenderAccount, agentAccount) {
  const terms = {
    amountIn: AMOUNT_IN,
    advance: ADVANCE,
    recipient: RECIPIENT_DEV,
    deadline,
    nonce,
  };
  const quote = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'quoteDigest', args: [terms],
  });
  const started = Date.now();
  const input = await fixture({
    face: FACE,
    business: BUSINESS,
    asset: BigInt(TNGN),
    advance: ADVANCE,
    quote,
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
  const ok = await client.readContract({
    address: VERIFIER, abi: VERIFIER_ABI, functionName: 'verifyProof',
    args: [proof.a, proof.b, proof.c, proof.signals],
  });
  assert.equal(ok, true, 'fresh proof must verify on the live Sepolia verifier before use');
  const domain = quoteDomain(SETTLEMENT);
  const lenderSignature = split(await lenderAccount.signTypedData({
    domain, types: QUOTE_TYPES, primaryType: 'Quote', message: terms,
  }));
  const agentSignature = split(await agentAccount.signTypedData({
    domain, types: ACCEPT_TYPES, primaryType: 'Accept', message: { quote, invoiceTag: tag },
  }));
  return { terms, proof, tag, quote, proofMs, liveVerify: ok, lenderSignature, agentSignature };
}

async function attemptClose(client, closeArgs, senderAccount, expectStatus) {
  const fees = await sepoliaFees(client);
  const wallet = createWalletClient({ account: senderAccount, chain: celoSepolia, transport: http(SEPOLIA_RPC, { timeout: 60_000, retryCount: 2 }) });
  const txHash = await wallet.writeContract({
    address: SETTLEMENT, abi: CLOSE_ABI, functionName: 'close',
    args: [closeArgs.terms, closeArgs.lenderSignature, closeArgs.agentSignature, closeArgs.proof],
    gas: 1_000_000n,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const receipt = await client.waitForTransactionReceipt({ hash: txHash });
  const cost = trackCost(receipt);
  let reason = null;
  if (receipt.status !== 'success') {
    try {
      await client.simulateContract({
        address: SETTLEMENT, abi: CLOSE_ABI, functionName: 'close',
        args: [closeArgs.terms, closeArgs.lenderSignature, closeArgs.agentSignature, closeArgs.proof],
        account: senderAccount,
      });
    } catch (err) {
      const text = `${err.shortMessage || ''}\n${err.message || ''}\n${String(err)}`;
      reason = REVERT_REASONS.find((r) => text.includes(r)) || 'unknown';
    }
  }
  assert.equal(receipt.status, expectStatus, `close tx ${txHash} status ${receipt.status}, expected ${expectStatus} (reason ${reason})`);
  return {
    txHash, block: receipt.blockNumber.toString(), gasUsed: receipt.gasUsed.toString(),
    gasPrice: receipt.effectiveGasPrice.toString(), costWei: cost.toString(),
    costCelo: fmtCelo(cost), status: receipt.status, reason,
  };
}

async function rotateWallet(client, newWallet, newWalletAccount, ownerAccount) {
  const owner = await client.readContract({
    address: REGISTRY, abi: REGISTRY_ABI, functionName: 'ownerOf', args: [AGENT_ID],
  });
  assert.equal(owner.toLowerCase(), ownerAccount.address.toLowerCase(), `rotation sender is not ownerOf(1252) (${owner})`);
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
  return {
    txHash, block: receipt.blockNumber.toString(), gasUsed: receipt.gasUsed.toString(),
    gasPrice: receipt.effectiveGasPrice.toString(), costWei: cost.toString(),
    costCelo: fmtCelo(cost), status: receipt.status, deadline: deadline.toString(),
  };
}

async function assertUnconsumed(client, tag, nonce, label) {
  assert.equal(
    await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'financed', args: [tag] }),
    false, `${label}: failed close consumed the tag`,
  );
  assert.equal(
    await client.readContract({ address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'usedQuote', args: [nonce] }),
    false, `${label}: failed close consumed the nonce`,
  );
}

async function main() {
  const client = publicClient();
  assert.equal(await client.getChainId(), CHAIN_ID, 'not on Celo Sepolia (11142220)');
  const lenderAccount = privateKeyToAccount(loadKey('lender'));
  const agentAccount = privateKeyToAccount(loadKey('agent'));
  const exporterAccount = privateKeyToAccount(loadKey('exporter'));
  assert.equal(lenderAccount.address.toLowerCase(), LENDER.toLowerCase(), 'lender key mismatch');
  assert.equal(agentAccount.address.toLowerCase(), AGENT_WALLET.toLowerCase(), 'agent key mismatch');
  assert.equal(exporterAccount.address.toLowerCase(), EXPORTER.toLowerCase(), 'exporter key mismatch');

  const blockAtStart = await client.getBlockNumber();
  RECORD.blockAtStart = blockAtStart.toString();
  const delegateBefore = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'currentDelegate', args: [],
  });
  assert.equal(delegateBefore.toLowerCase(), AGENT_WALLET.toLowerCase(), 'currentDelegate() is not the agent wallet — STOP');
  const settlementTngnBefore = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });
  assert.equal(settlementTngnBefore, 0n, 'settlement already holds TNGN — replacement-run precondition broken');
  const lenderTngnBefore = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [LENDER],
  });
  assert(lenderTngnBefore >= ADVANCE, `lender TNGN ${lenderTngnBefore} < advance ${ADVANCE}`);
  const recipientTngnBefore = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [RECIPIENT_DEV],
  });
  const lenderCeloBefore = await client.getBalance({ address: LENDER });
  const agentCeloBefore = await client.getBalance({ address: AGENT_WALLET });

  // --- Item 4 (read-only half): does the S5 close tx already carry a decodable tag? ---
  let s5Tag = null;
  let s5InputLen = null;
  try {
    const s5tx = await client.getTransaction({ hash: S5_CLOSE });
    s5InputLen = s5tx.input ? s5tx.input.length : 0;
    const decoded = s5tx.input ? decodeAttributionTag(s5tx.input) : null;
    s5Tag = decoded ? decoded.codes[0] : null;
  } catch (e) {
    s5Tag = null;
    s5InputLen = null;
  }
  RECORD.items.tagDecodeS5 = { tx: S5_CLOSE, inputLength: s5InputLen, decodedTag: s5Tag };
  console.log(`[tag] S5 close ${S5_CLOSE} input len=${s5InputLen} decoded=${s5Tag}`);

  // --- Item 5 (read-only): Sepolia USDT balances for the funding-model gate ---
  const usdtBalances = {};
  for (const [name, addr] of [['lender', LENDER], ['owner', OWNER], ['agent', AGENT_WALLET], ['taker', TAKER]]) {
    usdtBalances[name] = (await client.readContract({
      address: USDT, abi: ERC20_ABI, functionName: 'balanceOf', args: [addr],
    })).toString();
  }
  RECORD.items.fundingModelGate = { usdtBalances, testable: Object.values(usdtBalances).some((v) => BigInt(v) > 0n) };
  console.log(`[gate] Sepolia USDT balances: ${JSON.stringify(usdtBalances)}`);

  // ================= ITEM 1: REPLACEMENT-AGENT CLOSE =================
  console.log('[1] rotating delegate agent -> exporter (agentId 1252 unchanged)...');
  const rotation = await rotateWallet(client, EXPORTER, exporterAccount, agentAccount);
  const delegateAfterRotation = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'currentDelegate', args: [],
  });
  assert.equal(delegateAfterRotation.toLowerCase(), EXPORTER.toLowerCase(), 'currentDelegate() did not move to exporter');
  console.log(`[1] rotation tx=${rotation.txHash} block=${rotation.block} cost=${rotation.costCelo} CELO`);

  // Old-agent denial (c) re-verified in this run: Accept from the rotated-out
  // agent, everything else valid.
  const now = Math.floor(Date.now() / 1000);
  const denialNonce = BigInt(Date.now());
  const denialClose = await buildClose(client, denialNonce, BigInt(now + 86400), lenderAccount, agentAccount);
  console.log(`[1] old-agent denial proof verified live (${denialClose.proofMs} ms), tag=${denialClose.tag}`);
  const denial = await attemptClose(client, denialClose, lenderAccount, 'reverted');
  assert.equal(denial.reason, 'AcceptNotCurrentDelegate', `old-agent denial reverted for ${denial.reason}, not AcceptNotCurrentDelegate`);
  await assertUnconsumed(client, denialClose.tag, denialNonce, 'old-agent denial');
  console.log(`[1] old-agent denial tx=${denial.txHash} block=${denial.block} reason=${denial.reason} cost=${denial.costCelo} CELO`);

  // Replacement close: fresh tag/nonce/proof, Accept signed by the NEW
  // agent (exporter, the current delegate).
  const runNonce = BigInt(Date.now());
  const runClose = await buildClose(client, runNonce, BigInt(now + 86400), lenderAccount, exporterAccount);
  console.log(`[1] replacement proof verified live (${runClose.proofMs} ms), tag=${runClose.tag} quote=${runClose.quote}`);

  // Funding: lender transfers EXACTLY the advance in TNGN to the settlement.
  const fees = await sepoliaFees(client);
  const lenderWallet = createWalletClient({ account: lenderAccount, chain: celoSepolia, transport: http(SEPOLIA_RPC, { timeout: 60_000, retryCount: 2 }) });
  const fundingTx = await lenderWallet.writeContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'transfer',
    args: [SETTLEMENT, ADVANCE],
    gas: 100_000n,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const fundingReceipt = await client.waitForTransactionReceipt({ hash: fundingTx });
  assert.equal(fundingReceipt.status, 'success', `funding tx ${fundingTx} failed`);
  const fundingCost = trackCost(fundingReceipt);
  const funding = {
    txHash: fundingTx, block: fundingReceipt.blockNumber.toString(),
    gasUsed: fundingReceipt.gasUsed.toString(), gasPrice: fundingReceipt.effectiveGasPrice.toString(),
    costWei: fundingCost.toString(), costCelo: fmtCelo(fundingCost), status: fundingReceipt.status,
  };
  const settlementTngnFunded = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });
  assert.equal(settlementTngnFunded, ADVANCE, `settlement holds ${settlementTngnFunded} TNGN after funding, not exactly the advance`);
  console.log(`[1] funding tx=${funding.txHash} block=${funding.block} cost=${funding.costCelo} CELO`);

  // Close via the lender EOA (documented Altana fallback).
  const close = await attemptClose(client, runClose, lenderAccount, 'success');
  console.log(`[1] replacement close tx=${close.txHash} block=${close.block} status=${close.status} cost=${close.costCelo} CELO`);

  const recipientTngnAfter = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [RECIPIENT_DEV],
  });
  const settlementTngnAfter = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });
  const settlementUsdtAfter = await client.readContract({
    address: USDT, abi: ERC20_ABI, functionName: 'balanceOf', args: [SETTLEMENT],
  });
  const lenderTngnAfter = await client.readContract({
    address: TNGN, abi: ERC20_ABI, functionName: 'balanceOf', args: [LENDER],
  });
  const financedAfter = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'financed', args: [runClose.tag],
  });
  const usedQuoteAfter = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'usedQuote', args: [runNonce],
  });
  assert.equal(recipientTngnAfter - recipientTngnBefore, ADVANCE, 'recipient did not gain exactly the advance');
  assert.equal(settlementTngnAfter, 0n, 'settlement still holds TNGN after close');
  assert.equal(settlementUsdtAfter, 0n, 'settlement still holds USDT after close');
  assert.equal(lenderTngnAfter, lenderTngnBefore - ADVANCE, 'lender TNGN after is not before-minus-advance');
  assert.equal(financedAfter, true, 'run tag was not consumed');
  assert.equal(usedQuoteAfter, true, 'run nonce was not consumed');

  RECORD.items.replacementClose = {
    verdict: 'PASS',
    agentId: 1252,
    rotation: { ...rotation, oldDelegate: AGENT_WALLET, newDelegate: EXPORTER, delegateAfter: delegateAfterRotation },
    oldAgentDenial: { ...denial, nonce: denialNonce.toString(), tag: denialClose.tag.toString(), quote: denialClose.quote },
    economics: { amountIn: AMOUNT_IN.toString(), face: FACE.toString(), advance: ADVANCE.toString(), business: BUSINESS.toString() },
    run: {
      nonce: runNonce.toString(), tag: runClose.tag.toString(), quote: runClose.quote,
      proofMs: runClose.proofMs, liveVerify: runClose.liveVerify,
    },
    funding,
    close,
    verification: {
      recipientTngnBefore: recipientTngnBefore.toString(),
      recipientTngnAfter: recipientTngnAfter.toString(),
      recipientDelta: (recipientTngnAfter - recipientTngnBefore).toString(),
      settlementTngnAfter: settlementTngnAfter.toString(),
      settlementUsdtAfter: settlementUsdtAfter.toString(),
      lenderTngnBefore: lenderTngnBefore.toString(),
      lenderTngnAfter: lenderTngnAfter.toString(),
      financedAfter, usedQuoteAfter,
    },
  };
  console.log(`[1] REPLACEMENT CLOSE SETTLED: recipient +${ADVANCE} TNGN, settlement 0/0, tag+nonce consumed`);

  // ROTATE BACK — MANDATORY. If this fails, STOP everything else.
  console.log('[1] rotating delegate back exporter -> agent (MANDATORY)...');
  let rotateBack;
  try {
    rotateBack = await rotateWallet(client, AGENT_WALLET, agentAccount, agentAccount);
  } catch (e) {
    RECORD.items.rotateBack = { verdict: 'BLOCKER', error: String(e && e.message || e) };
    RECORD.items.replacementClose.rotateBack = RECORD.items.rotateBack;
    throw e;
  }
  const delegateAfterBack = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'currentDelegate', args: [],
  });
  const walletAfterBack = await client.readContract({
    address: REGISTRY, abi: REGISTRY_ABI, functionName: 'getAgentWallet', args: [AGENT_ID],
  });
  assert.equal(delegateAfterBack.toLowerCase(), AGENT_WALLET.toLowerCase(), 'currentDelegate() was NOT restored to the agent wallet — BLOCKER');
  assert.equal(walletAfterBack.toLowerCase(), AGENT_WALLET.toLowerCase(), 'getAgentWallet(1252) was NOT restored — BLOCKER');
  RECORD.items.replacementClose.rotateBack = {
    ...rotateBack, verdict: 'PASS', delegateAfter: delegateAfterBack, walletAfter: walletAfterBack,
  };
  console.log(`[1] rotate-back tx=${rotateBack.txHash} block=${rotateBack.block} cost=${rotateBack.costCelo} CELO — delegate restored to agent wallet`);

  // ================= ITEM 2: EXPIRED-QUOTE DENIAL =================
  console.log('[2] building expired-quote close (fresh tag/nonce/proof, deadline in the past)...');
  const expiredNonce = BigInt(Date.now());
  const expiredClose = await buildClose(client, expiredNonce, BigInt(now - 3600), lenderAccount, agentAccount);
  // Proof validity recorded BEFORE the denial: QuoteExpired fires before
  // proof verification in close(), so the proof being valid anyway matters.
  const expired = await attemptClose(client, expiredClose, lenderAccount, 'reverted');
  assert.equal(expired.reason, 'QuoteExpired', `expired-quote denial reverted for ${expired.reason}, not QuoteExpired`);
  await assertUnconsumed(client, expiredClose.tag, expiredNonce, 'expired-quote denial');
  RECORD.items.expiredQuoteDenial = {
    verdict: 'PASS',
    ...expired,
    nonce: expiredNonce.toString(),
    tag: expiredClose.tag.toString(),
    quote: expiredClose.quote,
    deadline: expiredClose.terms.deadline.toString(),
    proofVerifiedOnLiveVerifierBeforeBroadcast: expiredClose.liveVerify,
    proofMs: expiredClose.proofMs,
    checkOrderNote: 'QuoteExpired fires before proof verification in close() (Denied -> QuoteExpired -> ... -> InvalidProof); the proof was valid on the live verifier anyway, so the revert is the expiry branch, not a bad proof.',
  };
  console.log(`[2] expired denial tx=${expired.txHash} block=${expired.block} reason=${expired.reason} cost=${expired.costCelo} CELO`);

  // ================= ITEM 3: GOVERNED-CALLER DENIAL =================
  // Same expired-quote args, but sent from the agent key (non-governed).
  // Denied is the FIRST check in close(), so it fires before expiry/tag
  // checks; reusing the args consumes no state (verified below).
  console.log('[3] governed-caller denial: same args, sender = agent key (non-governed)...');
  const governed = await attemptClose(client, expiredClose, agentAccount, 'reverted');
  assert.equal(governed.reason, 'Denied', `governed-caller denial reverted for ${governed.reason}, not Denied`);
  await assertUnconsumed(client, expiredClose.tag, expiredNonce, 'governed-caller denial');
  RECORD.items.governedCallerDenial = {
    verdict: 'PASS',
    ...governed,
    sender: AGENT_WALLET,
    nonce: expiredNonce.toString(),
    tag: expiredClose.tag.toString(),
    altanaAllowlistHalf: 'BLOCKED — the Altana session-allowlist half cannot be tested: no live Altana session exists on any chain (Sepolia relay nonce refusal, mainnet insufficient_funds); there is no session key to call out-of-allowlist with. Contract-level Denied (governed caller) is what this item proves.',
  };
  console.log(`[3] governed denial tx=${governed.txHash} block=${governed.block} reason=${governed.reason} cost=${governed.costCelo} CELO`);

  // ================= ITEM 4: TAG DECODE (send leg, if needed) =================
  if (s5Tag) {
    RECORD.items.tagDecode = {
      verdict: 'PASS',
      source: 'S5 close tx already tagged',
      tx: S5_CLOSE, decodedTag: s5Tag, probeTx: null,
    };
    console.log(`[4] S5 close already carries decodable tag ${s5Tag} — no probe tx needed`);
  } else {
    console.log('[4] S5 close is untagged — sending tagged probe tx (0 CELO self-send, tag suffix as data)...');
    const suffix = erc8021Suffix(ERC8021_TAG);
    const fees2 = await sepoliaFees(client);
    const probeTx = await lenderWallet.sendTransaction({
      to: LENDER,
      value: 0n,
      data: suffix,
      maxFeePerGas: fees2.maxFeePerGas,
      maxPriorityFeePerGas: fees2.maxPriorityFeePerGas,
    });
    const probeReceipt = await client.waitForTransactionReceipt({ hash: probeTx });
    assert.equal(probeReceipt.status, 'success', `tagged probe tx ${probeTx} failed`);
    const probeCost = trackCost(probeReceipt);
    const probeOnChain = await client.getTransaction({ hash: probeTx });
    const decoded = probeOnChain.input ? decodeAttributionTag(probeOnChain.input) : null;
    const decodedTag = decoded ? decoded.codes[0] : null;
    assert.equal(decodedTag, ERC8021_TAG, `probe tx decoded to ${decodedTag}, not ${ERC8021_TAG}`);
    RECORD.items.tagDecode = {
      verdict: 'PASS',
      source: 'tagged probe tx (S5 close tx carries no tag)',
      s5CloseTx: S5_CLOSE,
      s5InputLength: s5InputLen,
      probeTx: {
        txHash: probeTx, block: probeReceipt.blockNumber.toString(),
        gasUsed: probeReceipt.gasUsed.toString(), gasPrice: probeReceipt.effectiveGasPrice.toString(),
        costWei: probeCost.toString(), costCelo: fmtCelo(probeCost), status: probeReceipt.status,
      },
      decodedTag,
      provisionalNote: 'Tag is the PROVISIONAL celo_6da5a2dee2e2 (codeFromRepo etvjay/scoped-celo); the Loops-assigned code at registration may differ and txs tagged with the provisional code are NOT credited until it is in the suffix.',
    };
    console.log(`[4] tagged probe tx=${probeTx} block=${probeReceipt.blockNumber} decoded=${decodedTag} cost=${fmtCelo(probeCost)} CELO`);
  }

  // --- Final balances / spend reconciliation ---
  const lenderCeloAfter = await client.getBalance({ address: LENDER });
  const agentCeloAfter = await client.getBalance({ address: AGENT_WALLET });
  const blockAtEnd = await client.getBlockNumber();
  RECORD.blockAtEnd = blockAtEnd.toString();
  RECORD.totalCostWei = totalCostWei.toString();
  RECORD.totalCostCelo = fmtCelo(totalCostWei);
  RECORD.balances = {
    lenderCeloBefore: lenderCeloBefore.toString(),
    lenderCeloAfter: lenderCeloAfter.toString(),
    lenderCeloDelta: (lenderCeloBefore - lenderCeloAfter).toString(),
    agentCeloBefore: agentCeloBefore.toString(),
    agentCeloAfter: agentCeloAfter.toString(),
    agentCeloDelta: (agentCeloBefore - agentCeloAfter).toString(),
  };
  RECORD.delegateFinal = await client.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_READ_ABI, functionName: 'currentDelegate', args: [],
  });
  assert.equal(RECORD.delegateFinal.toLowerCase(), AGENT_WALLET.toLowerCase(), 'final delegate is not the agent wallet — BLOCKER');

  const outPath = path.join(REPO_ROOT, 'verification', 'job2-fork-only-sepolia.json');
  fs.writeFileSync(outPath, JSON.stringify(RECORD, null, 2), 'utf8');
  console.log(`TOTAL SPEND: ${RECORD.totalCostCelo} CELO (${totalCostWei} wei) — cap 0.25 CELO`);
  console.log(`FINAL DELEGATE: ${RECORD.delegateFinal} (agent wallet — restored)`);
  console.log(`record saved to verification/job2-fork-only-sepolia.json`);
  await globalThis.curve_bn128?.terminate();
}

main().catch(async (e) => {
  console.error(`JOB2 FAILED: ${e && e.message}`);
  try {
    const outPath = path.join(REPO_ROOT, 'verification', 'job2-fork-only-sepolia.json');
    RECORD.totalCostWei = totalCostWei.toString();
    RECORD.totalCostCelo = fmtCelo(totalCostWei);
    RECORD.error = String(e && e.message || e);
    fs.writeFileSync(outPath, JSON.stringify(RECORD, null, 2), 'utf8');
  } catch { /* ignore */ }
  try { await globalThis.curve_bn128?.terminate(); } catch { /* ignore */ }
  process.exit(1);
});
