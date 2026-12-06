// Identity tests — Phase 2, Task 2.1 (TDD: written before src/identity/register.cjs).
// ERC-8004 registration, fork-first. Anvil fork of Celo mainnet on 127.0.0.1:8545.
// Run: node --test tests/identity.test.cjs   (from ~/workspace/scoped-celo)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { registerAgent, readIdentityRegistry, publishedAgentJsonUrl, AGENT_ADDRESS } = require('../src/identity/register.cjs');

const FORK_RPC = 'http://127.0.0.1:8545';

test('agent.json matches the on-chain ERC-8004 entry', async () => {
  const { agentId } = await registerAgent(FORK_RPC);
  const onchain = await readIdentityRegistry(FORK_RPC, agentId);
  assert.equal(onchain.agentURI, publishedAgentJsonUrl());
});

test('registered agent wallet and owner are the agent key', async () => {
  const { agentId } = await registerAgent(FORK_RPC);
  const onchain = await readIdentityRegistry(FORK_RPC, agentId);
  assert.equal(onchain.agentWallet.toLowerCase(), AGENT_ADDRESS.toLowerCase());
  assert.equal(onchain.owner.toLowerCase(), AGENT_ADDRESS.toLowerCase());
});
