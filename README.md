# Scoped on Celo — invoice financing with a Groth16 80% proof, lender-signed quote, and agent replacement

A port of [etvjay/scoped](https://github.com/etvjay/scoped) (invoice financing on
Sepolia) to **Celo mainnet (chain 42220)** for a Loops House "Agents Open for
Business" entry. No UI: CLI/scripts + contracts/verifier + tests only.

**Status: labelled partial port, fork-only. Nothing here is a mainnet claim,
nothing has been filed, and no end-to-end loop is claimed.** The build proves
its pieces on a local Anvil fork of Celo mainnet and records exactly what is
still missing for a filing in `SUBMISSION.md`. The per-leg evidence ledger is
`evidence/LEDGER.md`; every claim in `SUBMISSION.md` traces to a ledger entry
with a tx hash or a test run (`tests/submission.test.cjs` enforces this).

## Per-leg status

| Leg | Status | Evidence |
|---|---|---|
| Groth16 verifier (80% proof) | LANDED (fork) | Create tx `0x5e4f3f204692f2435895bffe4f11cbe292c5e6ceab9c112ea259f99000b98120` (block 84700586) — `0x7Cf4be31f546c04787886358b9486ca3d62B9acf`; `tests/proof.test.cjs` (3/3); `src/proof/DEPLOYMENT.md` |
| ERC-8004 identity | LANDED (fork) | agentId `10310`, register tx `0x8c09b151352052a275d952fffa65cc267e0e2a1ec78aa924ff2b89b9b16182c4` (block 84700584); `tests/identity.test.cjs`; `src/identity/REGISTRATION.md` |
| Self Agent ID | STARTED (scan Jason-only) | Session `2f240d101fa4faf5465fa9495ab55172`, stage `handoff_opened`, expires 2026-12-07T23:24:08Z; passport scan DO-NOT-SCAN-YET (Ruling 14); `src/identity/REGISTRATION.md` |
| Altana session | DESIGNED-ONLY (live grant BLOCKED) | Relay refused: `insufficient_funds`, needs ~22.76 CELO, has 0 — no tx sent; design tested `tests/authority.test.cjs` (8/8); `src/authority/SESSION.md` |
| Textile payout (USDT→cNGN) | PARTIAL | Live RFQ preview 100 USDT → 146,355.108009 cNGN (read-only, no tx); fork close-side settlement tx `0x66c229505b3efe6cc0f8231b9b9f2813ecaf31dede52ce12e9c83e4566f6d364` (block 84700592); firm quote BLOCKED; `tests/payout.test.cjs` (11/11); `src/payout/PAYOUT.md` |
| Attribution tag (ERC-8021) | PROVISIONAL | Tag `celo_6da5a2dee2e2`; fork probe tx `0x0f19c49c015d17add223eea9395f96373a832d18d3261deaf07c86f19d33fc1c` (block 84700605) decodes to the tag; NOT credited until the Loops-assigned code is in the suffix; `tests/attribution.test.cjs` (7/7); `src/attribution/TAG.md` |
| Replacement control | LANDED (fork) | Denials reverted for binding reasons; replacement close tx `0x54c617ebc6c21fcc7a54f09f7d583270d3d94ae2590a944528f8647f9cb197dc` (block 84700678), exactly 160,000,000 cNGN to RECIPIENT-DEV (TEST/DEV ONLY); `tests/replacement.test.cjs` (7/7); `evidence/replacement.md` |
| Uniswap settlement | BLOCKED (by design) | No USDT/cNGN pool; USDT/USDC pools zero liquidity — every quote reverts. Control only: 1 WCELO → 48,212 raw USDC, 0.1 CELO → 4,829 raw USDC; `tests/control-uniswap.test.cjs` (3/3); `src/payout/CONTROL.md` |

Definitions: **LANDED** = executed on the Anvil fork with a tx hash (or a
passing test run behind it). **PARTIAL** = part of the leg is landed, part is
blocked. **PROVISIONAL** = derived and probed on the fork, not credited until
the entry repo exists. **DESIGNED-ONLY** = designed and unit-tested, never
granted or executed live. **BLOCKED** = cannot proceed without something
outside the build (funds, a Jason-only step, or a missing market). **STARTED**
= a session exists but the human step has not happened.

