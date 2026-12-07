// Uniswap v3 control leg — Phase 4, Task 4.4.
//
// CONTROL ONLY, NEVER SETTLEMENT. quoteExactInputSingle() is a READ-ONLY
// quoter call on the Anvil fork of Celo mainnet: it proves the Uniswap
// quoter + RPC path works. It executes NO swap, spends nothing, signs
// nothing, and broadcasts nothing. There is deliberately no swap function
// in this module. Settlement is Textile FX USDT->cNGN (see CONTROL.md and
// the plan's decision record); the Uniswap USDT legs are dead — no
// USDT/cNGN pool exists and USDT/USDC pools have zero liquidity
// (see src/contracts/POOL_PROBE.md).
//
// Verified addresses (Task 1 verification):
// - WCELO 0x471EcE3750Da237f93B8E339c536989b8978a438 (2,585 bytes of code on
//   the fork, verified 2026-12-07 ~02:05 WAT)
// - Celo USDC 0xcebA9300f2b948710d2653dD7B07f33A8B32118C (1,798 bytes of code
//   on the fork). The commonly quoted ...6A8cEE16 has empty code — never use.
// - QuoterV2 0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8 (8,273 bytes)
// - SwapRouter02 0x5615CDAb10dc425a742d643d949a7F474C01abc4 (24,497 bytes;
//   exported for reference only — nothing in this module calls it)
// - WCELO/USDC fee-3000 pool 0xeCbc2F008c20729b9239317408367377c5473812,
//   liquidity 105,736,862,914,927 (POOL_PROBE.md)
'use strict';

const { createPublicClient, http } = require('viem');
const { celo } = require('viem/chains');

const FORK_RPC = 'http://127.0.0.1:8545';

const WCELO = '0x471EcE3750Da237f93B8E339c536989b8978a438';
const USDC = '0xcebA9300f2b948710d2653dD7B07f33A8B32118C';
const QUOTER_V2 = '0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8';
// Reference only: the router is never called by this control leg.
const SWAP_ROUTER_02 = '0x5615CDAb10dc425a742d643d949a7F474C01abc4';
const POOL_FEE = 3000; // WCELO/USDC fee-3000 pool (POOL_PROBE.md)

const QUOTER_V2_ABI = [
  {
    name: 'quoteExactInputSingle',
    type: 'function',
    stateMutability: 'nonpayable',
    // QuoterV2 takes ONE tuple param, not five separate args (the five-arg
    // form is the v1 Quoter; calling it against this address reverts with
    // empty data — verified on the fork 2026-12-07, gas used 24,170, no
    // subcall. Task 1 used the tuple form; see verification/rpc-reads.md §6).
    inputs: [
      {
        name: 'params',
        type: 'tuple',
        components: [
          { name: 'tokenIn', type: 'address' },
          { name: 'tokenOut', type: 'address' },
          { name: 'amountIn', type: 'uint256' },
          { name: 'fee', type: 'uint24' },
          { name: 'sqrtPriceLimitX96', type: 'uint160' },
        ],
      },
    ],
    outputs: [
      { name: 'amountOut', type: 'uint256' },
      { name: 'sqrtPriceX96After', type: 'uint160' },
      { name: 'initializedTicksCrossed', type: 'uint32' },
      { name: 'gasEstimate', type: 'uint256' },
    ],
  },
];

// Read-only exact-input quote via QuoterV2. No swap, no spend, no broadcast.
// `fee` defaults to the WCELO/USDC fee-3000 pool; `sqrtPriceLimitX96`
// defaults to 0 (no price limit). Returns amountOut as a bigint (raw
// tokenOut units). The full quoter tuple (sqrtPriceX96After,
// initializedTicksCrossed, gasEstimate) is available from the quoter call
// itself; this helper returns only the quoted output, matching the plan's
// test contract (`assert(out > 0n)`).
async function quoteExactInputSingle(
  { tokenIn, tokenOut, amountIn, fee = POOL_FEE, sqrtPriceLimitX96 = 0n, rpcUrl = FORK_RPC } = {}
) {
  if (!tokenIn || !tokenOut || typeof amountIn !== 'bigint' || amountIn <= 0n) {
    throw new Error(
      `quoteExactInputSingle: tokenIn, tokenOut and a positive bigint amountIn are required, got tokenIn=${tokenIn} tokenOut=${tokenOut} amountIn=${String(amountIn)}`
    );
  }
  const publicClient = createPublicClient({ chain: celo, transport: http(rpcUrl) });
  const [amountOut] = await publicClient.readContract({
    address: QUOTER_V2,
    abi: QUOTER_V2_ABI,
    functionName: 'quoteExactInputSingle',
    args: [[tokenIn, tokenOut, amountIn, fee, sqrtPriceLimitX96]],
  });
  return amountOut;
}

module.exports = {
  quoteExactInputSingle,
  WCELO,
  USDC,
  QUOTER_V2,
  SWAP_ROUTER_02,
  POOL_FEE,
  FORK_RPC,
};
