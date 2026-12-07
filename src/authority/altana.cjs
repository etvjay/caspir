// Altana wallet + scoped session key — Phase 3, Task 3.1.
//
// createWallet(admin) -> wallet, grantSession(wallet, agentKey, permissions)
// -> session, revokeSession(session) -> txHash.
//
// HONESTY (Ruling 13): the Altana SDK's CELO config is hardcoded to the real
// relay (https://relay.altana.network) and public RPC — there is no Anvil
// fork mode. A live on-chain grant therefore needs funded mainnet execution
// and CANNOT land on the fork. grantSession() returns a DESIGNED-ONLY session
// by default: the design (cap, allowlist, expiry) is real and enforced in
// our own code paths, but session.execute() refuses every call with
// DESIGNED-ONLY rather than pretending to send it. Pass { attemptLive: true }
// to attempt the real SDK grant; on the fork it fails with the relay's exact
// error (recorded in RECORDED_LIVE_GRANT_PROBE) and the session stays
// DESIGNED-ONLY. Nothing here fakes a live grant, a tx hash, or a KeyStore
// registration.
//
// SAFETY: there is NO default admin and NO private-key literal in this file.
// The admin signer is an explicit parameter everywhere it is needed:
// createWallet(adminSigner), grantSession(..., { adminSigner }) for a live
// attempt, revokeSession(session, adminSigner) for a live revoke. The caller
// builds the signer — e.g. signerFromPrivateKey(key) exported below — and
// owns the key material; this module never reads, stores, or prints a
// private key, except the agent key read from wallets/agent.key (chmod 600,
// gitignored) only for a live grant attempt. The production admin is the
// lender signer (lender key, wallets/lender.key) and must NEVER be passed
// here except by Jason at run time for a funded live grant. Fork tests use
// fresh SDK-generated signers (createPrivateKeySigner). No mainnet
// broadcast, no real funds.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { keccak256, toHex, isAddress } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');

// The Altana SDK is ESM-only ("type": "module", exports has "import" but no
// "require"), so this CJS module loads it with dynamic import() (cached).
// A bare require('@altananetwork/sdk') fails with ERR_PACKAGE_PATH_NOT_EXPORTED.
let sdkPromise = null;
function loadSdk() {
  if (!sdkPromise) sdkPromise = import('@altananetwork/sdk');
  return sdkPromise;
}

// --- Addresses (verified, see wallets/ALTANA.md and src/contracts) ---
const SETTLEMENT_CONTRACT = '0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94'; // InvoiceCloseCelo, Task 3.2 fix-round-1 build (fork; supersedes 0x0c626F… and 0x33E45b…)
const TEXTILE_REACTOR = '0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3'; // Textile LimitOrderReactor
const USDT = '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e';
const CNGN = '0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f';
const KEYSTORE = '0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c';
const AGENT_ADDRESS = '0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17'; // ERC-8004 agentId 10310 (current fork)

const CLOSE_SIGNATURE =
  'close((uint256,uint64,address,uint64,uint256),(uint8,bytes32,bytes32),(uint8,bytes32,bytes32),(uint256[2],uint256[2][2],uint256[2],uint256[9]))';
const CLOSE_SELECTOR = keccak256(toHex(CLOSE_SIGNATURE)).slice(0, 10); // 0x187ec212

const SESSION_TTL_SECONDS = 24 * 3600; // 24h expiry

const AGENT_KEY_PATH = path.join(__dirname, '..', '..', 'wallets', 'agent.key');

// Exact result of the one-off live-grant probe, 2026-12-07 00:56 WAT
// (script /tmp/altana_grant_try.cjs, Anvil account 0 admin, agent key as
// session signer, 100 USDT cap, 24h expiry). The relay answered in 3,835 ms;
// no transaction was sent and no funds moved. An earlier probe with a
// mistyped admin key (00:52 WAT) failed identically at 22.732702 CELO.
const RECORDED_LIVE_GRANT_PROBE =
  'AltanaError insufficient_funds: Not enough CELO for the registration: ' +
  'needs about 22.755482 CELO, you have 0 CELO. Add CELO on Celo. ' +
  '(probe 2026-12-07 00:56 WAT, relay https://relay.altana.network)';

function altanaClient() {
  return loadSdk().then(({ createClient, CELO }) =>
    createClient({
      chains: [CELO],
      defaultChainId: 42220,
      agentIdentity: false,
      appCode: 'scoped_celo',
    }),
  );
}

// Build an Altana admin signer from a private key. The caller owns the key
// material (fork test key, or the lender key at run time for a live grant);
// this module never stores it. Exported so callers can build the explicit
// admin signer this module's functions require, without importing the
// ESM-only SDK themselves.
async function signerFromPrivateKey(privateKey) {
  const { signerFromPrivateKey: mkSigner } = await loadSdk();
  return mkSigner(privateKey);
}

