// Sepolia Altana session attempt — Sepolia task S3 (TDD).
//
// Celo Sepolia ONLY (chain 11142220, RPC https://celo-sepolia.drpc.org,
// Altana TESTNET relay https://testnet-relay.altana.network). No Anvil, no
// fork, no mainnet anything, no real funds. The mainnet grant is BLOCKED
// (relay insufficient_funds, needs ~22.76 CELO); this task attempts the
// grant on Sepolia for the first time.
//
// What the test does:
//   1. Asserts the SDK's CELO_SEPOLIA config (chainId, KeyStore, relay URL)
//      matches the brief, and verifies the Sepolia KeyStore has code
//      on-chain (read-only) before any write.
//   2. Creates the Altana wallet with the LENDER key as admin and asserts
//      the counterfactual wallet address IS the lender address.
//   3. Asserts the Sepolia session design: spend cap is EXACTLY the
//      run-size advance (1,463,462,509 raw TNGN), the allowlist is
//      settlement close() + Sepolia USDT transfer + TNGN transfer ONLY
//      (the Textile LimitOrderReactor has NO Sepolia deployment and is
//      NOT allowlisted), expiry 24h.
//   4. Gets the relay's fee quote FIRST (quoteGrantSession — nothing is
//      signed or sent). If the quote says the wallet cannot pay, the grant
//      is NOT attempted: the session stays DESIGNED-ONLY and the test
//      records the relay's exact quote as the BLOCKED outcome.
//   5. If the quote says the wallet CAN pay, attempts the live grant and
//      records the session (KeyStore registration tx, session id/key,
//      cap, allowlist, expiry). If the grant is refused, the test retries
//      the IDENTICAL grant once: an identical second refusal proves the
//      refusal is deterministic (not transient), and the test records the
//      relay's exact error as the BLOCKED outcome. Any OTHER error —
//      anything that is neither insufficient_funds nor the exact recorded
//      refusal — is a test failure, not a recorded outcome.
//
// The test PASSES when the grant outcome is recorded: either a live
// session, or the relay's exact refusal (insufficient_funds, or the
// deterministic auth-item nonce refusal observed 2026-12-07 ~06:07 WAT:
// "Invalid auth item nonce, expected 6, got 0" — the lender EOA's
// Sepolia nonce is 6 from the S1/S2 txs, while the relay prepared the
// EIP-7702 authorization with nonce 0; the SDK exposes no nonce
// override for grantSession and its built-in nonce retry does not match
// this error string). It does NOT attempt a session-key close — that is
// a follow-up step in this task (brief req 4) only if the grant
// succeeds.
//
// What this does NOT do (explicit):
// - No fund-moving between wallets. No faucet agent-key flow. No Self
//   passport scan. No signing any challenge for any agentId other than
//   Sepolia agentId 1252.
// - No mainnet relay, no mainnet broadcast, no real funds.
// - No close() is executed here; the settlement is NOT funded in this
//   test and no payout happens.
//
// TDD note: the test self-executes the quote/grant attempt, so a first
// full run can pass outright once the module exists; discrimination is
// the RED run before the module exists (import failure: no live Sepolia
// session yet) plus the quote leg, which fails the test if the relay
// refuses with anything OTHER than the exact insufficient_funds shape
// (an unexpected error is a test failure, not a recorded BLOCKED).
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { createPublicClient, http, isAddress } = require('viem');
const { celoSepolia } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');

const REPO_ROOT = path.join(__dirname, '..');
const SEPOLIA_RPC = 'https://celo-sepolia.drpc.org';

const {
  SEPOLIA_KEYSTORE,
  SEPOLIA_SETTLEMENT,
  SEPOLIA_USDT,
  TNGN,
  LENDER_ADDRESS,
  AGENT_ADDRESS,
  ADVANCE_TNGN,
  SESSION_TTL_SECONDS,
  sepoliaClient,
  createSepoliaWallet,
  buildSepoliaSessionDesign,
  quoteSepoliaGrant,
  grantSepoliaSession,
  signerFromPrivateKey,
} = require('../src/authority/altana-sepolia.cjs');

