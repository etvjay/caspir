// RECON ONLY: request a firm Textile quote for WCELO -> USDT with the
// LENDER as taker (it already holds 29 CELO), purely to inspect the swap
// mechanics (swap.to, swap.value, spender) before moving any CELO.
// No transaction is sent. The quote is left to lapse unused.
// The lender key signs an off-chain TakerControl proof only; nothing is
// broadcast and the key is never printed.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { toHex } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');

const REPO_ROOT = path.join(__dirname, '..');
const LENDER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'lender.key');
const LENDER = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78';
const WCELO = '0x471EcE3750Da237f93B8E339c536989b8978a438';
const USDT = '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e';
const RFQ_API = 'https://api.textilecredit.com/v2';

function loadKey(p) {
  const raw = fs.readFileSync(p, 'utf8').trim();
  return raw.startsWith('0x') ? raw : `0x${raw}`;
}

async function main() {
  const account = privateKeyToAccount(loadKey(LENDER_KEY_PATH));
  if (account.address.toLowerCase() !== LENDER.toLowerCase()) throw new Error('lender key mismatch');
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
  const body = {
    chainId: 42220,
    sellToken: WCELO,
    buyToken: USDT,
    sellAmount: (21n * 10n ** 18n).toString(),
    taker: LENDER,
    takerProof: { nonce, issuedAt, signature },
  };
  const res = await fetch(`${RFQ_API}/rfq/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(75_000),
  });
  const text = await res.text();
  if (!res.ok) {
    console.log(JSON.stringify({ http: res.status, error: text.slice(0, 500) }, null, 2));
    return;
  }
  const { data } = JSON.parse(text);
  if (!data || data.status !== 'quoted') {
    console.log(JSON.stringify({ status: data && data.status, reason: data && data.reason }, null, 2));
    return;
  }
  const q = data.quote;
  const swap = data.transactions.swap;
  console.log(JSON.stringify({
    rfqId: data.rfqId,
    status: data.status,
    sellAmount: q.sellAmount,
    buyAmount: q.buyAmount,
    feeAmount: q.feeAmount,
    takerPays: q.takerPays,
    reactor: q.reactor,
    spender: q.spender,
    taker: q.taker,
    expiresAt: q.expiresAt,
    orderDeadline: q.orderDeadline,
    swapTo: swap.to,
    swapValue: swap.value,
    swapDataLen: swap.data.length,
    swapDataHead: swap.data.slice(0, 74),
    approval: data.transactions.approval ? { to: data.transactions.approval.to, value: data.transactions.approval.value, dataHead: data.transactions.approval.data.slice(0, 74) } : null,
  }, null, 2));
  console.log('NOTE: recon quote left to lapse unused; no transaction sent.');
}

main().catch((e) => { console.error(`RECON FAILED: ${e.message}`); process.exit(1); });
