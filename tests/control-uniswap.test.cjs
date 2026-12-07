// Uniswap v3 control leg — Phase 4, Task 4.4 (TDD: written before
// src/payout/uniswap-control.cjs).
//
// CONTROL ONLY, NEVER SETTLEMENT. This leg quotes CELO->USDC on the Anvil
// fork of Celo mainnet to prove the Uniswap quoter + RPC path works. It
// executes NO swap, spends nothing, and broadcasts nothing. Settlement is
// Textile FX USDT->cNGN (see src/payout/CONTROL.md and the plan's decision
// record). The Uniswap USDT legs are dead: no USDT/cNGN pool exists and
// USDT/USDC pools have zero liquidity (see src/contracts/POOL_PROBE.md).
//
// Fork test: run from the repo root against the Anvil fork of Celo mainnet
// (chain 42220) on http://127.0.0.1:8545.
//   node --test tests/control-uniswap.test.cjs
//
// Expected values (plan / POOL_PROBE.md, Task 1 evidence): 1 WCELO ->
// ~0.048 USDC live (48,212 raw USDC); 0.1 CELO -> 4,829 raw USDC on the
// fork. The tests assert positivity and a loose sanity band, not the exact
// figure — fork state moves, so the exact quoter output is recorded in
// CONTROL.md and the task report, never forced to match.
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  quoteExactInputSingle,
  WCELO,
  USDC,
  QUOTER_V2,
  SWAP_ROUTER_02,
  FORK_RPC,
} = require('../src/payout/uniswap-control.cjs');

test('CELO->USDC quotes on the fork (control leg)', { timeout: 60_000 }, async () => {
  const out = await quoteExactInputSingle({ tokenIn: WCELO, tokenOut: USDC, amountIn: 1n * 10n ** 18n });
  assert(out > 0n, 'quoter returned zero for 1 WCELO -> USDC');
});

test('0.1 CELO quotes to a positive, sane USDC amount on the fork', { timeout: 60_000 }, async () => {
  const out = await quoteExactInputSingle({ tokenIn: WCELO, tokenOut: USDC, amountIn: 1n * 10n ** 17n });
  // Plan expectation: 4,829 raw USDC. Loose band only: fork liquidity moves,
  // so assert order-of-magnitude sanity, not the exact figure.
  assert(out > 1_000n && out < 10_000n, `0.1 CELO quote out of sane band: ${out} raw USDC`);
});

test('control-leg addresses are the verified Celo mainnet addresses', () => {
  assert.equal(WCELO, '0x471EcE3750Da237f93B8E339c536989b8978a438');
  // Celo USDC — the commonly quoted ...6A8cEE16 has empty code, never use it.
  assert.equal(USDC, '0xcebA9300f2b948710d2653dD7B07f33A8B32118C');
  assert.equal(QUOTER_V2, '0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8');
  assert.equal(SWAP_ROUTER_02, '0x5615CDAb10dc425a742d643d949a7F474C01abc4');
  assert.equal(FORK_RPC, 'http://127.0.0.1:8545');
});