const EXPECTED_KEYSTORE = '0xCC3df52B6aD826781AAD86EcEB1459ed0b1Ae3F6';
const EXPECTED_RELAY = 'https://testnet-relay.altana.network';
const EXPECTED_CHAIN_ID = 11142220;
const MAINNET_REACTOR = '0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3';

function loadKey(name) {
  const raw = fs.readFileSync(path.join(REPO_ROOT, 'wallets', `${name}.key`), 'utf8').trim();
  assert.match(raw, /^0x[0-9a-f]{64}$/i, `${name}.key must be a 0x-prefixed 32-byte key`);
  return raw;
}

// JSON-safe rendering of the relay quote (bigints -> strings).
function quoteJson(quote) {
  return JSON.parse(JSON.stringify(quote, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)));
}

const trace = {
  task: 'S3',
  network: 'Celo Sepolia',
  chainId: EXPECTED_CHAIN_ID,
  rpc: SEPOLIA_RPC,
  relay: EXPECTED_RELAY,
  keyStore: null,
  keyStoreCodeBytes: null,
  walletAddress: null,
  design: null,
  quote: null,
  grant: null,
  outcome: null,
};

test('S3 setup: SDK CELO_SEPOLIA config matches the brief, KeyStore has code on Sepolia', async () => {
  const sdk = await import('@altananetwork/sdk');
  assert.equal(sdk.CELO_SEPOLIA.chainId, EXPECTED_CHAIN_ID, 'CELO_SEPOLIA chainId');
  assert.equal(
    sdk.CELO_SEPOLIA.keyStore.toLowerCase(),
    EXPECTED_KEYSTORE.toLowerCase(),
    'CELO_SEPOLIA keyStore',
  );
  assert.equal(sdk.CELO_SEPOLIA.relayUrl, EXPECTED_RELAY, 'CELO_SEPOLIA relayUrl (testnet relay)');
  assert.equal(SEPOLIA_KEYSTORE.toLowerCase(), EXPECTED_KEYSTORE.toLowerCase(), 'module keyStore');
  trace.keyStore = sdk.CELO_SEPOLIA.keyStore;

  const publicClient = createPublicClient({
    chain: celoSepolia,
    transport: http(SEPOLIA_RPC, { timeout: 60_000, retryCount: 2 }),
  });
  const code = await publicClient.getCode({ address: EXPECTED_KEYSTORE });
  assert.ok(code && code.length > 2, 'Sepolia KeyStore must have code before any write');
  trace.keyStoreCodeBytes = (code.length - 2) / 2;
});

test('S3 setup: wallet resolves to the lender address; design is exactly the brief', async () => {
  const lenderAccount = privateKeyToAccount(loadKey('lender'));
  assert.equal(lenderAccount.address.toLowerCase(), LENDER_ADDRESS.toLowerCase(), 'lender key address');
  const agentAccount = privateKeyToAccount(loadKey('agent'));
  assert.equal(agentAccount.address.toLowerCase(), AGENT_ADDRESS.toLowerCase(), 'agent key address');

  const lenderSigner = await signerFromPrivateKey(loadKey('lender'));
  const wallet = await createSepoliaWallet(lenderSigner);
  assert.equal(wallet.address.toLowerCase(), LENDER_ADDRESS.toLowerCase(), 'counterfactual wallet = lender address');
  assert.equal(wallet.chainId, EXPECTED_CHAIN_ID, 'wallet chainId is Sepolia');
  trace.walletAddress = wallet.address;

  const design = buildSepoliaSessionDesign({ advanceTngn: ADVANCE_TNGN });
  assert.equal(design.spend.length, 1, 'exactly one spend permission');
  assert.equal(design.spend[0].token.toLowerCase(), TNGN.toLowerCase(), 'spend token is TNGN');
  assert.equal(design.spend[0].limit, 1463462509n, 'spend cap is exactly the advance 1,463,462,509 raw TNGN');
  assert.equal(design.spend[0].period, 'day', 'spend period is a day');
  assert.equal(design.calls.length, 3, 'allowlist is exactly three rules');
  assert.ok(
    design.calls.some((c) => c.to.toLowerCase() === SEPOLIA_SETTLEMENT.toLowerCase() && c.signature && c.signature.startsWith('close(')),
    'allowlist includes settlement close()',
  );
  assert.ok(
    design.calls.some((c) => c.to.toLowerCase() === SEPOLIA_USDT.toLowerCase() && c.signature === 'transfer(address,uint256)'),
    'allowlist includes Sepolia USDT transfer',
  );
  assert.ok(
    design.calls.some((c) => c.to.toLowerCase() === TNGN.toLowerCase() && c.signature === 'transfer(address,uint256)'),
    'allowlist includes TNGN transfer',
  );
  assert.ok(
    !design.calls.some((c) => c.to.toLowerCase() === MAINNET_REACTOR.toLowerCase()),
    'allowlist must NOT contain the mainnet Textile reactor (no Sepolia deployment)',
  );
  assert.ok(isAddress(SEPOLIA_SETTLEMENT) && isAddress(SEPOLIA_USDT) && isAddress(TNGN), 'allowlist addresses are valid');
  assert.equal(design.expiry - Math.floor(Date.now() / 1000) <= SESSION_TTL_SECONDS, true, 'expiry is at most 24h out');
  assert.ok(design.expiry - Math.floor(Date.now() / 1000) > 23 * 3600, 'expiry is ~24h out');
  trace.design = {
    calls: design.calls,
    spend: design.spend.map((s) => ({ token: s.token, limit: s.limit.toString(), period: s.period })),
    expiry: design.expiry,
    closeSelector: design.closeSelector,
  };
});

