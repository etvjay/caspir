// Altana SEPOLIA session-grant fee quote — re-run, QUOTE ONLY.
//
// Re-attempts ONLY client.quoteGrantSession against the TESTNET relay
// (https://testnet-relay.altana.network). Per the SDK (dist/quoteSession.d.ts):
// "The quote runs the same planning as grantSession ... with every write
// replaced by a quote ... Nothing is signed or sent." No grant is attempted,
// no transaction is sent, no funds move. The raw response is saved to
// verification/altana-sepolia-quote-rerun.json (BigInts serialized as
// "<digits>n"). This re-run checks whether the S3/S4 relay refusal
// ("Invalid auth item nonce, expected 6, got 0" — S3; expected 10 on the
// S4 re-run) is stable: the "expected" value should have moved with the
// lender's Sepolia tx count. The quote itself does not reach the nonce
// check (the refusal happens at grant prepare time), so this records the
// quote's balances + sufficiency, NOT the refusal.
//
// Keys are read from wallets/*.key at run time only and never printed,
// logged, or committed. Session design (from
// src/authority/altana-sepolia.cjs buildSepoliaSessionDesign): spend cap
// exactly the advance 1,463,462,509 raw TNGN per day; allowlist =
// settlement close() + Sepolia USDT transfer + TNGN transfer ONLY;
// expiry 24h. Sepolia ONLY (chain 11142220) — no mainnet anything.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  createSepoliaWallet,
  buildSepoliaSessionDesign,
  quoteSepoliaGrant,
  signerFromPrivateKey,
  SEPOLIA_CHAIN_ID,
} = require('../src/authority/altana-sepolia.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const LENDER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'lender.key');
const AGENT_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'agent.key');
const ADVANCE_TNGN = 1_463_462_509n;

function jsonWithBigInt(value) {
  return JSON.stringify(value, (k, v) => (typeof v === 'bigint' ? `${v}n` : v), 2);
}

async function main() {
  const lenderKey = fs.readFileSync(LENDER_KEY_PATH, 'utf8').trim();
  const agentKey = fs.readFileSync(AGENT_KEY_PATH, 'utf8').trim();
  const lenderSigner = await signerFromPrivateKey(lenderKey);
  const agentSigner = await signerFromPrivateKey(agentKey);
  const wallet = await createSepoliaWallet(lenderSigner);
  const design = buildSepoliaSessionDesign({ advanceTngn: ADVANCE_TNGN });
  const started = Date.now();
  const quote = await quoteSepoliaGrant({
    wallet,
    adminSigner: lenderSigner,
    sessionSigner: agentSigner,
    design,
  });
  const ms = Date.now() - started;
  const outPath = path.join(REPO_ROOT, 'verification', 'altana-sepolia-quote-rerun.json');
  fs.writeFileSync(
    outPath,
    jsonWithBigInt({
      quotedAtUtc: new Date().toISOString(),
      quoteMs: ms,
      chainId: SEPOLIA_CHAIN_ID,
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
  console.log(`quote complete=${quote.complete} in ${ms} ms; raw response saved to verification/altana-sepolia-quote-rerun.json`);
  for (const line of quote.lines || []) {
    console.log(
      `line chain=${line.chainId} kind=${line.kind} payer=${line.payer} ` +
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
