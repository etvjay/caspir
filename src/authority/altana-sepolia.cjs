// Altana wallet + scoped session key — Celo Sepolia (Sepolia task S3).
//
// Sepolia twin of src/authority/altana.cjs (which is mainnet-hardcoded:
// CELO chain 42220, mainnet relay, fork settlement, mainnet USDT, Textile
// reactor). This module is Sepolia ONLY: CELO_SEPOLIA chain 11142220, the
// Altana TESTNET relay (https://testnet-relay.altana.network), the live
// Sepolia settlement, Sepolia USDT, and the labelled TNGN stand-in.
//
// The Textile LimitOrderReactor has NO Sepolia deployment and no Celo
// Sepolia corridor, so it is NOT in the Sepolia allowlist — and the
// mainnet reactor address is never put in a Sepolia allowlist as if it
// were live there.
//
// HONESTY: grantSepoliaSession() returns a DESIGNED-ONLY session by
// default. Pass { attemptLive: true } to attempt the real SDK grant; the
// relay's fee quote is taken FIRST (quoteGrantSession — nothing signed
// or sent) and the grant is NOT attempted when the quote says the wallet
// cannot pay. On failure the session stays DESIGNED-ONLY carrying the
// relay's exact error/quote. Nothing here fakes a live grant, a tx hash,
// or a KeyStore registration.
//
// SAFETY: there is NO default admin and NO private-key literal in this
// file. The admin signer is an explicit parameter everywhere it is
// needed; the caller builds the signer (signerFromPrivateKey, re-exported
// from ./altana.cjs) and owns the key material. The production admin is
// the lender signer (wallets/lender.key) and the session signer is the
// agent key (wallets/agent.key, read at run time only, address verified
// against the agentKey argument). No mainnet broadcast, no real funds.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { isAddress } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');
const {
  CLOSE_SIGNATURE,
  CLOSE_SELECTOR,
  signerFromPrivateKey,
} = require('./altana.cjs');

// The Altana SDK is ESM-only ("type": "module"), so this CJS module loads
// it with dynamic import() (cached). A bare require('@altananetwork/sdk')
// fails with ERR_PACKAGE_PATH_NOT_EXPORTED.
let sdkPromise = null;
function loadSdk() {
  if (!sdkPromise) sdkPromise = import('@altananetwork/sdk');
  return sdkPromise;
}

// --- Addresses (verified on Celo Sepolia, see the S3 brief) ---
const SEPOLIA_CHAIN_ID = 11142220;
const SEPOLIA_RPC = 'https://celo-sepolia.drpc.org';
const SEPOLIA_TESTNET_RELAY = 'https://testnet-relay.altana.network';
const SEPOLIA_KEYSTORE = '0xCC3df52B6aD826781AAD86EcEB1459ed0b1Ae3F6'; // SDK CELO_SEPOLIA.keyStore — verified: code present on Sepolia
const SEPOLIA_KEYSTORE_CONTROLLER = '0x54eAb49d805336DB8591BAAF9ac630D0A58Ad2cD';
const SEPOLIA_SETTLEMENT = '0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C'; // InvoiceCloseCelo, S1/S1b, bound to Sepolia agentId 1252
const SEPOLIA_USDT = '0xd077A400968890Eacc75cdc901F0356c943e4fDb'; // Sepolia USDT ("Tether USD", 6 decimals)
const TNGN = '0x3D9B49d4730eB8882c793d7750187B74eE26fb88'; // "Sepolia Test Naira" stand-in — Sepolia ONLY, NOT cNGN
const LENDER_ADDRESS = '0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78'; // Altana wallet admin
const AGENT_ADDRESS = '0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17'; // session key, Sepolia agentId 1252
const SESSION_TTL_SECONDS = 24 * 3600; // 24h expiry

// Run-size advance for the Sepolia run: exactly 1,463,462,509 raw TNGN
// (≈1,463.46 units — the 1 USDT run-size advance at the recorded preview
// rate). The spend cap is exactly this amount, per token per day.
const ADVANCE_TNGN = 1463462509n;

const AGENT_KEY_PATH = path.join(__dirname, '..', '..', 'wallets', 'agent.key');

