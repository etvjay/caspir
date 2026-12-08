// Mainnet close — DEAL 2 (classroom sample invoice INV-2026-1187, 0.2 USDT).
// Adapted from scripts/close-mainnet.cjs (deal 1). Differences: fresh
// settlement (deal 1's is CLOSED — tag financed, nonce consumed), amountIn
// 200,000 raw USDT (0.2 USDT, Jason 2026-12-08: shrunk from $1), face = the
// invoice TOTAL 5,412,625,000,000 raw cNGN (not ceil(advance/0.8) as in
// deal 1), invoiceId 20261187 (digits of INV-2026-1187), records in
// verification/deal2-*.json (deal-1 records are NEVER overwritten).
// Same pattern otherwise: lender-EOA close (Altana grant still failed —
// session DESIGNED-ONLY), proof bound to the on-chain quoteDigest, pre-flight
// simulate must revert PayoutFailed before any funding.
//
// Sequence (fail-closed at every step; a reverted close consumes neither
// tag nor nonce, so it can be retried after fixing the cause):
//   1. Pre-checks: settlement empty, delegate = agent wallet for 10324,
//      recipient cNGN before, nonce unused.
//   2. Terms: amountIn 1,000,000 (1 USDT), advance = the FIRM quote's
//      buyAmount (read from verification/mainnet-swap.json — the exact
//      converted cNGN, NOT the preview estimate), recipient = Simeon Jude,
//      deadline now + 3600 s, fresh random nonce.
//   3. Fresh Groth16 proof at face = ceil(advance / 0.8), business 7,
//      asset = real mainnet cNGN, bound to the on-chain quoteDigest.
//      Verified on the live mainnet verifier BEFORE use.
//   4. Lender signs the Quote (EIP-712, domain InvoiceClose/1/42220/
//      settlement); agent signs the Accept. Both read their digests from
//      the settlement itself.
//   5. Pre-flight simulate: it MUST revert with PayoutFailed and nothing
//      else — the checks run in order (Denied, QuoteExpired,
//      TagAlreadyFinanced, NonceAlreadyUsed, WrongLenderSignature,
//      DelegateUnset, AcceptNotCurrentDelegate, WrongQuoteHash,
//      InvalidProof, THEN PayoutFailed), so PayoutFailed proves every
//      binding check passes before any funds move. Any other revert:
//      STOP, do not fund.
//   6. Fund: the taker transfers exactly `advance` cNGN to the settlement
//      (the taker holds exactly the firm buyAmount after the swap).
//      NO USDT enters the settlement: amountIn was fully spent on the
//      conversion (unspent = 0); the taker's leftover 0.20455 USDT stays
//      in the taker. The close refunds 0 USDT.
//   7. Simulate again (must pass fully), then send close() from the
//      lender through the ONE tagged client. Wait for the receipt.
//   8. Verify: recipient cNGN += advance exactly; settlement 0 cNGN /
//      0 USDT; financed(tag) + usedQuote(nonce) true; Financed event
//      carries the signed quote digest; tag decodes on the close tx.
//
// The settlement has NO rescue/withdraw function: if the close could
// never succeed after funding, the cNGN would be stuck — which is why
// step 5 runs before step 6.
//
// Keys are read from wallets/*.key at run time only and never printed,
// logged, or committed. Prints a JSON summary and nothing else sensitive.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { erc20Abi } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');
const {
  buildTaggedClient,
  mainnetPublicClient,
  verifyTaggedTx,
  ASSIGNED_TAG,
} = require('../src/attribution/tagged-client.cjs');
const { fixture, prove, verify } = require('../src/proof/proof.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const LENDER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'lender.key');
const AGENT_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'agent.key');
const TAKER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'taker.key');
const SWAP_RECORD = path.join(REPO_ROOT, 'verification', 'deal2-swap.json');
const OUT_PATH = path.join(REPO_ROOT, 'verification', 'deal2-close.json');

