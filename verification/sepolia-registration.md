# Celo Sepolia ERC-8004 registration — Phase 2, Task 2.1 (Sepolia leg)

Registered 2026-12-07 ~05:05 WAT. Agent wallet
`0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (agent key,
`wallets/agent.key`). Network: Celo Sepolia, chainId 11142220, RPC
`https://celo-sepolia.drpc.org`.

## Registry resolution (Step 0 — before any tx)

Two candidate addresses were in the records. Both checked with
`eth_getCode` + `name()` (`0x06fdde03`) via drpc:

| Candidate | Source | `eth_getCode` | `name()` | Verdict |
| --- | --- | --- | --- | --- |
| `0x8004A818BFB912233c491871b3d84c89A494BD9e` | plan | code present (`0x6080604052…`, proxy) | `"AgentIdentity"` (symbol `"AGENT"`) | **ERC-8004 Identity Registry — USED** |
| `0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379` | parent brief | code present (`0x6080604052…`, proxy) | `"Self Agent ID"` | SelfAgentRegistry, NOT ERC-8004 — not used |

Commands:

```bash
curl -s https://celo-sepolia.drpc.org -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":3,"method":"eth_getCode","params":["0x8004A818BFB912233c491871b3d84c89A494BD9e","latest"]}'
# {"id":3,"jsonrpc":"2.0","result":"0x60806040527f360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc545f9081906001600160a01b0316368280378136915af43d5f803e156048573d5ff35b3d5ffdfea2646970667358221220d25633e50c873a78e74176feb55eabe7e699db80eeb0380952dba33544b2c7f664736f6c63430008180033"}

curl -s https://celo-sepolia.drpc.org -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"eth_call","params":[{"to":"0x8004A818BFB912233c491871b3d84c89A494BD9e","data":"0x06fdde03"},"latest"]}'
# {"id":1,"jsonrpc":"2.0","result":"0x0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000d4167656e744964656e7469747900000000000000000000000000000000000000"}
# decodes to "AgentIdentity" (0x4167656e744964656e74697479)
```

The brief candidate's `name()` returned `"Self Agent ID"`
(`0x53656c66204167656e74204944`), confirming the prior record that it is
the SelfAgentRegistry on Celo Sepolia.

## Gas pre-flight (before any tx)

- Chain: `eth_chainId` → `0xaa044c` (11142220). Agent balance before:
  `0xde0b6b3a7640000` = exactly 1 Sepolia CELO.
- Block base fee: `0xba43b7400` = **50 gwei**, pinned across 100 blocks
  (`eth_feeHistory`, drpc and Forno agree; Forno latest-block
  `baseFeePerGas` also 50,000,000,000). `eth_gasPrice`: drpc
  `0xba44ab640` = 50.001 gwei; Forno `0xc393e6d00` = 52.5 gwei.
  (An early working note misread `0xba43b7400` as 795 gwei — wrong;
  `0xba43b7400` is 50 gwei. The receipts below are the authority.)
- `eth_estimateGas` register (729-char base URI): `0xa4a5b` = 674,651
  gas; viem `estimateGas` 674,395; `eth_call` binary search 671,422.
  Fork register receipt for comparison: 644,458 gas.
- `setAgentURI` gas: fork receipt 223,030 gas (same code family; Sepolia
  actual 314,861 — see below).
- L1 data fee: GasPriceOracle (`0x4200…000F`) `getL1Fee(bytes)` = 0 for
  both calldata blobs (`l1BaseFee` 1,016,202 wei); both receipts confirm
  `l1Fee: 0`.
- Estimated total at 50 gwei: (674,651 + ~223,030) × 50 gwei ≈ 0.045
  CELO — well within the 1 CELO balance, so the brief's STOP condition
  (estimate exceeds balance) did NOT trigger.

Two estimation artefacts, recorded so nobody re-litigates them:

1. viem `estimateGas` for `setAgentURI` with a dummy agentId (1, not
   owned) fails with `insufficient funds for gas * price + value: have
   1000000000000000000 want 1500000000000000000`. The 1.5 CELO is the
   30,000,000 block-gas-limit cap × 50 gwei: the node cannot estimate a
   tx that reverts ("Not authorized") at any gas level, so the surfaced
   error is the balance check at the search cap. It is not the real
   cost. Only estimate `setAgentURI` once the agentId is owned.
