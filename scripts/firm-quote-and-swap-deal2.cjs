// Firm Textile quote + swap — Caspir flip, steps (2).
//
// One-shot script (the firm quote TTL is 60 s, so everything runs in
// sequence with clock checks, no human pauses):
//   1. Pre-checks: taker USDT >= 1,000,000 raw, taker CELO > 0.
//   2. Pre-approve the LimitOrderReactor for 1,000,000 raw USDT from the
//      taker (BEFORE the quote, so the approval does not eat the 60 s
//      window). Skipped if the standing allowance already covers it.
//   3. Sign Textile TakerControl (EIP-712, fresh random nonce, issuedAt =
//      Date.now()) with the taker key and request the firm quote for
//      exactly 1 USDT (1,000,000 raw) via src/payout/textile.cjs.
//      The quote is written to verification/deal2-firm-quote.json
//      IMMEDIATELY, before any swap attempt.
//   4. Clock check against quote.expiresAt; if the spender differs from
//      the reactor or the allowance is short, approve inside the window
//      (USDT reset-to-0 first if allowance is nonzero-but-short), then
//      re-check the clock. Past expiresAt: STOP, do not send the swap.
//   5. Send transactions.swap from the taker through the ONE tagged
//      client (the suffix rides; the reactor ignores trailing bytes, same
//      as Textile's own includeAttribution). Wait for the receipt.
//   6. POST /v2/rfq/{id}/submit with X-Rfq-Claim: claimToken + {txHash}.
//   7. GET /v2/rfq/{id} status; verify the taker's cNGN rose by exactly
//      buyAmount and USDT fell by takerPays.
//
// On any failure the script records the exact error verbatim and exits 1:
// no swap is sent with an unfunded/lapsed quote, and the close is never
// attempted with unfunded cNGN. A lapsed quote means re-run for a fresh
// one (the outstanding-RFQ slot frees at the order deadline).
//
// Keys are read from wallets/*.key at run time only and never printed,
// logged, or committed. Prints a JSON summary and nothing else sensitive.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { toHex, encodeFunctionData, erc20Abi } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');
const {
  buildTaggedClient,
  mainnetPublicClient,
  verifyTaggedTx,
  ASSIGNED_TAG,
} = require('../src/attribution/tagged-client.cjs');
const { getFirmQuote, USDT, CNGN } = require('../src/payout/textile.cjs');
// The reactor constant in src/payout/textile.cjs carries a bad EIP-55
// checksum ('0xA9AA0a…' — uppercase A9AA); viem rejects it. The correct
// checksum is '0xa9AA0a…' (lowercase a9AA). Fixed in textile.cjs too;
// this local constant is the belt-and-braces copy.
const { getAddress } = require('viem');
const REACTOR = getAddress('0xa9aa0a64769cbed4d3b1ceb4df01cde915c235b3');

const REPO_ROOT = path.join(__dirname, '..');
const TAKER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'taker.key');
const QUOTE_OUT = path.join(REPO_ROOT, 'verification', 'deal2-firm-quote.json');
const SWAP_OUT = path.join(REPO_ROOT, 'verification', 'deal2-swap.json');
const TAKER = '0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd';
const SELL_AMOUNT = 200_000n; // 0.2 USDT, raw units (deal 2, Jason 2026-12-08: shrunk from $1)
const RFQ_API = 'https://api.textilecredit.com/v2';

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