const SETTLEMENT = '0x9c2f66f57a0f9317a249c9e0c9ed06d9b6c64616'; // DEAL 2 settlement, deployed 2026-12-08 (deploy 0x39835f83…, block 84810936; setDelegateSource 0xc91bd72b…, block 84810938). NEVER 0x8a725501… (deal 1, CLOSED) or 0x985e7623… (superseded, typo payout).
const VERIFIER = '0x6de72d84a3b6f8e9e053d4b97790613aa0fd4a01';
const LENDER = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78';
const AGENT = '0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17';
const TAKER = '0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd';
const RECIPIENT = '0x60fca230712c9b6aeedb96245d192198fc41ca9e'; // Simeon Jude
const USDT = '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e';
const CNGN = '0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f';
const AMOUNT_IN = 200_000n; // 0.2 USDT, raw units (deal 2, shrunk from $1)
const BUSINESS = 7n;
const FACE = 5_412_625_000_000n; // invoice TOTAL NGN 5,412,625 x 10^6 (INV-2026-1187)
const INVOICE_ID = 20261187n; // digits of INV-2026-1187

const SETTLEMENT_ABI = [
  { type: 'function', name: 'quoteDigest', stateMutability: 'view',
    inputs: [{ name: 't', type: 'tuple', components: [
      { name: 'amountIn', type: 'uint256' }, { name: 'advance', type: 'uint64' },
      { name: 'recipient', type: 'address' }, { name: 'deadline', type: 'uint64' },
      { name: 'nonce', type: 'uint256' },
    ] }], outputs: [{ name: '', type: 'bytes32' }] },
  { type: 'function', name: 'acceptanceDigest', stateMutability: 'view',
    inputs: [{ name: 'quote', type: 'bytes32' }, { name: 'tag', type: 'uint256' }],
    outputs: [{ name: '', type: 'bytes32' }] },
  { type: 'function', name: 'currentDelegate', stateMutability: 'view', inputs: [], outputs: [{ name: '', type: 'address' }] },
  { type: 'function', name: 'financed', stateMutability: 'view',
    inputs: [{ name: '', type: 'uint256' }], outputs: [{ name: '', type: 'bool' }] },
  { type: 'function', name: 'usedQuote', stateMutability: 'view',
    inputs: [{ name: '', type: 'uint256' }], outputs: [{ name: '', type: 'bool' }] },
  { type: 'function', name: 'close', stateMutability: 'nonpayable',
    inputs: [
      { name: 't', type: 'tuple', components: [
        { name: 'amountIn', type: 'uint256' }, { name: 'advance', type: 'uint64' },
        { name: 'recipient', type: 'address' }, { name: 'deadline', type: 'uint64' },
        { name: 'nonce', type: 'uint256' },
      ] },
      { name: 'lender', type: 'tuple', components: [
        { name: 'v', type: 'uint8' }, { name: 'r', type: 'bytes32' }, { name: 's', type: 'bytes32' },
      ] },
      { name: 'agent', type: 'tuple', components: [
        { name: 'v', type: 'uint8' }, { name: 'r', type: 'bytes32' }, { name: 's', type: 'bytes32' },
      ] },
      { name: 'p', type: 'tuple', components: [
        { name: 'a', type: 'uint256[2]' }, { name: 'b', type: 'uint256[2][2]' },
        { name: 'c', type: 'uint256[2]' }, { name: 'signals', type: 'uint256[9]' },
      ] },
    ], outputs: [] },
  { type: 'event', name: 'Financed',
    inputs: [
      { name: 'tag', type: 'uint256', indexed: true },
      { name: 'quote', type: 'bytes32', indexed: true },
      { name: 'recipient', type: 'address', indexed: true },
      { name: 'advance', type: 'uint256', indexed: false },
    ] },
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
  { type: 'function', name: 'verifyProof', stateMutability: 'view',
    inputs: [
      { name: 'a', type: 'uint256[2]' }, { name: 'b', type: 'uint256[2][2]' },
      { name: 'c', type: 'uint256[2]' }, { name: 'signals', type: 'uint256[9]' },
    ], outputs: [{ name: '', type: 'bool' }] },
];

function loadKey(p) {
  const raw = fs.readFileSync(p, 'utf8').trim();
  return raw.startsWith('0x') ? raw : `0x${raw}`;
}

const split = (hex) => ({ v: Number(`0x${hex.slice(-2)}`), r: `0x${hex.slice(2, 66)}`, s: `0x${hex.slice(66, 130)}` });

