# Sepolia environment verification — read-only

Run 2026-12-07 ~07:06 WAT (block 43339325 at run time). Script: `scripts/verify-environment-sepolia.sh` (adapted from `scripts/verify-environment.sh`, mainnet, against Celo Sepolia chain 11142220, RPC `https://celo-sepolia.drpc.org`). Read-only: no tx sent, no signing, no funds moved.

## Result: ALL CHECKS PASSED (40/40)

Two script bugs found and fixed in the first run (exit 1), both in the script, not the environment:
- `cast block-number` returns decimal, not hex — the first expect looked for `0x`.
- `cast call` wraps a string return in double quotes — the first tokenURI comparison was 975 vs 973 chars for that reason only. After stripping the quotes, tokenURI(1252) is byte-identical to the disk agent.json data URI (973 chars), as at registration time.

## Full output (second run)

```
== toolchain ==
PASS: node 24
PASS: npm
PASS: python3
PASS: git
PASS: foundry cast
PASS: circom 2.2.3
PASS: workspace venv python
== workspace deps ==
PASS: snarkjs 0.7.6 installed
PASS: altana sdk installed
PASS: self sdk installed
PASS: viem installed
== sepolia rpc ==
PASS: chainId 11142220
PASS: block number readable (43339325)
== onchain code (read-only, Celo Sepolia) ==
PASS: code at ERC-8004 Identity Registry (0x8004A818BFB912233c491871b3d84c89A494BD9e) (262 hex chars)
PASS: code at SelfAgentRegistry (0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379) (272 hex chars)
PASS: code at Sepolia USDT (0xd077A400968890Eacc75cdc901F0356c943e4fDb) (4456 hex chars)
PASS: code at TNGN stand-in (0x3D9B49d4730eB8882c793d7750187B74eE26fb88) (3594 hex chars)
PASS: code at Groth16 verifier (0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486) (4192 hex chars)
PASS: code at InvoiceCloseCelo settlement (0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C) (7320 hex chars)
== token metadata ==
PASS: Sepolia USDT name Tether USD
PASS: Sepolia USDT decimals 6
PASS: TNGN name Sepolia Test Naira
PASS: TNGN symbol TNGN
PASS: TNGN decimals 6
== ERC-8004 registry readbacks (agentId 1252) ==
PASS: registry name AgentIdentity
PASS: ownerOf(1252) = agent wallet
PASS: getAgentWallet(1252) = agent wallet
PASS: tokenURI(1252) == disk agent.json data URI (973 chars)
== settlement config readbacks ==
PASS: delegateRegistry = Sepolia ERC-8004 registry
PASS: delegateAgentId = 1252
PASS: currentDelegate() = agent wallet
== wallet balances (informational; pass = RPC read succeeds) ==
PASS: owner Sepolia CELO balance 893700199998380023
PASS: lender Sepolia CELO balance 3841865010005927356
PASS: agent Sepolia CELO balance 888083061706000000
PASS: recipient-dev Sepolia CELO balance 0
PASS: recipient-dev TNGN = 1463462509 [1.463e9] raw
PASS: lender TNGN = 98536537491 [9.853e10] raw
PASS: settlement TNGN = 0 raw
PASS: lender Sepolia USDT = 0 raw
PASS: owner Sepolia USDT = 0 raw
== result ==
ALL CHECKS PASSED
```

## Notes
- Lender Sepolia CELO 3.841865010005927356 (was 3.8585 at the 07:05 sweep; delta 0.0166 is the S2 sabotage re-run close). Owner 0.893700199998380023, agent 0.888083061706000000 — unchanged.
- Lender and owner hold 0 Sepolia USDT: the funding-model gate (4.2c) is UNTESTABLE on Sepolia unless USDT is obtained — no Sepolia USDT faucet exists; recorded here as evidence.
- Recipient TNGN 1,463,462,509 (S5 payout intact), lender TNGN 98,536,537,491, settlement 0 — all as at the S5 run.
