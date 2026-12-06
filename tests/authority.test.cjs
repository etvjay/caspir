// Authority tests — Phase 3, Task 3.1 (TDD: written before src/authority/altana.cjs).
// Altana wallet + scoped session key for the close. Anvil fork only (127.0.0.1:8545).
// Run: node --test tests/authority.test.cjs   (from ~/workspace/scoped-celo)
//
// Honesty note (Ruling 13): the Altana SDK's CELO config is hardcoded to the
// real relay/public RPC — there is no fork mode, so a live on-chain grant
// cannot land on the fork. These tests therefore assert what the fork CAN
// prove: the session DESIGN (cap, allowlist, expiry) as pure logic, the
// allowlist/revocation enforcement in our own code paths, and that the
// session is honestly reported DESIGNED-ONLY (never LIVE-GRANTED) until a
// funded mainnet grant lands. No test fakes a live grant.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  createWallet,
  grantSession,
  revokeSession,
  buildSessionDesign,
  SETTLEMENT_CONTRACT,
  TEXTILE_REACTOR,
  USDT,
  AGENT_ADDRESS,
  ANVIL_ADMIN_ADDRESS,
  EXPECTED_WALLET_ADDRESS,
  CLOSE_SELECTOR,
} = require('../src/authority/altana.cjs');

// 100 USDT advance, 6 decimals — the exact-advance cap (no open-ended cap).
const ADVANCE_USDT = 100_000_000n;

// Calls the close needs, in the form session.execute() receives them.
const closeCall = { to: SETTLEMENT_CONTRACT, signature: 'close((uint256,uint64,address,uint64,uint256),(uint8,bytes32,bytes32),(uint8,bytes32,bytes32),(uint256[2],uint256[2][2],uint256[2],uint256[9]))', value: 0n };
const transferToSelfCall = { to: USDT, signature: 'transfer(address,uint256)', value: 0n };
const cngnTransferCall = { to: '0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f', signature: 'transfer(address,uint256)', value: 0n };
const arbitraryCall = { to: '0xC933D26230F9D2124b315b037c71d7DC7271EFBF', signature: 'transfer(address,uint256)', value: 0n };

test('session design grants exactly the close allowlist, USDT spend cap and 24h expiry', () => {
  const before = Math.floor(Date.now() / 1000);
  const design = buildSessionDesign({ advanceUsdt: ADVANCE_USDT });
  const after = Math.floor(Date.now() / 1000);
  // Allowlist: settlement close + Textile reactor swap + USDT transfer/approve ONLY.
  assert.deepEqual(design.calls, [
    { to: SETTLEMENT_CONTRACT, signature: closeCall.signature },
    { to: TEXTILE_REACTOR },
    { to: USDT, signature: 'transfer(address,uint256)' },
    { to: USDT, signature: 'approve(address,uint256)' },
  ]);
  // Spend cap is exactly the advance, per token per day — never open-ended.
  assert.deepEqual(design.spend, [{ token: USDT, limit: ADVANCE_USDT, period: 'day' }]);
  // Expiry is 24h from grant.
  assert.ok(design.expiry >= before + 24 * 3600 && design.expiry <= after + 24 * 3600);
  // The close selector in the design matches InvoiceCloseCelo.close on the fork.
  assert.equal(CLOSE_SELECTOR, '0x187ec212');
  assert.equal(design.closeSelector, '0x187ec212');
});