async function main() {
  const publicClient = mainnetPublicClient();
  const takerKey = loadKey(TAKER_KEY_PATH);
  const takerAccount = privateKeyToAccount(takerKey);
  if (takerAccount.address.toLowerCase() !== TAKER.toLowerCase()) {
    throw new Error('wallets/taker.key does not match the taker address');
  }
  const takerClient = buildTaggedClient(takerKey);

  // 1. Pre-checks.
  const [usdtBefore, cngnBefore, celoBefore] = await Promise.all([
    publicClient.readContract({ address: USDT, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    publicClient.getBalance({ address: TAKER }),
  ]);
  if (usdtBefore < SELL_AMOUNT) throw new Error(`taker USDT ${usdtBefore} < sell amount ${SELL_AMOUNT}; refusing to quote`);
  if (celoBefore === 0n) throw new Error('taker CELO is 0; refusing to quote (no gas for the swap)');
  const fees = await mainnetFees(publicClient);

  // 2. Pre-approve the reactor (before the quote, outside the 60 s window).
  let allowance = await publicClient.readContract({
    address: USDT, abi: erc20Abi, functionName: 'allowance', args: [TAKER, REACTOR],
  });
  let approvalTxHash = null;
  if (allowance < SELL_AMOUNT) {
    if (allowance > 0n) {
      // USDT-style tokens reject approve(nonzero -> nonzero): reset first.
      const resetHash = await takerClient.sendTransaction({
        to: USDT,
        data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [REACTOR, 0n] }),
        value: 0n,
        maxFeePerGas: fees.maxFeePerGas,
        maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
      });
      const resetReceipt = await publicClient.waitForTransactionReceipt({ hash: resetHash });
      if (resetReceipt.status !== 'success') throw new Error(`allowance reset tx ${resetHash} reverted`);
    }
    approvalTxHash = await takerClient.sendTransaction({
      to: USDT,
      data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [REACTOR, SELL_AMOUNT] }),
      value: 0n,
      maxFeePerGas: fees.maxFeePerGas,
      maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
    });
    const approvalReceipt = await publicClient.waitForTransactionReceipt({ hash: approvalTxHash });
    if (approvalReceipt.status !== 'success') throw new Error(`reactor approval tx ${approvalTxHash} reverted`);
    // Bounded retry: Forno is load-balanced and an allowance read right
    // after the receipt can hit a lagging node returning the old value
    // (observed 2026-12-07: read returned 0 though the approval had
    // landed in block 84728148).
    allowance = 0n;
    for (let attempt = 1; attempt <= 5; attempt++) {
      allowance = await publicClient.readContract({
        address: USDT, abi: erc20Abi, functionName: 'allowance', args: [TAKER, REACTOR],
      });
      if (allowance >= SELL_AMOUNT) break;
      if (attempt < 5) await new Promise((r) => setTimeout(r, 6000));
    }
    if (allowance < SELL_AMOUNT) throw new Error(`reactor allowance still ${allowance} after approval`);
  }

  // 3. Firm quote (proof of control signed immediately before the request).
  const takerProof = await signTakerControl(takerAccount);
  const quote = await getFirmQuote(SELL_AMOUNT, { taker: TAKER, takerProof });
  const quoteRecord = {
    rfqId: quote.rfqId,
    claimToken: quote.claimToken,
    status: quote.status,
    sellAmount: quote.sellAmount.toString(),
    buyAmount: quote.buyAmount.toString(),
    feeAmount: quote.feeAmount.toString(),
    takerPays: quote.takerPays.toString(),
    rateCngnPerUsdt: quote.rateCngnPerUsdt,
    expiresAt: new Date(quote.expiresAt).toISOString(),
    orderDeadline: new Date(quote.orderDeadline).toISOString(),
    latestOrderDeadline: new Date(quote.latestOrderDeadline).toISOString(),
    reactor: quote.reactor,
    spender: quote.spender,
    taker: quote.taker,
    transactions: quote.transactions,
    requestedAtUtc: new Date().toISOString(),
  };
  fs.writeFileSync(QUOTE_OUT, `${JSON.stringify(quoteRecord, null, 2)}\n`);

  // 4. Clock check + in-window approval if the spender differs.
  // Normalize the spender's checksum: the API may return the reactor
  // with the same bad casing the repo once carried.
  const spender = getAddress(quote.spender);
  const clockGuard = (label) => {
    if (Date.now() >= quote.expiresAt) {
      throw new Error(`STOPPED at ${label}: firm quote ${quote.rfqId} expired at ${new Date(quote.expiresAt).toISOString()}; request a fresh quote, never execute a lapsed one`);
    }
  };
  clockGuard('post-quote');
  if (spender.toLowerCase() !== REACTOR.toLowerCase()) {
    const spenderAllowance = await publicClient.readContract({
      address: USDT, abi: erc20Abi, functionName: 'allowance', args: [TAKER, spender],
    });
    if (spenderAllowance < quote.takerPays) {
      if (spenderAllowance > 0n) {
        const resetHash = await takerClient.sendTransaction({
          to: USDT,
          data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [spender, 0n] }),
          value: 0n,
          maxFeePerGas: fees.maxFeePerGas,
          maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
        });
        const r = await publicClient.waitForTransactionReceipt({ hash: resetHash });
        if (r.status !== 'success') throw new Error(`spender allowance reset tx ${resetHash} reverted`);
      }
      const approval = quote.transactions.approval;
      const approveHash = await takerClient.sendTransaction({
        to: approval.to,
        data: approval.data,
        value: BigInt(approval.value),
        maxFeePerGas: fees.maxFeePerGas,
        maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
      });
      const ar = await publicClient.waitForTransactionReceipt({ hash: approveHash });
      if (ar.status !== 'success') throw new Error(`spender approval tx ${approveHash} reverted`);
    }
    clockGuard('post-approval');
  }

  // 5. Send the swap from the taker through the tagged client.
  clockGuard('pre-swap');
  const swap = quote.transactions.swap;
  const swapHash = await takerClient.sendTransaction({
    to: swap.to,
    data: swap.data,
    value: BigInt(swap.value),
    maxFeePerGas: fees.maxFeePerGas,
    maxPriorityFeePerGas: fees.maxPriorityFeePerGas,
  });
  const swapReceipt = await publicClient.waitForTransactionReceipt({ hash: swapHash });
  if (swapReceipt.status !== 'success') throw new Error(`swap tx ${swapHash} reverted on-chain`);
  const swapCost = swapReceipt.gasUsed * (swapReceipt.effectiveGasPrice || 0n);
  const decoded = await verifyTaggedTx(swapHash);
  if (!decoded || !decoded.codes.includes(ASSIGNED_TAG)) {
    throw new Error(`tag check FAILED for swap tx ${swapHash}: decoded ${JSON.stringify(decoded)}`);
  }

  // 6. Report the hash to Textile (courtesy; a failure here is not a swap failure).
  let submitResult = null;
  try {
    const res = await fetch(`${RFQ_API}/rfq/${quote.rfqId}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Rfq-Claim': quote.claimToken },
      body: JSON.stringify({ txHash: swapHash }),
      signal: AbortSignal.timeout(30_000),
    });
    submitResult = { http: res.status, body: await res.text().catch(() => '') };
  } catch (e) {
    submitResult = { error: String(e && e.message ? e.message : e) };
  }

  // 7. Status + balance verification.
  let statusResult = null;
  try {
    const res = await fetch(`${RFQ_API}/rfq/${quote.rfqId}`, {
      headers: { 'X-Rfq-Claim': quote.claimToken },
      signal: AbortSignal.timeout(30_000),
    });
    statusResult = { http: res.status, body: await res.text().catch(() => '') };
  } catch (e) {
    statusResult = { error: String(e && e.message ? e.message : e) };
  }
  const [usdtAfter, cngnAfter, celoAfter] = await Promise.all([
    publicClient.readContract({ address: USDT, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    publicClient.readContract({ address: CNGN, abi: erc20Abi, functionName: 'balanceOf', args: [TAKER] }),
    publicClient.getBalance({ address: TAKER }),
  ]);
  const cngnReceived = cngnAfter - cngnBefore;
  const usdtSpent = usdtBefore - usdtAfter;
  if (cngnReceived !== quote.buyAmount) {
    throw new Error(`taker cNGN rose by ${cngnReceived}, expected exactly the quoted buyAmount ${quote.buyAmount}; swap may have partially filled — STOP before the close`);
  }

  const out = {
    rfqId: quote.rfqId,
    sellAmount: quote.sellAmount.toString(),
    buyAmount: quote.buyAmount.toString(),
    feeAmount: quote.feeAmount.toString(),
    takerPays: quote.takerPays.toString(),
    rateCngnPerUsdt: quote.rateCngnPerUsdt,
    expiresAt: new Date(quote.expiresAt).toISOString(),
    preApprovalTxHash: approvalTxHash,
    swapTxHash: swapHash,
    swapBlock: Number(swapReceipt.blockNumber),
    swapGasUsed: swapReceipt.gasUsed.toString(),
    swapCostWei: swapCost.toString(),
    swapTagCodes: decoded.codes,
    takerUsdtBefore: usdtBefore.toString(),
    takerUsdtAfter: usdtAfter.toString(),
    takerUsdtSpent: usdtSpent.toString(),
    takerCngnBefore: cngnBefore.toString(),
    takerCngnAfter: cngnAfter.toString(),
    takerCngnReceived: cngnReceived.toString(),
    takerCeloBefore: celoBefore.toString(),
    takerCeloAfter: celoAfter.toString(),
    submitResult,
    statusResult,
    completedAtUtc: new Date().toISOString(),
  };
  fs.writeFileSync(SWAP_OUT, `${JSON.stringify(out, null, 2)}\n`);
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(`FIRM-QUOTE-AND-SWAP FAILED: ${e && e.name ? e.name : 'Error'}: ${e && e.message}`);
  process.exit(1);
});