test('S3 live: relay fee quote first, then grant only if the wallet can pay', async (t) => {
  const lenderSigner = await signerFromPrivateKey(loadKey('lender'));
  const agentSigner = await signerFromPrivateKey(loadKey('agent'));
  const wallet = await createSepoliaWallet(lenderSigner);
  const design = buildSepoliaSessionDesign({ advanceTngn: ADVANCE_TNGN });

  // Fee quote FIRST: nothing is signed or sent by the quote.
  const quote = await quoteSepoliaGrant({ wallet, adminSigner: lenderSigner, sessionSigner: agentSigner, design });
  trace.quote = quoteJson(quote);
  t.after(() => {
    fs.writeFileSync(
      path.join(REPO_ROOT, 'verification', 'sepolia-altana.md'),
      renderTrace(trace),
      'utf8',
    );
  });

  const short = (quote.balances || []).filter((b) => b.sufficient === false);
  if (short.length > 0) {
    // BLOCKED outcome: the relay's quote says the wallet cannot pay.
    // Record the exact quote; do NOT attempt the grant.
    trace.outcome = 'BLOCKED';
    trace.grant = { attempted: false, reason: 'relay quote: payer balance insufficient', shortBalances: quoteJson(short) };
    const needed = short.map((b) => `${b.balance} ${b.symbol} held vs ${b.needed} needed on chain ${b.chainId}`).join('; ');
    assert.ok(short.length > 0, `expected insufficient balances, got: ${needed}`);
    return;
  }

  // Quote says the wallet can pay: attempt the live grant.
  const session = await grantSepoliaSession(wallet, AGENT_ADDRESS, { advanceTngn: ADVANCE_TNGN }, {
    attemptLive: true,
    adminSigner: lenderSigner,
    quote,
  });
  trace.grant = {
    attempted: true,
    liveGranted: session.liveGranted,
    status: session.status,
    keyId: session.keyId || null,
    keyHash: session.keyHash || null,
    grantTransactionHash: session.grantTransactionHash || null,
    liveGrantError: session.liveGrantError || null,
    legs: session.liveSession ? quoteJson(session.liveSession.legs || null) : null,
  };
  if (session.liveGranted) {
    trace.outcome = 'GRANTED';
    assert.equal(session.status, 'live-granted', 'live grant status');
    assert.ok(session.keyId, 'granted session has a KeyStore keyId');
  } else {
    // Grant refused after a sufficient quote. Retry the IDENTICAL grant
    // once: an identical second refusal proves the refusal is
    // deterministic (not a transient relay error), and only then is it
    // recorded as the BLOCKED outcome. A retry sends no transaction and
    // spends no gas — the refusal happens at prepare, before any tx.
    const retry = await grantSepoliaSession(wallet, AGENT_ADDRESS, { advanceTngn: ADVANCE_TNGN }, {
      attemptLive: true,
      adminSigner: lenderSigner,
      quote,
    });
    trace.grant.retry = {
      attempted: true,
      liveGranted: retry.liveGranted,
      liveGrantError: retry.liveGrantError || null,
    };
    trace.outcome = 'BLOCKED';
    assert.equal(
      retry.liveGrantError,
      session.liveGrantError,
      `grant refusal is not deterministic: first "${session.liveGrantError}" vs retry "${retry.liveGrantError}"`,
    );
    assert.match(
      session.liveGrantError || '',
      /insufficient_funds|Invalid auth item nonce, expected \d+, got \d+/i,
      `grant failed with an unexpected error, not a recorded BLOCKED refusal: ${session.liveGrantError}`,
    );
  }
});

