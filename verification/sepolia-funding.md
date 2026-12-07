# Celo Sepolia funding — transfer record

## Faucet claims (Jason, 2026-12-07)

- First claim landed on the **lender** wallet, not the owner: 1 Sepolia CELO
  in `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` (verified 04:33 WAT, two
  independent RPCs).
- Second claim landed on the **owner** wallet: 2 Sepolia CELO in
  `0x32DBeA56742A41fBAE70252DCd46847720086c69` (verified 04:50 WAT).
- Mainnet balances: 0 everywhere (verified 04:50 WAT). No mainnet funds.

## Owner → agent transfer (Tian, 2026-12-07 ~04:52 WAT)

Jason's yes (04:52 WAT) to fund the agent wallet from the owner so the
Phase 2 Sepolia registration can run.

- From: owner `0x32DBeA56742A41fBAE70252DCd46847720086c69`
- To: agent `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`
- Amount: 1 CELO
- Network: Celo Sepolia (chain 11142220)
- Tx: `0x503c36cb5b09e69f2e52372e65824f22131d648f731b0d1ae772e5f6d9902268`
- Status: 1 (success), gasUsed 21000, type 2
- Sent with `cast send` via `https://celo-sepolia.drpc.org` (Forno Sepolia
  was flaky). Private key read from `wallets/owner.key` at run time only;
  never printed, logged, or committed.

## Balances after (verified ~04:53 WAT, drpc Sepolia)

- Owner: `0xddcfbbb7a600df8` ≈ 0.999957 CELO (1 CELO minus ~0.000043 gas)
- Agent: `0xde0b6b3a7640000` = 1 CELO exactly
- Lender: `0x3782dace9d900000` = 1 CELO (unchanged)

## What this unblocks

Phase 2 Sepolia leg (ERC-8004 registration on Sepolia) was BLOCKED on the
agent holding 0 CELO. The agent now holds 1 Sepolia CELO. It does NOT
unlock the Celo Sepolia faucet agent-key flow — that needs a mainnet
ERC-8004 registration (Ruling 12).