// The admin signer is an explicit parameter everywhere it is needed —
// there is no default admin. Throws before any relay call when missing.
function requireAdminSigner(adminSigner, where) {
  if (!adminSigner || !isAddress(adminSigner.address)) {
    throw new Error(
      `${where}: admin signer is required — pass an Altana Signer ` +
      `(e.g. signerFromPrivateKey(adminPrivateKey))`,
    );
  }
  return adminSigner;
}

// createWallet(adminSigner) -> { address, adminAddress, counterfactual }.
// Counterfactual registration with the Altana relay: no transaction, no funds.
// adminSigner is required: the wallet's admin authority. For a live grant
// the admin is the lender signer (Jason-only, at run time); fork tests pass
// a fresh generated signer. The wallet address is the admin signer address
// (Porto-style counterfactual account, same address on every chain).
async function createWallet(adminSigner) {
  const admin = requireAdminSigner(adminSigner, 'createWallet');
  const client = await altanaClient();
  const wallet = await client.createWallet({ signer: admin });
  return {
    address: wallet.address,
    adminAddress: admin.address,
    counterfactual: true,
    chainId: 42220,
  };
}

// buildSessionDesign({ advanceUsdt }) -> { calls, spend, expiry, closeSelector }.
// Pure logic: the scoped permissions for the close. Spend cap is exactly the
// advance (per token per day); allowlist is settlement close + Textile
// reactor swap + USDT transfer/approve ONLY; expiry is 24h from grant.
// The reactor rule carries no signature: its exact swap entrypoint is
// Task 4.2's (Textile) to determine, so it is allowlisted by contract only —
// do not narrow it without evidence. Per-quote binding is NOT expressible in
// this allowlist (see src/contracts/BINDING.md, Task 3.2); the allowlist
// bounds WHERE the session can call, never WHICH quote it may close.
function buildSessionDesign({ advanceUsdt }) {
  const cap = BigInt(advanceUsdt);
  if (cap <= 0n) throw new Error('advance must be > 0 (spend cap is exactly the advance)');
  const now = Math.floor(Date.now() / 1000);
  return {
    calls: [
      { to: SETTLEMENT_CONTRACT, signature: CLOSE_SIGNATURE },
      { to: TEXTILE_REACTOR },
      { to: USDT, signature: 'transfer(address,uint256)' },
      { to: USDT, signature: 'approve(address,uint256)' },
    ],
    spend: [{ token: USDT, limit: cap, period: 'day' }],
    expiry: now + SESSION_TTL_SECONDS,
    closeSelector: CLOSE_SELECTOR,
  };
}

function callAllowed(design, call) {
  if (!call || !isAddress(call.to)) return false;
  if (call.value !== undefined && call.value !== null && BigInt(call.value) !== 0n) return false;
  return design.calls.some((rule) => {
    if (rule.to.toLowerCase() !== call.to.toLowerCase()) return false;
    if (rule.signature && rule.signature !== call.signature) return false;
    return true;
  });
}

function makeSession(wallet, agentKey, design) {
  const session = {
    walletAddress: wallet.address,
    adminAddress: wallet.adminAddress,
    sessionKey: agentKey,
    permissions: { calls: design.calls, spend: design.spend },
    expiry: design.expiry,
    status: 'designed-only',
    liveGranted: false,
    liveGrantError: null,
    revoked: false,
    design,
    canExecute(call) {
      if (session.revoked) return false;
      if (Math.floor(Date.now() / 1000) > session.expiry) return false;
      return callAllowed(design, call);
    },
    async execute(call) {
      if (session.revoked) throw new Error('session revoked: call refused');
      if (Math.floor(Date.now() / 1000) > session.expiry) {
        throw new Error('session expired: call refused');
      }
      if (!callAllowed(design, call)) {
        throw new Error(`call not in the session allowlist: ${call && call.to} ${call && call.signature || ''}`);
      }
      if (!session.liveGranted) {
        throw new Error(
          'DESIGNED-ONLY: session has no live on-chain grant, so this call cannot execute. ' +
          `Live grant status: ${session.liveGrantError || 'not attempted'}`,
        );
      }
      // Live path: reachable only after a funded mainnet grant. Untested on
      // the fork (no live grant can exist there) — see SESSION.md.
      const client = await altanaClient();
      return client.execute({ session: session.liveSession, calls: [call] });
    },
  };
  return session;
}