test('session key can call close() and nothing else', async () => {
  const wallet = await createWallet();
  // Counterfactual wallet address for Anvil account 0 as admin — verified by
  // the SDK (wallet address = admin signer address, Porto-style counterfactual
  // account, same address on every chain). NOTE: the 23:44 WAT experiment in
  // wallets/ALTANA.md used a mistyped admin key (...f4f3ff80), so its wallet
  // 0x7f225583E3bCE24E0DEaA116EcFF1E552Cb74272 is that typo'd key's EOA, not
  // Anvil account 0.
  assert.equal(wallet.address.toLowerCase(), EXPECTED_WALLET_ADDRESS.toLowerCase());
  assert.equal(wallet.adminAddress.toLowerCase(), ANVIL_ADMIN_ADDRESS.toLowerCase());
  const session = await grantSession(wallet, AGENT_ADDRESS, { advanceUsdt: ADVANCE_USDT });
  // Honest status: no live on-chain grant exists on the fork (Ruling 13).
  // The recorded one-off probe (00:52 WAT) failed with insufficient_funds.
  assert.equal(session.status, 'designed-only');
  assert.equal(session.liveGranted, false);
  assert.match(session.liveGrantError, /insufficient_funds/);
  // close() passes local allowlist validation; anything else is refused.
  assert.equal(session.canExecute(closeCall), true);
  assert.equal(session.canExecute(cngnTransferCall), false);
  assert.equal(session.canExecute(arbitraryCall), false);
  await assert.rejects(() => session.execute(cngnTransferCall), /not in the session allowlist/);
  await assert.rejects(() => session.execute(arbitraryCall), /not in the session allowlist/);
  // LIMITATION (recorded, not hidden): USDT transfer IS in the allowlist —
  // the close needs it to forward unspent USDT to the settlement contract —
  // and a CallPermission carries only {to, signature}, no argument
  // constraint. So a USDT transfer to ANY recipient passes allowlist
  // validation; only the spend cap (exactly the advance) bounds it. The
  // session can therefore move USDT to self up to the cap — the cap, not the
  // allowlist, is the protection there.
  assert.equal(session.canExecute(transferToSelfCall), true);
  // Even the allowed close() cannot execute on-chain: there is no live grant
  // to execute under, so it must refuse rather than pretend to send it.
  await assert.rejects(() => session.execute(transferToSelfCall), /DESIGNED-ONLY/);
  await assert.rejects(() => session.execute(closeCall), /DESIGNED-ONLY/);
});

test('owner revokes the session in one transaction', async () => {
  const wallet = await createWallet();
  const session = await grantSession(wallet, AGENT_ADDRESS, { advanceUsdt: ADVANCE_USDT });
  const tx = await revokeSession(session);
  // One local revocation step; no live grant existed, so no on-chain tx hash
  // is fabricated — liveRevoked is false and the reason says so.
  assert.equal(tx.status, 'revoked');
  assert.equal(tx.liveRevoked, false);
  assert.equal(tx.transactionHash, null);
  assert.equal(session.revoked, true);
  assert.equal(session.canExecute(closeCall), false);
  await assert.rejects(() => session.execute(closeCall), /revoked/);
  // Revoking again is safe and idempotent.
  const again = await revokeSession(session);
  assert.equal(again.status, 'revoked');
});

test('session design refuses a zero or negative advance cap', () => {
  assert.throws(() => buildSessionDesign({ advanceUsdt: 0n }), /advance must be > 0/);
  assert.throws(() => buildSessionDesign({ advanceUsdt: -1n }), /advance must be > 0/);
});

// Live-relay path, gated: hits https://relay.altana.network and needs no funds
// to fail (the wallet holds 0 CELO on mainnet). Run with:
//   ALTANA_LIVE_PROBE=1 node --test tests/authority.test.cjs
test('live grant attempt fails honestly with insufficient_funds (relay evidence)', { skip: process.env.ALTANA_LIVE_PROBE !== '1' }, async () => {
  const wallet = await createWallet();
  const session = await grantSession(wallet, AGENT_ADDRESS, { advanceUsdt: ADVANCE_USDT }, { attemptLive: true });
  assert.equal(session.status, 'designed-only');
  assert.equal(session.liveGranted, false);
  assert.match(session.liveGrantError, /insufficient_funds/);
  assert.match(session.liveGrantError, /Not enough CELO for the registration/);
});
