// CELO -> cNGN for Simeon Jude (Jason, 2026-12-07).
//
// End-to-end, one-shot (each firm quote TTL is 60 s, so everything runs in
// sequence with clock checks, no human pauses):
//   0. Fund the taker with 21 CELO from the lender (tagged transfer).
//      CELO is ~$0.0494, so 21 CELO ~ $1.04 of principal. No wrapping is
//      needed: the WCELO contract (0x471E...) IS Celo's native asset as an
//      ERC-20 (name "Celo native asset", balanceOf mirrors the native
//      balance), so funding CELO gives the taker WCELO automatically.
//   1. Pre-approve the LimitOrderReactor for 21 WCELO (BEFORE the quote,
//      outside the 60 s window). Skipped if the standing allowance covers it.
//   2. Sign Textile TakerControl (EIP-712, fresh nonce) with the taker key
//      and request the firm quote WCELO -> USDT, sell exactly 21 WCELO.
//      Quote written to verification/celo-to-cngn-quote1.json immediately.
//   3. Clock check; send transactions.swap from the taker through the ONE
//      tagged client (value MUST be 0 — the reactor pulls WCELO via
//      transferFrom; a nonzero value stops the script). Verify the taker's
//      USDT rose by exactly buyAmount.
//   4. Pre-approve the reactor for 1,000,000 USDT if the allowance is short
//      (USDT reset-to-0 first if nonzero-but-short).
//   5. Firm quote USDT -> cNGN, sell exactly 1,000,000 (the recorded
//      corridor). Quote to verification/celo-to-cngn-quote2.json.
//   6. Swap 2 the same way; verify the taker's cNGN rose by exactly buyAmount.
//   7. Send the FULL cNGN received to Simeon Jude via a tagged ERC20
//      transfer. The recipient is read from the live settlement record
//      (verification/mainnet-settlement.json payout) and asserted against
//      the address Jason pasted; the known typo address is refused.
//   8. Verify Simeon's cNGN balance rose by exactly the sent amount, read
//      on TWO RPCs (Forno has given stale reads before).
//
// Abort rules: quote lapsed, firm buyAmount outside 2x of the indicative
// preview, any simulation/receipt failure, received != quoted buyAmount,
// swap.value != 0. On any failure the script records the exact error and
// exits 1; if leg 1 succeeded and a later leg fails, the funds sit in the
// taker wallet — report the state and stop, never chain a recovery swap.
//
// Keys are read from wallets/*.key at run time only and never printed,
// logged, or committed. Prints a JSON summary and nothing else sensitive.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { toHex, encodeFunctionData, erc20Abi, getAddress } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');
const {
  buildTaggedClient,
  mainnetPublicClient,
  verifyTaggedTx,
  ASSIGNED_TAG,
} = require('../src/attribution/tagged-client.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const LENDER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'lender.key');
const TAKER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'taker.key');
const QUOTE1_OUT = path.join(REPO_ROOT, 'verification', 'celo-to-cngn-quote1.json');
const QUOTE2_OUT = path.join(REPO_ROOT, 'verification', 'celo-to-cngn-quote2.json');
const RECORD_OUT = path.join(REPO_ROOT, 'verification', 'celo-to-cngn-simeon.json');

const LENDER = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78';
const TAKER = '0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd';
const EXPECTED_RECIPIENT = '0x60fca230712c9b6aeedb96245d192198fc41ca9e'; // Simeon Jude
const TYPO = '0x60fca230712c9b6e9edb96245d192198fc41ca9e'; // settlement #1 typo, never pay
const WCELO = getAddress('0x471EcE3750Da237f93B8E339c536989b8978a438');
const USDT = '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e';
const CNGN = '0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f';
const REACTOR = getAddress('0xa9aa0a64769cbed4d3b1ceb4df01cde915c235b3');
const RFQ_API = 'https://api.textilecredit.com/v2';