// grantSession(wallet, agentKey, { advanceUsdt }, { attemptLive, adminSigner }) -> session.
// agentKey is the session key's ADDRESS (0xfae2...). By default the live
// grant is NOT attempted (the fork cannot grant — Ruling 13) and the session
// is returned DESIGNED-ONLY with the recorded probe error. With
// { attemptLive: true } the real SDK grant is attempted, signed by the
// adminSigner passed explicitly (the lender signer for a live grant —
// Jason-only, at run time); without it the attempt is refused before any
// relay call. On success the session is LIVE-GRANTED; on failure it stays
// DESIGNED-ONLY carrying the relay's exact error. Never throws for a failed
// grant; never fakes one.
async function grantSession(wallet, agentKey, { advanceUsdt }, opts = {}) {
  if (!isAddress(agentKey)) throw new Error(`grantSession: agentKey must be an address, got ${agentKey}`);
  const design = buildSessionDesign({ advanceUsdt });
  const session = makeSession(wallet, agentKey, design);
  if (!opts.attemptLive) {
    session.liveGrantError =
      'Live grant not attempted in this call (attemptLive not set). ' +
      `Recorded one-off probe: ${RECORDED_LIVE_GRANT_PROBE}`;
    return session;
  }
  // Live attempt: the admin signer is explicit — refuse before any relay
  // call (and before reading the agent key) when it is missing.
  const admin = requireAdminSigner(opts.adminSigner, 'grantSession: live grant');
  // Live attempt: the agent private key signs as the session signer.
  const agentKeyHex = fs.readFileSync(AGENT_KEY_PATH, 'utf8').trim();
  const agentAccount = privateKeyToAccount(agentKeyHex);
  if (agentAccount.address.toLowerCase() !== agentKey.toLowerCase()) {
    throw new Error('grantSession: wallets/agent.key does not match the agentKey address');
  }
  const client = await altanaClient();
  const { signerFromPrivateKey: mkSigner } = await loadSdk();
  try {
    const result = await client.grantSession({
      wallet: { address: wallet.address },
      signer: admin,
      sessionSigner: mkSigner(agentKeyHex),
      permissions: { calls: design.calls, spend: design.spend },
      expiry: design.expiry,
    });
    if (result && result.status === 'granted') {
      session.status = 'live-granted';
      session.liveGranted = true;
      session.liveGrantError = null;
      session.liveSession = result;
      session.keyId = result.keyId;
      session.keyHash = result.keyHash;
      session.grantTransactionHash = result.transactionHash || null;
    } else {
      session.liveGrantError =
        `Live grant returned status ${result && result.status}: ` +
        JSON.stringify(result && result.legs);
    }
  } catch (e) {
    session.liveGrantError = `${e && e.name || 'Error'}${e && e.code ? ` ${e.code}` : ''}: ${e && e.message}`;
  }
  return session;
}

// revokeSession(session, adminSigner?) -> { status, liveRevoked, transactionHash, reason }.
// One step. With no live grant there is nothing on-chain to revoke, so the
// revocation is local and transactionHash is null (never fabricated), and no
// admin signer is needed. After this call the session refuses every call.
// Idempotent: revoking twice is safe.
// Live path (a live grant exists): revokes on-chain via the SDK, signed by
// the adminSigner passed explicitly — refused before any relay call when it
// is missing. Untested on the fork (no live grant can exist there).
async function revokeSession(session, adminSigner) {
  if (session.revoked) {
    return { status: 'revoked', liveRevoked: false, transactionHash: null, reason: 'already revoked' };
  }
  session.revoked = true;
  if (!session.liveGranted) {
    return {
      status: 'revoked',
      liveRevoked: false,
      transactionHash: null,
      reason: 'No live on-chain grant existed (DESIGNED-ONLY), so no KeyStore revoke tx was sent; local revocation only.',
    };
  }
  // Live path: revoke on-chain via the SDK, signed by the explicit admin
  // signer. Untested on the fork (no live grant can exist there) — see SESSION.md.
  const admin = requireAdminSigner(adminSigner, 'revokeSession: live revoke');
  const client = await altanaClient();
  const result = await client.revokeSession({
    wallet: { address: session.walletAddress },
    signer: admin,
    session: session.liveSession,
  });
  return {
    status: result.status === 'revoked' ? 'revoked' : 'failed',
    liveRevoked: result.status === 'revoked',
    transactionHash: result.transactionHash || null,
    reason: result.status === 'revoked' ? 'KeyStore revoke confirmed' : JSON.stringify(result.legs),
  };
}

module.exports = {
  createWallet,
  grantSession,
  revokeSession,
  buildSessionDesign,
  signerFromPrivateKey,
  SETTLEMENT_CONTRACT,
  TEXTILE_REACTOR,
  USDT,
  CNGN,
  KEYSTORE,
  AGENT_ADDRESS,
  CLOSE_SIGNATURE,
  CLOSE_SELECTOR,
  SESSION_TTL_SECONDS,
  RECORDED_LIVE_GRANT_PROBE,
};