2. viem's default fee estimator returns `maxFeePerGas` 60 gwei on Celo
   Sepolia — above the 50 gwei base fee, so a default-fee tx would land
   but overpay ~20%. `register.cjs` sets fees explicitly from the
   latest block's `baseFeePerGas` (+ 0.01 gwei headroom, 1,000,000 wei
   priority fee).

## Registration (landed)

- **Registry:** `0x8004A818BFB912233c491871b3d84c89A494BD9e`
- **agentId: `1252`** (0x4e4)
- **Register tx: `0xef06faff0c3b9d4669ac58d6889685159ad6ab08263ac9314859a49aebeb0db4`**
  — status 1, block `43332109`, gas used 661,558, effective gas price
  50,001,000,000 wei, `l1Fee: 0`. Cost 33,078,561,558,000,000 wei
  (0.03308 CELO).
- **setAgentURI tx: `0xa7cfc30f6eb16f02c5a8d6f84035e22b58772bb703568b4cbc50a117b642885b`**
  — status 1, block `43332111`, gas used 314,861, effective gas price
  50,001,000,000 wei, `l1Fee: 0`. Cost 15,743,364,861,000,000 wei
  (0.01574 CELO).
- **Total spent: 48,821,926,419,000,000 wei = 0.04882 CELO.**
- **Agent balance after: 951,178,073,581,000,000 wei = 0.95118 CELO**
  (reconciles exactly: 1 − 0.04882 = 0.95118).

`agent.json` keeps the fork entry and appends the Sepolia entry:

```json
"registrations": [
  { "chainId": 42220, "registry": "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432", "agentId": 10310 },
  { "chainId": 11142220, "registry": "0x8004A818BFB912233c491871b3d84c89A494BD9e", "agentId": 1252 }
]
```

## Independent readback (cast, drpc Sepolia)

```bash
export PATH="$HOME/.foundry/bin:$PATH"
cast call 0x8004A818BFB912233c491871b3d84c89A494BD9e "tokenURI(uint256)(string)" 1252 --rpc-url https://celo-sepolia.drpc.org
# "data:application/json;base64,eyJkZXNjcmlwdGlvbiI6… (full URI below)"
cast call 0x8004A818BFB912233c491871b3d84c89A494BD9e "ownerOf(uint256)(address)" 1252 --rpc-url https://celo-sepolia.drpc.org
# 0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17
cast call 0x8004A818BFB912233c491871b3d84c89A494BD9e "getAgentWallet(uint256)(address)" 1252 --rpc-url https://celo-sepolia.drpc.org
# 0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17
cast balance 0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17 --rpc-url https://celo-sepolia.drpc.org
# 951178073581000000
```

- `tokenURI(1252)` equals the `data:` URI of `src/identity/agent.json`
  as it sits on disk (verified programmatically:
  `disk agent.json URI == state agentURI: true`).
- `ownerOf(1252)` and `getAgentWallet(1252)` both return the agent
  address `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`.

**agentURI:** `data:application/json;base64,eyJkZXNjcmlwdGlvbiI6IkFnZW50IGZvciB0aGUgU2NvcGVkLW9uLUNlbG8gTG9vcHMgZW50cnk6IGludm9pY2UgZmluYW5jaW5nIG9uIENlbG8gbWFpbm5ldCDigJQgR3JvdGgxNiA4MCUgYWR2YW5jZSBwcm9vZiwgbGVuZGVyLXNpZ25lZCBxdW90ZSwgQWx0YW5hLXNjb3BlZCBjbG9zZSwgVGV4dGlsZSBGWCBVU0RULT5jTkdOIHNldHRsZW1lbnQuIElkZW50aXR5IG9ubHk6IG5vIGxpdmUgSFRUUCBzZXJ2aWNlIGV4aXN0cyB5ZXQsIHNvIHRoZSBvbmx5IGVuZHBvaW50IGlzIHRoZSBhZ2VudCB3YWxsZXQuIiwibmFtZSI6IlNjb3BlZCDigJQgQ2VsbyBpbnZvaWNlLWZpbmFuY2luZyBhZ2VudCIsInJlZ2lzdHJhdGlvbnMiOlt7ImNoYWluSWQiOjQyMjIwLCJyZWdpc3RyeSI6IjB4ODAwNEExNjlGQjRhMzMyNTEzNkVCMjlmQTBjZUI2RDJlNTM5YTQzMiIsImFnZW50SWQiOjEwMzEwfSx7ImNoYWluSWQiOjExMTQyMjIwLCJyZWdpc3RyeSI6IjB4ODAwNEE4MThCRkI5MTIyMzNjNDkxODcxYjNkODRjODlBNDk0QkQ5ZSIsImFnZW50SWQiOjEyNTJ9XSwic2VydmljZXMiOlt7ImFkZHJlc3MiOiIweGZhZTIyMTdlRDlFRTQyZDEyQmEyN0I3NWQ3OTY5MDhkRDhGYUFBMTciLCJjaGFpbklkIjo0MjIyMCwidHlwZSI6IndhbGxldCJ9XSwidHlwZSI6Imh0dHBzOi8vZWlwcy5ldGhlcmV1bS5vcmcvRUlQUy9laXAtODAwNCNyZWdpc3RyYXRpb24tdjEifQ==`

