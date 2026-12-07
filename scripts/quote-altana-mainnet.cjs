// Altana MAINNET session-grant fee quote — read-only.
//
// Calls client.quoteGrantSession only. Per the SDK (dist/quoteSession.d.ts):
// "The quote runs the same planning as grantSession and revokeSession (the
// same discovery reads, the same legs, the same bundling), with every write
// replaced by a quote: the relay's `prepareCalls` for relayed legs, a gas
// estimate for direct registry transactions. Nothing is signed or sent."
// No transaction, no funding, no registration. The raw response is saved to
// verification/altana-mainnet-quote.json (BigInts serialized as "<digits>n").
//
// Keys are read from wallets/*.key at run time only and never printed,
// logged, or committed. The lender (admin) and agent (session) signers are
// passed as objects to the quote call; the quote itself signs nothing.
//
// Session design (from src/authority/altana.cjs buildSessionDesign): spend
// cap exactly the advance — run size 1 USDT = 1,000,000 raw USDT (6
// decimals); allowlist = settlement close() + Textile LimitOrderReactor +
// USDT transfer/approve ONLY; expiry 24h. NOTE: the settlement address in
// the quoted permissions is the dead-fork deployment
// 0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94 — no mainnet settlement exists
// yet; it is replaced with the real mainnet deployment address at flip
// time. The quoted fee legs are the registration + session-key legs, whose
// cost does not depend on the allowlist's `to` addresses (inference —
// labelled as such in the record, not a relay statement).
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { buildSessionDesign, signerFromPrivateKey } = require('../src/authority/altana.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const LENDER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'lender.key');
const AGENT_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'agent.key');

let sdkPromise = null;
function loadSdk() {
  if (!sdkPromise) sdkPromise = import('@altananetwork/sdk');
  return sdkPromise;
}

function jsonWithBigInt(value) {
  return JSON.stringify(value, (k, v) => (typeof v === 'bigint' ? `${v}n` : v), 2);
}

async function main() {
  const { createClient, CELO } = await loadSdk();
  const client = await createClient({
    chains: [CELO],
    defaultChainId: 42220,
    agentIdentity: false,
    appCode: 'scoped_celo',
  });
  const lenderKey = fs.readFileSync(LENDER_KEY_PATH, 'utf8').trim();
  const agentKey = fs.readFileSync(AGENT_KEY_PATH, 'utf8').trim();
  const lenderSigner = await signerFromPrivateKey(lenderKey);
  const agentSigner = await signerFromPrivateKey(agentKey);
  const wallet = await client.createWallet({ signer: lenderSigner });
  // Run size 1 USDT: spend cap is exactly 1 USDT = 1,000,000 raw (6 decimals).
  const design = buildSessionDesign({ advanceUsdt: 1_000_000n });
  const started = Date.now();
  const quote = await client.quoteGrantSession({
    wallet: { address: wallet.address },
    signer: lenderSigner,
    sessionSigner: agentSigner,
    permissions: { calls: design.calls, spend: design.spend },
    expiry: design.expiry,
    chainId: 42220,
  });
  const ms = Date.now() - started;
  const outPath = path.join(REPO_ROOT, 'verification', 'altana-mainnet-quote.json');
  fs.writeFileSync(
    outPath,
    jsonWithBigInt({
      quotedAtUtc: new Date().toISOString(),
      quoteMs: ms,
      walletAddress: wallet.address,
      adminAddress: lenderSigner.address,
      sessionKeyAddress: agentSigner.address,
      design: {
        calls: design.calls,
        spend: design.spend.map((s) => ({ token: s.token, limit: s.limit.toString(), period: s.period })),
        expiry: design.expiry,
      },
      quote,
    }),
    'utf8',
  );
  console.log(`quote complete=${quote.complete} in ${ms} ms; raw response saved to verification/altana-mainnet-quote.json`);
  for (const line of quote.lines || []) {
    console.log(
      `line chain=${line.chainId} kind=${line.kind} via=${line.via || ''} payer=${line.payer} ` +
        `fee=${line.fee !== undefined ? line.fee.toString() : 'n/a'} feeToken=${line.feeToken} ` +
        `value=${line.value !== undefined ? line.value.toString() : 'n/a'} ` +
        `needed=${line.needed !== undefined ? line.needed.toString() : 'n/a'} ` +
        `neededFromRelay=${line.neededFromRelay} reason=${line.reason || ''} deferred=${line.deferred || false}`,
    );
  }
  for (const b of quote.balances || []) {
    console.log(
      `balance chain=${b.chainId} token=${b.token} symbol=${b.symbol} decimals=${b.decimals} ` +
        `balance=${b.balance.toString()} needed=${b.needed.toString()} sufficient=${b.sufficient} reason=${b.reason || ''}`,
    );
  }
}

main().catch((e) => {
  console.error(`QUOTE FAILED: ${e && e.name ? e.name : 'Error'}${e && e.code ? ` ${e.code}` : ''}: ${e && e.message}`);
  process.exit(1);
});
