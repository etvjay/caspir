// Altana MAINNET session grant — Caspir flip, step (e).
//
// Attempts the live grant via src/authority/altana.cjs grantSession()
// with { attemptLive: true }: admin = lender signer, session key = agent
// key, cap = exactly the 1 USDT advance, allowlist = settlement close +
// Textile LimitOrderReactor + USDT transfer/approve ONLY, expiry 24h.
//
// TAGGING EXCEPTION (named, not silent): the grant is relay-submitted —
// the Altana relay builds and broadcasts the KeyStore txs, so they do NOT
// go through the ONE tagged client in src/attribution/tagged-client.cjs
// and the suffix may not survive. If a grant tx hash is returned, this
// script decodes it and records whether celo_b836e07bbac8 survived.
//
// KNOWN LIMITATION (recorded, not hidden): the session design's close()
// rule points at the dead-fork settlement 0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94
// — no mainnet settlement exists yet (deployment is gated on the
// independent recipient). A session-key close of the real mainnet
// settlement needs a FRESH grant with the real settlement address once it
// deploys. The lender-EOA close (proven on Sepolia) is the fallback.
//
// On grant failure the script records the relay's exact error verbatim
// and exits 0 with liveGranted:false (the flip continues with the
// fallback) — it never retries with changed terms. Keys are read from
// wallets/*.key at run time only and never printed, logged, or committed.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createWallet, grantSession, signerFromPrivateKey, AGENT_ADDRESS } = require('../src/authority/altana.cjs');
const { verifyTaggedTx, ASSIGNED_TAG } = require('../src/attribution/tagged-client.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const LENDER_KEY_PATH = path.join(REPO_ROOT, 'wallets', 'lender.key');
const OUT_PATH = path.join(REPO_ROOT, 'verification', 'altana-mainnet-grant.json');

async function main() {
  const started = Date.now();
  const lenderKey = fs.readFileSync(LENDER_KEY_PATH, 'utf8').trim();
  const lenderSigner = await signerFromPrivateKey(lenderKey);
  const wallet = await createWallet(lenderSigner);
  const session = await grantSession(wallet, AGENT_ADDRESS, { advanceUsdt: 1_000_000 }, { attemptLive: true, adminSigner: lenderSigner });
  const ms = Date.now() - started;

  // If the relay returned a grant tx hash, check whether the tag survived.
  let grantTxTag = null;
  if (session.grantTransactionHash) {
    const decoded = await verifyTaggedTx(session.grantTransactionHash);
    grantTxTag = decoded ? decoded.codes : null;
  }

  const bigIntSafe = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? x.toString() : x)));
  const out = {
    grantedAtUtc: new Date().toISOString(),
    grantMs: ms,
    walletAddress: session.walletAddress,
    adminAddress: session.adminAddress,
    sessionKey: session.sessionKey,
    status: session.status,
    liveGranted: !!session.liveGranted,
    keyId: session.keyId || null,
    keyHash: session.keyHash || null,
    grantTransactionHash: session.grantTransactionHash || null,
    grantTxTagCodes: grantTxTag,
    grantTxAssignedTagSurvived: grantTxTag ? grantTxTag.includes(ASSIGNED_TAG) : null,
    liveGrantError: session.liveGrantError || null,
    permissions: bigIntSafe(session.permissions),
    expiry: session.expiry,
    knownLimitation: 'Session close() rule points at dead-fork settlement 0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94; a session-key close of the real mainnet settlement needs a fresh grant with the real settlement address once it deploys. Lender-EOA close is the fallback.',
    taggingException: 'Grant txs are relay-submitted, not sent through the tagged client; the suffix may not survive. See grantTxTagCodes above.',
  };
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(out, null, 2)}\n`);
  console.log(JSON.stringify(out, null, 2));
}

main().catch((e) => {
  console.error(`GRANT FAILED: ${e && e.name ? e.name : 'Error'}: ${e && e.message}`);
  process.exit(1);
});