async function mainnetFees(client) {
  const block = await client.getBlock();
  const baseFee = block.baseFeePerGas;
  return {
    maxFeePerGas: (baseFee * 125n) / 100n + 1_000_000_000n,
    maxPriorityFeePerGas: 1_000_000_000n,
  };
}

async function main() {
  if (SETTLEMENT === '0x0000000000000000000000000000000000000000') {
    throw new Error('SETTLEMENT not set — deploy deal 2 first (scripts/deploy-settlement-deal2.cjs) and paste the address into this script');
  }
  const swap = JSON.parse(fs.readFileSync(SWAP_RECORD, 'utf8'));
  const advance = BigInt(swap.buyAmount);
  const face = FACE; // the invoice total, NOT ceil(advance/0.8) — deal 2 proves the advance against the real document face
  if ((face * 4n) / 5n < advance) throw new Error(`face ${face} does not cover advance ${advance} at 80%`);
  if ((face * 4n) / 5n < advance) throw new Error(`face ${face} does not cover advance ${advance} at 80%`);
  const publicClient = mainnetPublicClient();
  if ((await publicClient.getChainId()) !== 42220) throw new Error('expected chainId 42220');

  const lenderAccount = privateKeyToAccount(loadKey(LENDER_KEY_PATH));
  const agentAccount = privateKeyToAccount(loadKey(AGENT_KEY_PATH));
  const takerAccount = privateKeyToAccount(loadKey(TAKER_KEY_PATH));
  if (lenderAccount.address.toLowerCase() !== LENDER.toLowerCase()) throw new Error('lender key mismatch');
  if (agentAccount.address.toLowerCase() !== AGENT.toLowerCase()) throw new Error('agent key mismatch');
  if (takerAccount.address.toLowerCase() !== TAKER.toLowerCase()) throw new Error('taker key mismatch');
  const lenderClient = buildTaggedClient(loadKey(LENDER_KEY_PATH));
  const takerClient = buildTaggedClient(loadKey(TAKER_KEY_PATH));
  const fees = await mainnetFees(publicClient);

  // 1. Pre-checks.
  const [delegate, settleCngn, settleUsdt, recipCngnBefore, takerCngn] = await Promise.all([
    publicClient.readContract({ address: SETTLEMENT, abi: SETTLEMENT_ABI, functionName: 'currentDelegate' }),
    publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [SETTLEMENT] }),
    publicClient.readContract({ address: USDT, abi: erc20Abi, functionName: 'balanceOf', args: [SETTLEMENT] }),
    publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [RECIPIENT] }),
    publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
  ]);
  if (delegate.toLowerCase() !== AGENT.toLowerCase()) throw new Error(`currentDelegate() = ${delegate}, expected agent`);
  if (settleUsdt !== 0n) throw new Error(`settlement USDT not empty: ${settleUsdt}`);
  // Funding state: 0 = unfunded (fund in step 6); exactly `advance` =
  // already funded by a prior attempt whose post-funding read hit a stale
  // node (2026-12-07: funding tx 0x143b901c…, block 84728632, landed but
  // the balance read returned 0). Anything else: STOP, do not proceed.
  if (settleCngn !== 0n && settleCngn !== advance) throw new Error(`settlement cNGN ${settleCngn} is neither 0 nor the advance ${advance}`);
  // Payout guard (lesson of the superseded settlement): Config is private
  // with no getter, so read storage slot 1 (payout) directly and compare
  // it EXACTLY with the intended recipient. A mismatch here is the
  // Denied() failure — never let a close attempt proceed past it.
  const payoutSlot = await publicClient.getStorageAt({ address: SETTLEMENT, slot: '0x1' });
  const onchainPayout = `0x${payoutSlot.slice(-40)}`;
  if (onchainPayout.toLowerCase() !== RECIPIENT.toLowerCase()) {
    throw new Error(`SETTLEMENT PAYOUT MISMATCH: on-chain payout ${onchainPayout} != intended recipient ${RECIPIENT} — STOP, do not close against this settlement`);
  }
  // The taker must hold the advance ONLY when the settlement is not
  // already funded; after a prior attempt funded it, the taker holds 0
  // (it transferred everything) and the settlement holds the advance.
  if (settleCngn === 0n && takerCngn < advance) throw new Error(`taker cNGN ${takerCngn} < advance ${advance}; the swap did not deliver`);

  // 2. Terms + quote digest.
  const nonce = BigInt(`0x${crypto.randomBytes(32).toString('hex')}`);
  const terms = {
    amountIn: AMOUNT_IN,
    advance,
    recipient: RECIPIENT,
    deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
    nonce,
  };
  const nonceUsed = await publicClient.readContract({ address: SETTLEMENT, abi: SETTLEMENT_ABI, functionName: 'usedQuote', args: [nonce] });
  if (nonceUsed) throw new Error('fresh nonce already used (astronomically unlikely — aborting)');
  const quote = await publicClient.readContract({ address: SETTLEMENT, abi: SETTLEMENT_ABI, functionName: 'quoteDigest', args: [terms] });

  // 3. Fresh proof, verified on the live mainnet verifier before use.
  const started = Date.now();
  const input = await fixture({ face, business: BUSINESS, asset: BigInt(CNGN), advance, quote, invoiceId: INVOICE_ID });
  const { proof: snarkProof, publicSignals, solidity: p } = await prove(input);
  const proveMs = Date.now() - started;
  const localOk = await verify(snarkProof, publicSignals);
  const proof = {
    a: p.a.map(BigInt), b: p.b.map((row) => row.map(BigInt)),
    c: p.c.map(BigInt), signals: p.signals.map(BigInt),
  };
  const tag = proof.signals[0];
  const liveOk = await publicClient.readContract({ address: VERIFIER, abi: VERIFIER_ABI, functionName: 'verifyProof', args: [proof.a, proof.b, proof.c, proof.signals] });
  if (!liveOk) throw new Error('fresh proof did NOT verify on the mainnet verifier — STOP before funding');
  const financedBefore = await publicClient.readContract({ address: SETTLEMENT, abi: SETTLEMENT_ABI, functionName: 'financed', args: [tag] });
  if (financedBefore) throw new Error('proof tag already financed — STOP');

  // 4. Signatures (digests read from the settlement itself).
  const domain = { name: 'InvoiceClose', version: '1', chainId: 42220, verifyingContract: SETTLEMENT };
  const lenderSignature = split(await lenderAccount.signTypedData({
    domain,
    types: { Quote: [
      { name: 'amountIn', type: 'uint256' }, { name: 'advance', type: 'uint64' },
      { name: 'recipient', type: 'address' }, { name: 'deadline', type: 'uint64' },
      { name: 'nonce', type: 'uint256' },
    ] },
    primaryType: 'Quote', message: terms,
  }));
  const acceptance = await publicClient.readContract({
    address: SETTLEMENT, abi: SETTLEMENT_ABI, functionName: 'acceptanceDigest', args: [quote, tag],
  });
  const agentSignature = split(await agentAccount.signTypedData({
    domain,
    types: { Accept: [{ name: 'quote', type: 'bytes32' }, { name: 'invoiceTag', type: 'uint256' }] },
    primaryType: 'Accept', message: { quote, invoiceTag: tag },
  }));
  const args = [terms, lenderSignature, agentSignature, proof];

  // 5. Pre-flight simulate: MUST revert PayoutFailed and nothing else.
  let preflightError = null;
  try {
    await publicClient.simulateContract({ address: SETTLEMENT, abi: SETTLEMENT_ABI, functionName: 'close', args, account: lenderAccount });
  } catch (e) {
    preflightError = e;
  }
  if (!preflightError) {
    // Simulate succeeded: only possible when the settlement already holds
    // the advance (funded by a prior attempt). If it is empty, a success
    // here means the checks are not what we think — STOP and investigate.
    if (settleCngn !== advance) throw new Error('pre-flight simulate SUCCEEDED with an empty settlement — unexpected; STOP and investigate');
  } else {
    const preflightName = preflightError?.metaMessages?.join(' ') ?? preflightError?.shortMessage ?? String(preflightError?.message ?? preflightError);
    if (!/PayoutFailed/.test(preflightName)) {
      throw new Error(`pre-flight simulate reverted with ${preflightName} — NOT PayoutFailed; STOP, do not fund`);
    }
    if (settleCngn !== 0n) throw new Error(`pre-flight reverted PayoutFailed but the settlement holds ${settleCngn} cNGN — inconsistent; STOP`);
  }

  // 6. Fund: taker transfers exactly `advance` cNGN to the settlement —
  // or skip if a prior attempt already funded it (see the pre-check).
  // Bounded retry on the post-funding balance read: Forno is load-balanced
  // and a read right after the receipt can hit a lagging node returning the
  // old balance (observed 2026-12-07: read returned 0 though the funding
  // had landed in block 84728632).
  let fundHash;
  let fundReceipt;
  let fundCost;
  if (settleCngn === advance) {
    // Already funded by a prior attempt of THIS deal-2 run: reuse its
    // funding tx from the partial record (never a deal-1 hash).
    let partial = null;
    try { partial = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8')); } catch { /* no partial record */ }
    fundHash = partial && partial.fundTxHash ? partial.fundTxHash : null;
    if (!fundHash) throw new Error('settlement already holds the advance but no deal-2 partial record carries the funding tx — refusing to guess; inspect on-chain and resume manually');
    fundReceipt = await publicClient.getTransactionReceipt({ hash: fundHash });
    if (fundReceipt.status !== 'success') throw new Error(`prior funding tx ${fundHash} reverted`);
    fundCost = fundReceipt.gasUsed * (fundReceipt.effectiveGasPrice || 0n);
  } else {
    fundHash = await takerClient.sendTransaction({
      to: CNGN,
      data: (() => {
        const { encodeFunctionData } = require('viem');
        return encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [SETTLEMENT, advance] });
      })(),
      value: 0n,
      maxFeePerGas: fees.maxFeePerGas,
      maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
    });
    fundReceipt = await publicClient.waitForTransactionReceipt({ hash: fundHash });
    if (fundReceipt.status !== 'success') throw new Error(`funding tx ${fundHash} reverted`);
    fundCost = fundReceipt.gasUsed * (fundReceipt.effectiveGasPrice || 0n);
  }
  let settleCngnAfterFund = 0n;
  for (let attempt = 1; attempt <= 5; attempt++) {
    settleCngnAfterFund = await publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [SETTLEMENT] });
    if (settleCngnAfterFund === advance) break;
    if (attempt < 5) await new Promise((r) => setTimeout(r, 6000));
  }
  if (settleCngnAfterFund !== advance) throw new Error(`settlement cNGN after funding ${settleCngnAfterFund} != advance ${advance} (after 5 reads)`);
  // Persist what we know so far: tx hashes must never be lost again if a
  // later step throws.
  fs.writeFileSync(OUT_PATH, `${JSON.stringify({
    settlement: SETTLEMENT, recipient: RECIPIENT, recipientName: 'Simeon Jude',
    rfqId: swap.rfqId,
    terms: { amountIn: terms.amountIn.toString(), advance: terms.advance.toString(), recipient: terms.recipient, deadline: terms.deadline.toString(), nonce: terms.nonce.toString() },
    face: face.toString(), quoteDigest: quote, tag: tag.toString(), invoiceId: INVOICE_ID.toString(),
    proofCheck: { proveMs, localOk, liveOk },
    fundTxHash: fundHash, fundBlock: Number(fundReceipt.blockNumber), fundCostWei: fundCost.toString(),
    closeTxHash: null, status: 'FUNDED — close not yet sent',
  }, null, 2)}\n`);

  // 7. Simulate again (must pass fully), then send the close.
  await publicClient.simulateContract({ address: SETTLEMENT, abi: SETTLEMENT_ABI, functionName: 'close', args, account: lenderAccount });
  const closeHash = await lenderClient.writeContract({
    address: SETTLEMENT, abi: SETTLEMENT_ABI, functionName: 'close', args,
    maxFeePerGas: fees.maxFeePerGas, maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const closeReceipt = await publicClient.waitForTransactionReceipt({ hash: closeHash });
  if (closeReceipt.status !== 'success') throw new Error(`close tx ${closeHash} reverted on-chain`);
  const closeCost = closeReceipt.gasUsed * (closeReceipt.effectiveGasPrice || 0n);

  // 8. Verify the payout on-chain. Bounded retries: a read right after
  // the receipt can hit a lagging Forno node (the stale-read lesson —
  // never report a failure on a single post-receipt read).
  let recipCngnAfter;
  let settleCngnAfter;
  let settleUsdtAfter;
  let financedAfter;
  let nonceUsedAfter;
  let recipGain = -1n;
  for (let attempt = 1; attempt <= 5; attempt++) {
    [recipCngnAfter, settleCngnAfter, settleUsdtAfter, financedAfter, nonceUsedAfter] = await Promise.all([
      publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [RECIPIENT] }),
      publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [SETTLEMENT] }),
      publicClient.readContract({ address: USDT, abi: erc20Abi, functionName: 'balanceOf', args: [SETTLEMENT] }),
      publicClient.readContract({ address: SETTLEMENT, abi: SETTLEMENT_ABI, functionName: 'financed', args: [tag] }),
      publicClient.readContract({ address: SETTLEMENT, abi: SETTLEMENT_ABI, functionName: 'usedQuote', args: [nonce] }),
    ]);
    recipGain = recipCngnAfter - recipCngnBefore;
    if (recipGain === advance && settleCngnAfter === 0n && settleUsdtAfter === 0n && financedAfter && nonceUsedAfter) break;
    if (attempt < 5) await new Promise((r) => setTimeout(r, 6000));
  }
  if (recipGain !== advance) throw new Error(`recipient cNGN gain ${recipGain} != advance ${advance}`);
  if (settleCngnAfter !== 0n || settleUsdtAfter !== 0n) throw new Error(`settlement not swept: cNGN ${settleCngnAfter}, USDT ${settleUsdtAfter}`);
  if (!financedAfter || !nonceUsedAfter) throw new Error('tag/nonce not consumed after the close');
  const decoded = await verifyTaggedTx(closeHash);
  if (!decoded || !decoded.codes.includes(ASSIGNED_TAG)) {
    throw new Error(`tag check FAILED for close tx ${closeHash}: decoded ${JSON.stringify(decoded)}`);
  }
  const financedLog = closeReceipt.logs.find(
    (l) => l.address.toLowerCase() === SETTLEMENT.toLowerCase() && l.topics[0] === '0x' + require('viem').keccak256(require('viem').toHex('Financed(uint256,bytes32,address,uint256)')).slice(2),
  );

  const out = {
    settlement: SETTLEMENT,
    recipient: RECIPIENT,
    recipientName: 'Simeon Jude',
    rfqId: swap.rfqId,
    terms: {
      amountIn: terms.amountIn.toString(), advance: terms.advance.toString(),
      recipient: terms.recipient, deadline: terms.deadline.toString(), nonce: terms.nonce.toString(),
    },
    face: face.toString(),
    quoteDigest: quote,
    tag: tag.toString(),
    invoiceId: INVOICE_ID.toString(),
    proofCheck: { proveMs, localOk, liveOk },
    fundTxHash: fundHash,
    fundBlock: Number(fundReceipt.blockNumber),
    fundCostWei: fundCost.toString(),
    closeTxHash: closeHash,
    closeBlock: Number(closeReceipt.blockNumber),
    closeGasUsed: closeReceipt.gasUsed.toString(),
    closeCostWei: closeCost.toString(),
    recipientCngnBefore: recipCngnBefore.toString(),
    recipientCngnAfter: recipCngnAfter.toString(),
    recipientCngnGain: recipGain.toString(),
    settlementCngnAfter: settleCngnAfter.toString(),
    settlementUsdtAfter: settleUsdtAfter.toString(),
    financedTag: financedAfter,
    nonceUsed: nonceUsedAfter,
    closeTagCodes: decoded.codes,
    financedEventPresent: !!financedLog,
    closedAtUtc: new Date().toISOString(),
  };
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(out, null, 2)}\n`);
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(`CLOSE FAILED: ${e && e.name ? e.name : 'Error'}: ${e && e.message}`);
  process.exit(1);
});