## What the loop is

Proof binds the advance to the quote (Groth16, advance ≤ 80% of face) →
lender signs the quote (EIP-712) → the current agent delegate accepts →
`close()` verifies proof + binding + delegate, pays the exact cNGN advance to
the recipient and returns excess USDT to the lender in the same tx. The
conversion itself is Textile FX (USDT→cNGN) executed by the Altana session
key through the LimitOrderReactor — **not** Uniswap: there is no USDT/cNGN
pool on Celo and the USDT/USDC pools have zero liquidity, so every Uniswap
settlement quote reverts. See the Decision record in
`docs/superpowers/plans/2026-12-06-scoped-celo-unified.md` (lines 13–15).

## What is NOT claimed

- **No end-to-end loop.** No payout has gone to a named, consented,
  independent recipient. The only payouts on record went to RECIPIENT-DEV
  (a team-generated TEST/DEV address, `0xC933D26230F9D2124b315b037c71d7DC7271EFBF`)
  and to Anvil test account 2 (`0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC`).
  A payout to RECIPIENT-DEV does not satisfy the Loops independent-user rule.
- **No live Textile swap.** The firm quote is BLOCKED (unfunded taker) and no
  LimitOrderReactor swap has run anywhere. The fork settlement proves the
  close side given converted balances, not the swap.
- **No live Altana session.** The session is DESIGNED-ONLY; the live grant
  was refused by the relay for insufficient funds. Closes in the recorded
  traces were executed by the lender EOA via the test harness, not a session
  key.
- **No mainnet transaction.** Every tx hash in this repo is an Anvil-fork tx.
  All wallets are unfunded on mainnet.
- **No trusted setup.** The verifier is built from a fixture-only zkey
  (single-operator setup). Never use it for real financing.
- **No Sepolia leg.** Sepolia is BLOCKED (unfunded; the faucet agent-key flow
  needs a mainnet registration).

## Run the tests

```bash
npm test   # node --test "tests/*.test.cjs" — full suite
export PATH="$HOME/.foundry/bin:$PATH"
forge test --fork-url http://127.0.0.1:8545   # contract suite (needs the Anvil fork up)
```

Anvil fork (ephemeral — deployments and registrations do not survive a
restart; see Ruling 15 in the ledger):

```bash
anvil --fork-url https://forno.celo.org --chain-id 42220 --host 127.0.0.1 --port 8545
```

## Key addresses (Celo mainnet, chain 42220)

| What | Address |
|---|---|
| ERC-8004 Identity Registry | `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` |
| Agent wallet (agentId 10310, fork) | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` |
| Groth16 verifier (current fork) | `0x7Cf4be31f546c04787886358b9486ca3d62B9acf` |
| Bound settlement (current fork) | `0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94` |
| USDT | `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` |
| cNGN | `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` |
| Celo USDC (correct — `...6A8cEE16` has empty code) | `0xcebA9300f2b948710d2653dD7B07f33A8B32118C` |
| Textile LimitOrderReactor | `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` |
| Altana KeyStore | `0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c` |
| RECIPIENT-DEV (TEST/DEV ONLY) | `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` |

## Layout

- `src/proof/` — invoice circuit, Groth16 verifier, proof build + deployment record
- `src/identity/` — ERC-8004 registration, Self Agent ID session record
- `src/authority/` — Altana session design (DESIGNED-ONLY)
- `src/contracts/` — `InvoiceCloseCelo.sol`, per-quote binding, deployment record
- `src/payout/` — Textile FX payout, Uniswap control leg
- `src/attribution/` — ERC-8021 tag helper
- `evidence/` — per-leg evidence ledger (`LEDGER.md`) and the replacement trace (`replacement.md`)
- `tests/` — node test suites (one file per leg, plus `submission.test.cjs`)
- `test/` — forge contract tests
- `SUBMISSION.md` — the submission package: claims only what the ledger proves
