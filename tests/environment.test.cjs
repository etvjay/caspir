// Environment verification test (TDD, Task 1).
// Asserts scripts/verify-environment.sh passes AND that it checks deployed
// code at all 12 onchain addresses the build depends on (not just a spot check).
// Run: node --test tests/environment.test.cjs   (from ~/workspace/scoped-celo)
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const path = require('node:path');

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(__dirname, '..');

// The 12 addresses from resources/INVENTORY.md (Celo mainnet, chain 42220).
const ADDRESSES = [
  ['ERC-8004 Identity', '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432'],
  ['ERC-8004 Reputation', '0x8004BAa17C55a88189AE136b182e5fdA19dE9b63'],
  ['SelfAgentRegistry', '0xaC3DF9ABf80d0F5c020C06B04Cced27763355944'],
  ['Uniswap v3 Factory', '0xAfE208a311B21f13EF87E33A90049fC17A7acDEc'],
  ['Uniswap v3 SwapRouter02', '0x5615CDAb10dc425a742d643d949a7F474C01abc4'],
  ['Uniswap v3 QuoterV2', '0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8'],
  ['Uniswap UniversalRouter', '0x643770E279d5D0733F21d6DC03A8efbABf3255B4'],
  ['Permit2', '0x000000000022D473030F116dDEE9F6B43aC78BA3'],
  ['Uniswap NonfungiblePositionManager', '0x3d79EdAaBC0EaB6F08ED885C05Fc0B014290D95A'],
  ['USDT', '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e'],
  ['cNGN', '0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f'],
  ['Textile LimitOrderReactor', '0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3'],
];

async function runVerify() {
  const {stdout} = await execFileAsync('bash', ['scripts/verify-environment.sh'], {
    cwd: ROOT,
    timeout: 180000,
  });
  return stdout;
}

test('verify-environment.sh exits 0 with ALL CHECKS PASSED', async () => {
  const stdout = await runVerify();
  assert.match(stdout, /ALL CHECKS PASSED/);
});

test('verify-environment.sh checks deployed code at all 12 onchain addresses', async () => {
  const stdout = await runVerify();
  for (const [label, address] of ADDRESSES) {
    assert.ok(stdout.includes(address), `missing onchain code check for ${label} (${address})`);
  }
});