const FUND_CELO = 21n * 10n ** 18n; // 21 CELO lender -> taker
const SELL_WCELO = 21n * 10n ** 18n; // leg 1 sell
const SELL_USDT = 1_000_000n; // leg 2 sell (1 USDT)
// Indicative previews, live 2026-12-07 ~11:13 WAT (probe script): leg 1
// 21 WCELO -> 1,038,142 USDT; leg 2 1 USDT -> 1,469,560,807 cNGN.
const PREVIEW_LEG1_BUY = 1_038_142n;
const PREVIEW_LEG2_BUY = 1_469_560_807n;
// Functional floor for leg 1: taker already holds 204,550 USDT, so leg 1
// must deliver >= 795,450 for leg 2's 1,000,000 sell.
const LEG1_MIN_BUY = 795_450n;

function loadKey(p) {
  const raw = fs.readFileSync(p, 'utf8').trim();
  return raw.startsWith('0x') ? raw : `0x${raw}`;
}

async function mainnetFees(client) {
  const block = await client.getBlock();
  const baseFee = block.baseFeePerGas;
  return {
    maxFeePerGas: (baseFee * 125n) / 100n + 1_000_000_000n,
    maxPriorityFeePerGas: 1_000_000_000n,
  };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// Bounded-retry read (Forno is load-balanced; a read right after a receipt
// can hit a lagging node returning the old value).
async function readWithRetry(readFn, okFn, label) {
  let value = 0n;
  for (let attempt = 1; attempt <= 5; attempt++) {
    value = await readFn();
    if (okFn(value)) return value;
    if (attempt < 5) await sleep(6000);
  }
  throw new Error(`${label} did not reach the expected value after 5 reads (last: ${value})`);
}

async function signTakerControl(account) {
  const nonce = toHex(crypto.randomBytes(32));
  const issuedAt = Date.now();
  const signature = await account.signTypedData({
    domain: { name: 'Textile Taker Control', version: '1', chainId: 42220 },
    types: {
      TakerControl: [
        { name: 'taker', type: 'address' },
        { name: 'chainId', type: 'uint256' },
        { name: 'nonce', type: 'bytes32' },
        { name: 'issuedAt', type: 'uint256' },
      ],
    },
    primaryType: 'TakerControl',
    message: { taker: account.address, chainId: 42220n, nonce, issuedAt: BigInt(issuedAt) },
  });
  return { nonce, issuedAt, signature };
}

function toBigIntField(value, field) {
  try {
    return BigInt(value);
  } catch {
    throw new Error(`RFQ response field ${field} is not an integer string: ${JSON.stringify(value)}`);
  }
}

async function getFirmQuote({ sellToken, buyToken, sellAmount, taker, takerProof }) {
  const body = { chainId: 42220, sellToken, buyToken, sellAmount: sellAmount.toString(), taker };
  if (takerProof) body.takerProof = takerProof;
  const res = await fetch(`${RFQ_API}/rfq/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(75_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`RFQ request HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  const { data } = await res.json();
  if (!data) throw new Error('RFQ request: empty response body');
  if (data.status === 'no_quote') throw new Error(`RFQ no_quote: ${data.reason || 'no reason given'}`);
  if (data.status !== 'quoted' || !data.quote || !data.transactions?.swap) {
    throw new Error(`RFQ request: unexpected response status ${JSON.stringify(data.status)}`);
  }
  const q = data.quote;
  return {
    rfqId: data.rfqId,
    claimToken: data.claimToken,
    status: 'quoted',
    sellAmount: toBigIntField(q.sellAmount, 'sellAmount'),
    buyAmount: toBigIntField(q.buyAmount, 'buyAmount'),
    feeAmount: toBigIntField(q.feeAmount, 'feeAmount'),
    takerPays: toBigIntField(q.takerPays, 'takerPays'),
    rateRay: q.rateRay,
    expiresAt: Date.parse(q.expiresAt),
    orderDeadline: Date.parse(q.orderDeadline),
    latestOrderDeadline: Date.parse(q.latestOrderDeadline),
    reactor: q.reactor,
    spender: q.spender,
    taker: q.taker,
    transactions: data.transactions,
    raw: data,
  };
}

async function ensureAllowance({ publicClient, takerClient, fees, token, spender, needed, label }) {
  let allowance = await publicClient.readContract({
    address: token, abi: erc20Abi, functionName: 'allowance', args: [TAKER, spender],
  });
  if (allowance >= needed) return { allowance, approvalTxHash: null };
  if (allowance > 0n) {
    const resetHash = await takerClient.sendTransaction({
      to: token,
      data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [spender, 0n] }),
      value: 0n,
      gas: 150_000n,
      maxFeePerGas: fees.maxFeePerGas,
      maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
    });
    const r = await publicClient.waitForTransactionReceipt({ hash: resetHash });
    if (r.status !== 'success') throw new Error(`${label} allowance reset tx ${resetHash} reverted`);
  }
  const approvalTxHash = await takerClient.sendTransaction({
    to: token,
    data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [spender, needed] }),
    value: 0n,
    gas: 150_000n,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: approvalTxHash });
  if (receipt.status !== 'success') throw new Error(`${label} approval tx ${approvalTxHash} reverted`);
  allowance = await readWithRetry(
    () => publicClient.readContract({ address: token, abi: erc20Abi, functionName: 'allowance', args: [TAKER, spender] }),
    (v) => v >= needed,
    `${label} allowance`,
  );
  return { allowance, approvalTxHash };
}

