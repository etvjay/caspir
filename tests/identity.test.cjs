// Identity tests — Phase 2, Task 2.1 (TDD: written before src/identity/register.cjs).
// ERC-8004 registration, fork-first. Anvil fork of Celo mainnet on 127.0.0.1:8545.
// Run: node --test tests/identity.test.cjs   (from ~/workspace/scoped-celo)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ContractFunctionExecutionError, ContractFunctionRevertedError } = require('viem');
const { registerAgent, readIdentityRegistry, publishedAgentJsonUrl, AGENT_ADDRESS, checkRecordedRegistration } = require('../src/identity/register.cjs');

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

// I-2 fix (review of Task 2.1 Sepolia leg): the idempotency read in
// registerAgent() used to catch ALL read errors and fall through to a
// fresh register(). On Sepolia a transient drpc failure would therefore
// mint a second agentId (~0.033 CELO) and orphan the recorded one.
// checkRecordedRegistration() is the decision logic, tested here at the
// module boundary with stubbed read functions — no live tx is sent.
// Only a read that PROVES the token absent (on-chain revert) or foreign
// falls through; any other read error must throw and send nothing.

// The exact error shape viem produces for a nonexistent tokenId,
// observed live on Sepolia drpc for tokenId 999999999 (2026-12-07):
// ContractFunctionExecutionError whose cause is
// ContractFunctionRevertedError (revert signature 0x7e273289,
// ERC721NonexistentToken).
function nonexistentTokenError() {
  const reverted = new ContractFunctionRevertedError({
    abi: [],
    data: `0x7e273289${'00'.repeat(32)}`,
    functionName: 'ownerOf',
  });
  return new ContractFunctionExecutionError(reverted, { abi: [], functionName: 'ownerOf' });
}

test('idempotency: a transient read error throws, it must not fall through to re-register', async () => {
  const transient = new Error('drpc timeout');
  await assert.rejects(
    checkRecordedRegistration(async () => { throw transient; }, 1252),
    (err) => err === transient,
  );
  const httpErr = new Error('request failed');
  httpErr.name = 'HttpRequestError';
  await assert.rejects(
    checkRecordedRegistration(async () => { throw httpErr; }, 1252),
    (err) => err === httpErr,
  );
});

test('idempotency: an on-chain revert proves the token absent and falls through', async () => {
  const result = await checkRecordedRegistration(
    async () => { throw nonexistentTokenError(); },
    1252,
  );
  assert.deepEqual(result, { outcome: 'absent' });
});

test('idempotency: a token owned by someone else is absent, not current', async () => {
  const result = await checkRecordedRegistration(async () => ({
    agentId: 1252,
    agentURI: 'data:application/json;base64,xxxx',
    owner: '0x0000000000000000000000000000000000000001',
    agentWallet: AGENT_ADDRESS,
  }), 1252);
  assert.deepEqual(result, { outcome: 'absent' });
});

test('idempotency: a token owned by the agent is current', async () => {
  const onchain = {
    agentId: 1252,
    agentURI: 'data:application/json;base64,xxxx',
    owner: AGENT_ADDRESS,
    agentWallet: AGENT_ADDRESS,
  };
  const result = await checkRecordedRegistration(async () => onchain, 1252);
  assert.deepEqual(result, { outcome: 'current', onchain });
});