function sepoliaClient() {
  return loadSdk().then(({ createClient, CELO_SEPOLIA }) =>
    createClient({
      chains: [CELO_SEPOLIA],
      defaultChainId: SEPOLIA_CHAIN_ID,
      agentIdentity: false,
      appCode: 'scoped_celo',
    }),
  );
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

// createSepoliaWallet(adminSigner) -> { address, adminAddress, counterfactual, chainId }.
// Counterfactual registration with the testnet relay: no transaction, no
// funds. The wallet address is the admin signer address (Porto-style
// counterfactual account, same address on every chain).
async function createSepoliaWallet(adminSigner) {
  const admin = requireAdminSigner(adminSigner, 'createSepoliaWallet');
  const client = await sepoliaClient();
  const wallet = await client.createWallet({ signer: admin });
  return {
    address: wallet.address,
    adminAddress: admin.address,
    counterfactual: true,
    chainId: SEPOLIA_CHAIN_ID,
  };
}

// buildSepoliaSessionDesign({ advanceTngn }) -> { calls, spend, expiry, closeSelector }.
// Pure logic: the scoped permissions for the Sepolia close. Spend cap is
// exactly the advance (TNGN, per day); allowlist is settlement close +
// Sepolia USDT transfer + TNGN transfer ONLY; expiry is 24h from grant.
// No reactor: the Textile LimitOrderReactor has no Sepolia deployment.
function buildSepoliaSessionDesign({ advanceTngn }) {
  const cap = BigInt(advanceTngn);
  if (cap <= 0n) throw new Error('advance must be > 0 (spend cap is exactly the advance)');
  const now = Math.floor(Date.now() / 1000);
  return {
    calls: [
      { to: SEPOLIA_SETTLEMENT, signature: CLOSE_SIGNATURE },
      { to: SEPOLIA_USDT, signature: 'transfer(address,uint256)' },
      { to: TNGN, signature: 'transfer(address,uint256)' },
    ],
    spend: [{ token: TNGN, limit: cap, period: 'day' }],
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

function makeSepoliaSession(wallet, agentKey, design) {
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
      // Live path: reachable only after a funded Sepolia grant. Untested
      // until such a grant exists — see SESSION.md.
      const client = await sepoliaClient();
      return client.execute({
        session: session.liveSession,
        calls: [call],
        chainId: SEPOLIA_CHAIN_ID,
      });
    },
  };
  return session;
}

// quoteSepoliaGrant({ wallet, adminSigner, sessionSigner, design }) -> SessionQuote.
// The relay's fee quote for the grant: what grantSession would cost, one
// line per leg, plus the balances that pay it. Nothing is signed or sent.
async function quoteSepoliaGrant({ wallet, adminSigner, sessionSigner, design }) {
  const admin = requireAdminSigner(adminSigner, 'quoteSepoliaGrant');
  if (!sessionSigner || !isAddress(sessionSigner.address)) {
    throw new Error('quoteSepoliaGrant: sessionSigner is required (the agent signer)');
  }
  const client = await sepoliaClient();
  return client.quoteGrantSession({
    wallet: { address: wallet.address },
    signer: admin,
    sessionSigner,
    permissions: { calls: design.calls, spend: design.spend },
    expiry: design.expiry,
    chainId: SEPOLIA_CHAIN_ID,
  });
}

// grantSepoliaSession(wallet, agentKey, { advanceTngn }, { attemptLive, adminSigner, quote }) -> session.
// agentKey is the session key's ADDRESS (0xfae2...). By default the live
// grant is NOT attempted and the session is returned DESIGNED-ONLY. With
// { attemptLive: true } the real SDK grant is attempted against the TESTNET
// relay, signed by the adminSigner passed explicitly (the lender signer —
// Jason-only, at run time); without it the attempt is refused before any
// relay call. When a quote is passed and any quoted balance is
// insufficient, the grant is NOT attempted: the session stays
// DESIGNED-ONLY carrying the exact quote. On success the session is
// LIVE-GRANTED; on failure it stays DESIGNED-ONLY carrying the relay's
// exact error. Never throws for a failed grant; never fakes one.
async function grantSepoliaSession(wallet, agentKey, { advanceTngn }, opts = {}) {
  if (!isAddress(agentKey)) throw new Error(`grantSepoliaSession: agentKey must be an address, got ${agentKey}`);
  const design = buildSepoliaSessionDesign({ advanceTngn });
  const session = makeSepoliaSession(wallet, agentKey, design);
  if (!opts.attemptLive) {
    session.liveGrantError =
      'Live grant not attempted in this call (attemptLive not set). ' +
      'Recorded mainnet probe: AltanaError insufficient_funds: needs about 22.755482 CELO, you have 0 CELO. ' +
      '(probe 2026-12-07 00:56 WAT, relay https://relay.altana.network)';
    return session;
  }
  // Live attempt: the admin signer is explicit — refuse before any relay
  // call (and before reading the agent key) when it is missing.
  const admin = requireAdminSigner(opts.adminSigner, 'grantSepoliaSession: live grant');
  // A quote that says the wallet cannot pay is a refusal before any grant
  // attempt: record the exact quote and stop.
  if (opts.quote && Array.isArray(opts.quote.balances)) {
    const short = opts.quote.balances.filter((b) => b.sufficient === false);
    if (short.length > 0) {
      session.liveGrantError =
        'BLOCKED by relay fee quote (grant not attempted): ' +
        short.map((b) => `${b.balance} ${b.symbol} held vs ${b.needed} needed on chain ${b.chainId}`).join('; ');
      session.quote = opts.quote;
      return session;
    }
  }
  // Live attempt: the agent private key signs as the session signer.
  const agentKeyHex = fs.readFileSync(AGENT_KEY_PATH, 'utf8').trim();
  const agentAccount = privateKeyToAccount(agentKeyHex);
  if (agentAccount.address.toLowerCase() !== agentKey.toLowerCase()) {
    throw new Error('grantSepoliaSession: wallets/agent.key does not match the agentKey address');
  }
  const client = await sepoliaClient();
  const { signerFromPrivateKey: mkSigner } = await loadSdk();
  const grantOpts = {
    wallet: { address: wallet.address },
    signer: admin,
    sessionSigner: mkSigner(agentKeyHex),
    permissions: { calls: design.calls, spend: design.spend },
    expiry: design.expiry,
    chainId: SEPOLIA_CHAIN_ID,
  };
  // expectedCost (from the quote) only words a shortfall failure: the
  // relay will not quote for a request it has already refused.
  if (opts.quote && Array.isArray(opts.quote.lines)) {
    const line = opts.quote.lines.find(
      (l) => l.chainId === SEPOLIA_CHAIN_ID && l.feeToken && l.needed !== undefined,
    );
    if (line) {
      grantOpts.expectedCost = {
        chainId: SEPOLIA_CHAIN_ID,
        token: line.feeToken,
        amount: BigInt(line.needed),
      };
    }
  }
  try {
    const result = await client.grantSession(grantOpts);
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

// revokeSepoliaSession(session, adminSigner?) -> { status, liveRevoked, transactionHash, reason }.
// One step. With no live grant there is nothing on-chain to revoke, so the
// revocation is local and transactionHash is null (never fabricated), and no
// admin signer is needed. Idempotent: revoking twice is safe.
// Live path (a live grant exists): revokes on-chain via the SDK, signed by
// the adminSigner passed explicitly — refused before any relay call when it
// is missing. Untested until a live Sepolia grant exists.
async function revokeSepoliaSession(session, adminSigner) {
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
  const admin = requireAdminSigner(adminSigner, 'revokeSepoliaSession: live revoke');
  const client = await sepoliaClient();
  const result = await client.revokeSession({
    wallet: { address: session.walletAddress },
    signer: admin,
    session: session.liveSession,
    chainId: SEPOLIA_CHAIN_ID,
  });
  return {
    status: result.status === 'revoked' ? 'revoked' : 'failed',
    liveRevoked: result.status === 'revoked',
    transactionHash: result.transactionHash || null,
    reason: result.status === 'revoked' ? 'KeyStore revoke confirmed' : JSON.stringify(result.legs),
  };
}

module.exports = {
  sepoliaClient,
  createSepoliaWallet,
  buildSepoliaSessionDesign,
  quoteSepoliaGrant,
  grantSepoliaSession,
  revokeSepoliaSession,
  signerFromPrivateKey,
  SEPOLIA_CHAIN_ID,
  SEPOLIA_RPC,
  SEPOLIA_TESTNET_RELAY,
  SEPOLIA_KEYSTORE,
  SEPOLIA_KEYSTORE_CONTROLLER,
  SEPOLIA_SETTLEMENT,
  SEPOLIA_USDT,
  TNGN,
  LENDER_ADDRESS,
  AGENT_ADDRESS,
  ADVANCE_TNGN,
  SESSION_TTL_SECONDS,
  CLOSE_SIGNATURE,
  CLOSE_SELECTOR,
};