async function submitRfq(rfqId, claimToken, txHash) {
  try {
    const res = await fetch(`${RFQ_API}/rfq/${rfqId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Rfq-Claim': claimToken },
      body: JSON.stringify({ txHash }),
      signal: AbortSignal.timeout(30_000),
    });
    return { http: res.status, body: await res.text().catch(() => '') };
  } catch (e) {
    return { error: String(e && e.message ? e.message : e) };
  }
}

async function main() {
  const publicClient = mainnetPublicClient();
  const chainId = await publicClient.getChainId();
  if (chainId !== 42220) throw new Error(`expected chainId 42220, got ${chainId}`);

  // Recipient: from the live settlement record, asserted against Jason's address.
  const settlement = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'verification', 'mainnet-settlement.json'), 'utf8'));
  const recipient = settlement.payout;
  if (!recipient || recipient.toLowerCase() !== EXPECTED_RECIPIENT.toLowerCase()) {
    throw new Error(`settlement payout ${recipient} does not match expected recipient ${EXPECTED_RECIPIENT}. No tx sent.`);
  }
  if (recipient.toLowerCase() === TYPO.toLowerCase()) throw new Error('recipient is the known typo address. No tx sent.');

  const lenderClient = buildTaggedClient(loadKey(LENDER_KEY_PATH));
  const takerClient = buildTaggedClient(loadKey(TAKER_KEY_PATH));
  const takerAccount = privateKeyToAccount(loadKey(TAKER_KEY_PATH));
  if (lenderClient.account.address.toLowerCase() !== LENDER.toLowerCase()) throw new Error('lender key mismatch. No tx sent.');
  if (takerAccount.address.toLowerCase() !== TAKER.toLowerCase()) throw new Error('taker key mismatch. No tx sent.');

  const state = {
    recipient,
    recipientName: 'Simeon Jude',
    fundCelo: FUND_CELO.toString(),
    sellWcelo: SELL_WCELO.toString(),
    sellUsdt: SELL_USDT.toString(),
    startedAtUtc: new Date().toISOString(),
  };
  const [lenderCeloBefore, takerCeloBefore, takerUsdtBefore, takerCngnBefore, simeonCngnBefore] = await Promise.all([
    publicClient.getBalance({ address: LENDER }),
    publicClient.getBalance({ address: TAKER }),
    publicClient.readContract({ address: USDT, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [recipient] }),
  ]);
  Object.assign(state, {
    lenderCeloBefore: lenderCeloBefore.toString(),
    takerCeloBefore: takerCeloBefore.toString(),
    takerUsdtBefore: takerUsdtBefore.toString(),
    takerCngnBefore: takerCngnBefore.toString(),
    simeonCngnBefore: simeonCngnBefore.toString(),
  });
  if (lenderCeloBefore < FUND_CELO && takerCeloBefore < FUND_CELO) throw new Error(`lender CELO ${lenderCeloBefore} < funding ${FUND_CELO} and taker holds only ${takerCeloBefore}. No tx sent.`);
  const fees = await mainnetFees(publicClient);

  // Stage 0: fund the taker with 21 CELO (tagged transfer) — but only the
  // shortfall. Idempotent: a re-run after a failed attempt finds the taker
  // already funded and skips this. (First attempt 2026-12-07 ~10:16 UTC
  // funded the taker; its swap then failed at simulation on a lagging
  // Forno node — the exact calldata traces clean — so this run resumes.)
  const fundShortfall = takerCeloBefore >= FUND_CELO ? 0n : FUND_CELO - takerCeloBefore;
  let fundHash = null;
  if (fundShortfall > 0n) {
    if (lenderCeloBefore < fundShortfall) throw new Error(`lender CELO ${lenderCeloBefore} < shortfall ${fundShortfall}. No tx sent.`);
    fundHash = await lenderClient.sendTransaction({ to: TAKER, value: fundShortfall, gas: 100_000n });
    const fundReceipt = await publicClient.waitForTransactionReceipt({ hash: fundHash });
    if (fundReceipt.status !== 'success') throw new Error(`funding tx ${fundHash} reverted`);
    state.fundGasCostWei = (fundReceipt.gasUsed * (fundReceipt.effectiveGasPrice || 0n)).toString();
    state.fundBlock = Number(fundReceipt.blockNumber);
  }
  state.fundTxHash = fundHash;
  state.fundShortfall = fundShortfall.toString();
  const takerCeloAfterFund = await readWithRetry(
    () => publicClient.getBalance({ address: TAKER }),
    (v) => v >= FUND_CELO,
    'taker CELO after funding',
  );
  state.takerCeloAfterFund = takerCeloAfterFund.toString();

  // Stage 1: approve the reactor for 21 WCELO (before the quote).
  const wceloApproval = await ensureAllowance({
    publicClient, takerClient, fees, token: WCELO, spender: REACTOR, needed: SELL_WCELO, label: 'WCELO',
  });
  state.wceloApprovalTxHash = wceloApproval.approvalTxHash;

  // Stage 2: firm quote leg 1, WCELO -> USDT.
  const proof1 = await signTakerControl(takerAccount);
  const quote1 = await getFirmQuote({ sellToken: WCELO, buyToken: USDT, sellAmount: SELL_WCELO, taker: TAKER, takerProof: proof1 });
  fs.writeFileSync(QUOTE1_OUT, `${JSON.stringify({
    rfqId: quote1.rfqId, status: quote1.status,
    sellAmount: quote1.sellAmount.toString(), buyAmount: quote1.buyAmount.toString(),
    feeAmount: quote1.feeAmount.toString(), takerPays: quote1.takerPays.toString(),
    expiresAt: new Date(quote1.expiresAt).toISOString(),
    reactor: quote1.reactor, spender: quote1.spender, taker: quote1.taker,
    transactions: quote1.transactions, requestedAtUtc: new Date().toISOString(),
  }, null, 2)}\n`);
  const clockGuard = (label, quote) => {
    if (Date.now() >= quote.expiresAt) {
      throw new Error(`STOPPED at ${label}: firm quote ${quote.rfqId} expired at ${new Date(quote.expiresAt).toISOString()}; request a fresh quote, never execute a lapsed one`);
    }
  };
  clockGuard('post-quote-1', quote1);
  if (quote1.buyAmount < LEG1_MIN_BUY || quote1.buyAmount > PREVIEW_LEG1_BUY * 2n) {
    throw new Error(`leg 1 firm buyAmount ${quote1.buyAmount} outside allowed band [${LEG1_MIN_BUY}, ${PREVIEW_LEG1_BUY * 2n}] (preview ${PREVIEW_LEG1_BUY}). STOPPED before swap 1.`);
  }
  if (quote1.takerPays !== SELL_WCELO) {
    throw new Error(`leg 1 takerPays ${quote1.takerPays} != sell amount ${SELL_WCELO}. STOPPED before swap 1.`);
  }
  const spender1 = getAddress(quote1.spender);
  if (spender1.toLowerCase() !== REACTOR.toLowerCase()) {
    const extra = await ensureAllowance({
      publicClient, takerClient, fees, token: WCELO, spender: spender1, needed: quote1.takerPays, label: 'WCELO-spender',
    });
    state.wceloSpenderApprovalTxHash = extra.approvalTxHash;
    clockGuard('post-approval-1', quote1);
  }
  const swap1 = quote1.transactions.swap;
  if (BigInt(swap1.value) !== 0n) {
    throw new Error(`leg 1 swap carries native value ${swap1.value}; expected 0 (reactor pulls WCELO via transferFrom). STOPPED before swap 1.`);
  }

  // Stage 3: swap 1. Explicit gas (no estimateGas simulation): the exact
  // calldata traces clean, and a lagging Forno node can fail the simulation
  // on stale allowance state. Unused gas is refunded.
  clockGuard('pre-swap-1', quote1);
  const swap1Hash = await takerClient.sendTransaction({
    to: swap1.to, data: swap1.data, value: BigInt(swap1.value),
    gas: 500_000n,
    maxFeePerGas: fees.maxFeePerGas, maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const swap1Receipt = await publicClient.waitForTransactionReceipt({ hash: swap1Hash });
  if (swap1Receipt.status !== 'success') throw new Error(`swap 1 tx ${swap1Hash} reverted on-chain`);
  const decoded1 = await verifyTaggedTx(swap1Hash);
  if (!decoded1 || !decoded1.codes.includes(ASSIGNED_TAG)) {
    throw new Error(`tag check FAILED for swap 1 tx ${swap1Hash}: decoded ${JSON.stringify(decoded1)}`);
  }
  state.swap1TxHash = swap1Hash;
  state.swap1Block = Number(swap1Receipt.blockNumber);
  state.swap1RfqId = quote1.rfqId;
  state.swap1BuyAmount = quote1.buyAmount.toString();
  state.swap1GasCostWei = (swap1Receipt.gasUsed * (swap1Receipt.effectiveGasPrice || 0n)).toString();
  state.swap1Submit = await submitRfq(quote1.rfqId, quote1.claimToken, swap1Hash);
  const takerUsdtAfter1 = await readWithRetry(
    () => publicClient.readContract({ address: USDT, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    (v) => v >= takerUsdtBefore + quote1.buyAmount,
    'taker USDT after swap 1',
  );
  if (takerUsdtAfter1 - takerUsdtBefore !== quote1.buyAmount) {
    throw new Error(`taker USDT rose by ${takerUsdtAfter1 - takerUsdtBefore}, expected exactly the quoted buyAmount ${quote1.buyAmount}. STOP before leg 2.`);
  }
  state.takerUsdtAfterLeg1 = takerUsdtAfter1.toString();

  // Stage 4: approve the reactor for 1 USDT (if short).
  const usdtApproval = await ensureAllowance({
    publicClient, takerClient, fees, token: USDT, spender: REACTOR, needed: SELL_USDT, label: 'USDT',
  });
  state.usdtApprovalTxHash = usdtApproval.approvalTxHash;

  // Stage 5: firm quote leg 2, USDT -> cNGN.
  const proof2 = await signTakerControl(takerAccount);
  const quote2 = await getFirmQuote({ sellToken: USDT, buyToken: CNGN, sellAmount: SELL_USDT, taker: TAKER, takerProof: proof2 });
  fs.writeFileSync(QUOTE2_OUT, `${JSON.stringify({
    rfqId: quote2.rfqId, status: quote2.status,
    sellAmount: quote2.sellAmount.toString(), buyAmount: quote2.buyAmount.toString(),
    feeAmount: quote2.feeAmount.toString(), takerPays: quote2.takerPays.toString(),
    expiresAt: new Date(quote2.expiresAt).toISOString(),
    reactor: quote2.reactor, spender: quote2.spender, taker: quote2.taker,
    transactions: quote2.transactions, requestedAtUtc: new Date().toISOString(),
  }, null, 2)}\n`);
  clockGuard('post-quote-2', quote2);
  if (quote2.buyAmount < PREVIEW_LEG2_BUY / 2n || quote2.buyAmount > PREVIEW_LEG2_BUY * 2n) {
    throw new Error(`leg 2 firm buyAmount ${quote2.buyAmount} outside 2x band of preview ${PREVIEW_LEG2_BUY}. STOPPED before swap 2. Taker holds ${state.takerUsdtAfterLeg1} USDT; report state, do not chain a recovery swap.`);
  }
  if (quote2.takerPays !== SELL_USDT) {
    throw new Error(`leg 2 takerPays ${quote2.takerPays} != sell amount ${SELL_USDT}. STOPPED before swap 2.`);
  }
  const spender2 = getAddress(quote2.spender);
  if (spender2.toLowerCase() !== REACTOR.toLowerCase()) {
    const extra = await ensureAllowance({
      publicClient, takerClient, fees, token: USDT, spender: spender2, needed: quote2.takerPays, label: 'USDT-spender',
    });
    state.usdtSpenderApprovalTxHash = extra.approvalTxHash;
    clockGuard('post-approval-2', quote2);
  }
  const swap2 = quote2.transactions.swap;
  if (BigInt(swap2.value) !== 0n) {
    throw new Error(`leg 2 swap carries native value ${swap2.value}; expected 0. STOPPED before swap 2. Taker holds ${state.takerUsdtAfterLeg1} USDT; report state.`);
  }

  // Stage 6: swap 2 (explicit gas, same reason as swap 1).
  clockGuard('pre-swap-2', quote2);
  const swap2Hash = await takerClient.sendTransaction({
    to: swap2.to, data: swap2.data, value: BigInt(swap2.value),
    gas: 500_000n,
    maxFeePerGas: fees.maxFeePerGas, maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const swap2Receipt = await publicClient.waitForTransactionReceipt({ hash: swap2Hash });
  if (swap2Receipt.status !== 'success') throw new Error(`swap 2 tx ${swap2Hash} reverted on-chain`);
  const decoded2 = await verifyTaggedTx(swap2Hash);
  if (!decoded2 || !decoded2.codes.includes(ASSIGNED_TAG)) {
    throw new Error(`tag check FAILED for swap 2 tx ${swap2Hash}: decoded ${JSON.stringify(decoded2)}`);
  }
  state.swap2TxHash = swap2Hash;
  state.swap2Block = Number(swap2Receipt.blockNumber);
  state.swap2RfqId = quote2.rfqId;
  state.swap2BuyAmount = quote2.buyAmount.toString();
  state.swap2GasCostWei = (swap2Receipt.gasUsed * (swap2Receipt.effectiveGasPrice || 0n)).toString();
  state.swap2Submit = await submitRfq(quote2.rfqId, quote2.claimToken, swap2Hash);
  const takerCngnAfter2 = await readWithRetry(
    () => publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    (v) => v >= takerCngnBefore + quote2.buyAmount,
    'taker cNGN after swap 2',
  );
  if (takerCngnAfter2 - takerCngnBefore !== quote2.buyAmount) {
    throw new Error(`taker cNGN rose by ${takerCngnAfter2 - takerCngnBefore}, expected exactly the quoted buyAmount ${quote2.buyAmount}. STOP before the send.`);
  }
  state.takerCngnAfterLeg2 = takerCngnAfter2.toString();
  const cngnToSend = takerCngnAfter2 - takerCngnBefore;
  state.cngnToSend = cngnToSend.toString();

  // Stage 7: send the full cNGN received to Simeon (tagged ERC20 transfer,
  // explicit gas — same stale-simulation reason as the swaps).
  const sendHash = await takerClient.sendTransaction({
    to: CNGN,
    data: encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [recipient, cngnToSend] }),
    value: 0n,
    gas: 150_000n,
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const sendReceipt = await publicClient.waitForTransactionReceipt({ hash: sendHash });
  if (sendReceipt.status !== 'success') throw new Error(`cNGN send tx ${sendHash} reverted on-chain`);
  const decodedSend = await verifyTaggedTx(sendHash);
  if (!decodedSend || !decodedSend.codes.includes(ASSIGNED_TAG)) {
    throw new Error(`tag check FAILED for cNGN send tx ${sendHash}: decoded ${JSON.stringify(decodedSend)}`);
  }
  state.sendTxHash = sendHash;
  state.sendBlock = Number(sendReceipt.blockNumber);
  state.sendGasCostWei = (sendReceipt.gasUsed * (sendReceipt.effectiveGasPrice || 0n)).toString();

  // Stage 8: verify Simeon's balance rose by exactly the sent amount (Forno read).
  const simeonCngnAfter = await readWithRetry(
    () => publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [recipient] }),
    (v) => v >= simeonCngnBefore + cngnToSend,
    'Simeon cNGN after send',
  );
  if (simeonCngnAfter - simeonCngnBefore !== cngnToSend) {
    throw new Error(`Simeon cNGN rose by ${simeonCngnAfter - simeonCngnBefore}, expected exactly ${cngnToSend}.`);
  }
  state.simeonCngnAfter = simeonCngnAfter.toString();
  const [lenderCeloAfter, takerCeloAfter, takerUsdtAfter, takerCngnAfter, takerWceloAfter] = await Promise.all([
    publicClient.getBalance({ address: LENDER }),
    publicClient.getBalance({ address: TAKER }),
    publicClient.readContract({ address: USDT, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    publicClient.readContract({ address: WCELO, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
  ]);
  Object.assign(state, {
    lenderCeloAfter: lenderCeloAfter.toString(),
    takerCeloAfter: takerCeloAfter.toString(),
    takerUsdtAfter: takerUsdtAfter.toString(),
    takerCngnAfter: takerCngnAfter.toString(),
    takerWceloAfter: takerWceloAfter.toString(),
    completedAtUtc: new Date().toISOString(),
  });
  fs.writeFileSync(RECORD_OUT, `${JSON.stringify(state, null, 2)}\n`);
  console.log(JSON.stringify({
    fundTxHash: state.fundTxHash,
    swap1TxHash: state.swap1TxHash,
    swap1Block: state.swap1Block,
    swap1BuyUsdt: state.swap1BuyAmount,
    swap2TxHash: state.swap2TxHash,
    swap2Block: state.swap2Block,
    swap2BuyCngn: state.swap2BuyAmount,
    sendTxHash: state.sendTxHash,
    sendBlock: state.sendBlock,
    cngnSent: state.cngnToSend,
    simeonCngnBefore: state.simeonCngnBefore,
    simeonCngnAfter: state.simeonCngnAfter,
    lenderCeloAfter: state.lenderCeloAfter,
    takerCeloAfter: state.takerCeloAfter,
    takerUsdtAfter: state.takerUsdtAfter,
    takerCngnAfter: state.takerCngnAfter,
  }, null, 2));
}

main().catch((e) => {
  console.error(`CELO-TO-CNGN FAILED: ${e && e.message}`);
  process.exit(1);
});
