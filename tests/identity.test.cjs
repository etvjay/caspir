// Identity tests — Phase 2, Task 2.1 (TDD: written before src/identity/register.cjs).
// ERC-8004 registration, fork-first. Anvil fork of Celo mainnet on 127.0.0.1:8545.
// Run: node --test tests/identity.test.cjs   (from ~/workspace/scoped-celo)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { registerAgent, readIdentityRegistry, publishedAgentJsonUrl, AGENT_ADDRESS } = require('../src/identity/register.cjs');

const FORK_RPC = 'http://127.0.0.1:8545';
const SEPOLIA_RPC = 'https://celo-sepolia.drpc.org';
const SEPOLIA_CHAIN_ID = 11142220;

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

// Celo Sepolia leg — Phase 2, Task 2.1. Same flow as the fork, on chain
// 11142220, registry 0x8004A818BFB912233c491871b3d84c89A494BD9e (name()
// "AgentIdentity", verified on-chain before any tx; the brief's other
// candidate 0x043DaCac… is the SelfAgentRegistry, name() "Self Agent ID").
// Spends test CELO only (agent holds exactly 1 Sepolia CELO); no mainnet.
test('agent.json matches the on-chain ERC-8004 entry on Celo Sepolia', async () => {
  const { agentId } = await registerAgent(SEPOLIA_RPC);
  const onchain = await readIdentityRegistry(SEPOLIA_RPC, agentId);
  assert.equal(onchain.agentURI, publishedAgentJsonUrl());
  assert.equal(onchain.owner.toLowerCase(), AGENT_ADDRESS.toLowerCase());
  assert.equal(onchain.agentWallet.toLowerCase(), AGENT_ADDRESS.toLowerCase());
});

test('Sepolia registration is on chain 11142220 at the verified registry', async () => {
  const { agentId } = await registerAgent(SEPOLIA_RPC);
  const doc = require('../src/identity/agent.json');
  const entry = doc.registrations.find(
    (r) => r.chainId === SEPOLIA_CHAIN_ID && r.agentId === agentId,
  );
  assert.ok(entry, `agent.json has no Sepolia registration for agentId ${agentId}`);
  assert.equal(entry.registry, '0x8004A818BFB912233c491871b3d84c89A494BD9e');
});