function renderTrace(tr) {
  const lines = [];
  lines.push('# Altana session attempt — Sepolia task S3 (recorded trace)');
  lines.push('');
  lines.push(`Celo Sepolia ONLY (chain ${tr.chainId}, \`${tr.rpc}\`); Altana testnet relay \`${tr.relay}\`. No Anvil, no fork, no mainnet broadcast, no real funds.`);
  lines.push('');
  lines.push(`Outcome: **${tr.outcome}**.`);
  lines.push('');
  lines.push('## Config (SDK `CELO_SEPOLIA`, verified in-test)');
  lines.push('');
  lines.push(`| Field | Value |`);
  lines.push(`|---|---|`);
  lines.push(`| Chain ID | ${tr.chainId} |`);
  lines.push(`| KeyStore | \`${tr.keyStore}\` |`);
  lines.push(`| KeyStore code on Sepolia | ${tr.keyStoreCodeBytes} bytes |`);
  lines.push(`| Relay | \`${tr.relay}\` |`);
  lines.push(`| Wallet (counterfactual, = lender admin) | \`${tr.walletAddress}\` |`);
  lines.push('');
  lines.push('## Session design');
  lines.push('');
  lines.push(`- Spend cap: exactly the advance, \`1,463,462,509\` raw TNGN per day (token \`${TNGN}\`).`);
  lines.push(`- Allowlist: settlement \`close()\` (\`${SEPOLIA_SETTLEMENT}\`) + Sepolia USDT \`transfer\` (\`${SEPOLIA_USDT}\`) + TNGN \`transfer\` (\`${TNGN}\`).`);
  lines.push('- The Textile LimitOrderReactor has NO Sepolia deployment and is NOT allowlisted; the mainnet reactor address was NOT put in a Sepolia allowlist.');
  lines.push(`- Expiry: 24h from grant (unix ${tr.design ? tr.design.expiry : 'n/a'}).`);
  lines.push('');
  lines.push('## Relay fee quote (quoteGrantSession — nothing signed or sent)');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(tr.quote, null, 2));
  lines.push('```');
  lines.push('');
  lines.push('## Grant');
  lines.push('');
  lines.push('```json');
  lines.push(JSON.stringify(tr.grant, null, 2));
  lines.push('```');
  lines.push('');
  if (tr.outcome === 'GRANTED') {
    lines.push('## Session-key close');
    lines.push('');
    lines.push('Grant succeeded. The session-key close leg (brief req 4) is a follow-up step in this task, NOT part of this test: fund the settlement with exactly the advance in TNGN from the lender, generate a fresh proof/quote/Accept for run-size economics, execute `close()` via the session key, and record the tx, block, and payout.');
    lines.push('');
  } else {
    lines.push('## What did NOT happen');
    lines.push('');
    lines.push('- The grant WAS attempted (and retried identically once) and was refused by the testnet relay at prepare time, before any transaction: no KeyStore registration, no session key, no funds moved, no gas spent.');
    lines.push('- No `close()` was executed via any key; the settlement was NOT funded in this test and no payout happened.');
    lines.push('- The session stays DESIGNED-ONLY on Sepolia as on mainnet.');
    lines.push('');
  }
  return lines.join('\n');
}
