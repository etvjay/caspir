# Onchain Verification — Celo Mainnet (42220)

Read-only verification only. No signing, no spending, no wallet creation, no transactions.
Method: `eth_getCode` / `eth_chainId` / `eth_blockNumber` JSON-RPC calls via curl to `https://forno.celo.org`.

- **Chain ID:** `0xa4ec` (42220) — matches expected Celo mainnet. ✅
- **Block number at check:** `0x50c46e5` = 84,690,661
- **Check time:** 2026-12-06 22:10 WAT (21:10 UTC)
- **RPC endpoint:** https://forno.celo.org
- **Failures:** none. All 12 addresses returned bytecode; no RPC errors.

## Results

| Address | Purpose | Code bytes | First 20 hex chars | Status |
|---|---|---|---|---|
| 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432 | ERC-8004 Identity | 130 | 0x60806040527f360894a1 | VERIFIED |
| 0x8004BAa17C55a88189AE136b182e5fdA19dE9b63 | ERC-8004 Reputation | 130 | 0x60806040527f360894a1 | VERIFIED |
| 0xaC3DF9ABf80d0F5c020C06B04Cced27763355944 | SelfAgentRegistry | 135 | 0x6080604052600a600c56 | VERIFIED |
| 0xAfE208a311B21f13EF87E33A90049fC17A7acDEc | Uniswap v3 Factory | 24,535 | 0x60806040523480156100 | VERIFIED |
| 0x5615CDAb10dc425a742d643d949a7F474C01abc4 | SwapRouter02 | 24,497 | 0x60806040526004361061 | VERIFIED |
| 0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8 | QuoterV2 | 8,273 | 0x60806040523480156100 | VERIFIED |
| 0x643770E279d5D0733F21d6DC03A8efbABf3255B4 | UniversalRouter | 17,958 | 0x60a06040818152600490 | VERIFIED |
| 0x000000000022D473030F116dDEE9F6B43aC78BA3 | Permit2 | 9,152 | 0x60406080815260049081 | VERIFIED |
| 0x3d79EdAaBC0EaB6F08ED885C05Fc0B014290D95A | NonfungiblePositionManager | 24,384 | 0x60806040526004361061 | VERIFIED |
| 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e | USDT | 2,227 | 0x60806040523661001357 | VERIFIED |
| 0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f | cNGN | 2,196 | 0x60806040523661001357 | VERIFIED |
| 0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3 | Textile LimitOrderReactor | 6,888 | 0x60806040526004361015 | VERIFIED |

**Notes:**
- ERC-8004 Identity and Reputation both return only 130 bytes starting `0x60806040527f360894a1…` — the `360894a1…` selector prefix is characteristic of a minimal/proxy-style contract. Code is present (VERIFIED as deployed), but the 130-byte size means the logic likely lives behind a proxy/implementation address; the implementation address was NOT verified in this pass and should not be assumed.
- SelfAgentRegistry is 135 bytes with a similar minimal shape — same proxy caveat applies.
- USDT and cNGN return near-identical prefixes and similar sizes (2,227 vs 2,196 bytes), consistent with both being the same token template.
- "First 20 hex chars" is the 20 hex characters after the `0x` prefix (shown above as `0x` + 20 chars).

## Exact curl commands used

Chain ID:

```bash
curl -s -X POST https://forno.celo.org -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}'
# -> {"jsonrpc":"2.0","result":"0xa4ec","id":1}
```

Block number:

```bash
curl -s -X POST https://forno.celo.org -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":2}'
# -> {"jsonrpc":"2.0","result":"0x50c46e5","id":2}
```

Bytecode (one call per address, `<ADDRESS>` substituted):

```bash
curl -s -X POST https://forno.celo.org -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","method":"eth_getCode","params":["<ADDRESS>","latest"],"id":1}'
```

Bytecode length in bytes = (hex string length − 2) / 2; `0x` alone would mean NO CODE (none observed).

## Parallel live check

- **Query:** `Altana smart agentic wallet Celo session key`
- **Command:** `~/workspace/parallel-starter/.venv/bin/python ~/workspace/parallel-starter/search.py "Altana smart agentic wallet Celo session key"` (existing `.venv` used; no venv creation needed)
- **Parallel live: OK, 10 results**
- Titles:
  1. Altana: Agent Wallets with Onchain Limits (docs.celo.org/build/agents/altana)
  2. Altana is live on Celo: a non-custodial wallet for AI agents (altana.network/blog/altana-is-live-on-celo)
  3. Introducing Altana: the agent-first wallet for agentic finance, now live on Celo mainnet (forum.celo.org)
  4. Create a Smart Agentic Wallet · Altana (docs.altana.network/getting-started/create-agentic-wallet)
  5. grantSession · Altana (docs.altana.network/sdk/grant-session)
  6. Private Key: Give an Agent a Wallet and a Policy · Altana (docs.altana.network/use-cases/1-agent-wallet-policy)
  7. GitHub - altananetwork/altana-sdk (github.com/altananetwork/altana-sdk)
  8. Altana | The stack for sovereign agentic finance. (altana.network)
  9. Sessions · Altana (docs.altana.network/concepts/sessions)
  10. SDK Reference · Altana (docs.altana.network/sdk)

No API key was printed or read; the script reads its own key from `~/workspace/parallel-starter/.env`.