## Tests

- RED (commit `2ba121c`): both new Sepolia tests failed with
  `registerAgent refuses non-local rpcUrl https://celo-sepolia.drpc.org:
  fork-first only…` — the Sepolia path did not exist yet. Fork tests
  passed 2/2 in the same run.
- GREEN (commit `926686c`): Sepolia tests pass 2/2 —
  `agent.json matches the on-chain ERC-8004 entry on Celo Sepolia`
  (1,630 ms) and `Sepolia registration is on chain 11142220 at the
  verified registry` (261 ms). Run: `node --test tests/identity.test.cjs`.
- Fork tests in the same run FAIL — not a code failure: Anvil (PID
  1817) is dead (`ECONNREFUSED 127.0.0.1:8545`). See "Fork state"
  below. Full `npm test` therefore does not pass end to end until a
  fork is live again.

## Fork state (stale per Ruling 15 — Anvil dead, NOT restarted)

- Anvil PID 1817 was verified live at ~05:00 WAT
  (`eth_chainId` → `0xa4ec`, chainId 42220). By ~05:05 WAT, during the
  GREEN test run, it refused connections; `ps` confirms no Anvil
  process. It was NOT restarted by this task, deliberately: restarting
  on a fresh fork would re-register the fork leg (new agentId, new
  `agent.json`), which would stale the just-verified Sepolia on-chain
  URI, and re-pointing Sepolia would then cost a further ~0.016 CELO
  from a 0.951 CELO balance — affordable, but it would churn the
  verified state for no benefit. The coordinator owns the fork lifecycle.
- Consequence: the fork entry (agentId 10310, register tx
  `0x8c09b151…`, block 84700584) is stale in two senses: the Anvil it
  lived on is gone, AND appending the Sepolia entry changed
  `agent.json`, so the fork's on-chain URI (had the fork lived) would
  no longer match the published file. Per Ruling 15, the fork test will
  re-register on a fresh fork; `registerAgent()` now re-points instead
  of re-minting when a recorded registration still belongs to the agent,
  so a live fork would be re-pointed with one `setAgentURI`, not
  re-registered — but on a fresh fork the old agentId does not exist, so
  the test re-registers and mints a new fork agentId, and `agent.json`
  must be regenerated (never hand-edited). That re-registration will
  stale the Sepolia URI again; re-pointing Sepolia then costs one
  `setAgentURI` (~315k gas ≈ 0.016 CELO at 50 gwei, affordable from
  0.951 CELO) and must be run before the Sepolia entry is claimed
  current again.

## Still BLOCKED / UNVERIFIED

- **Faucet agent-key flow — still BLOCKED, not attempted.** It needs a
  MAINNET ERC-8004 registration (Ruling 12), which does not exist. No
  challenge was signed for any agentId other than our own, and the old
  agentId-2 challenge was never signed.
- **Self passport scan — Jason-only, DO-NOT-SCAN-YET (Ruling 14).** Not
  attempted. The open session binds a fresh key, not the agent key.
- **Fork leg — stale (see above).** No fork tx was sent by this task.
- **Mainnet registration — not attempted.** No mainnet broadcast,
  deployment, or spending. Sepolia test CELO only.
- **Why Sepolia `setAgentURI` cost 314,861 gas vs the fork's 223,030 —
  UNVERIFIED.** Same URI shape (~973 chars). Likely the Sepolia
  registry deployment stores more per registration (its register
  receipt carries 4 logs incl. an agent-wallet event; the fork's
  mainnet deployment differs), but the cause was not chased — the
  actuals are recorded above and the total still cost 0.049 CELO.
- **No submission, no messages to organisers/recipients.**

## Reproduce

```bash
node --test tests/identity.test.cjs   # Sepolia 2/2 pass; fork 2 fail while Anvil is dead
```
