# Execution-risk review — scoped repo scripts

- Date: 2026-12-06 ~22:20–22:30 WAT
- Reviewer: verification coordinator (Task 1, plan `docs/superpowers/plans/2026-12-06-scoped-celo-unified.md`)
- Scope: every executable script in `resources/scoped/repo` named by the plan's Task 1
  (`build-proof.sh`, `proof.cjs`, `smoke-toolchains.cjs`) plus every other `.sh`/`.cjs`
  in `invoice-financing/` and `scripts/` that could be run by mistake.
- Method: plain file reads only. No script was executed for this review.
- House rules applied: `resources/scoped/repo/AGENTS.md` — local mocks/simulations
  first and labelled; no broadcast, deployment, spend or submission without explicit
  authorisation for that action; never expose secrets.
- Note on "obra": the scoped repo's AGENTS.md pins the Superpowers skills to
  `https://github.com/obra/superpowers` (commit 22f0b46). "obra" is the GitHub
  org, not a separate skill. The local `~/workspace/custom-skills/superpowers_*`
  copies are the installed instance of that same suite. This resolves the
  earlier "no skill named obra" finding — there is no missing skill to install.

## Verdicts

| Script | What it does | Network / keys / chain | Verdict |
|---|---|---|---|
| `invoice-financing/build-proof.sh` | Compiles `invoice.circom` with `circom2`, downloads the Powers-of-Tau file from `https://circom.info/powersOfTau28_hez_final_14.ptau` (hash-pinned with `b2sum`, expected `eeefbcf7…831c1`), runs `snarkjs groth16 setup` + `zkey contribute` (entropy from `openssl rand -hex 32`), exports verification key + Solidity verifier into a new absolute output dir (umask 077) | Network: one pinned HTTPS download. Keys: none, but the generated zkey is a **single-operator fixture setup** — the script itself says "Never use these keys for real financing". No wallet, no broadcast, no mainnet. | **RUN-WITH-CAUTION** — run only into a fresh scratch dir, e.g. `sh invoice-financing/build-proof.sh /tmp/proof-build-20261206` from the repo root. Verify the b2sum line matches before trusting output. Treat the zkey as fixture-only. |
| `invoice-financing/proof.cjs` | Pure local crypto. `fixture()` builds an EdDSA-signed invoice input with a **fixed** secret `Buffer.alloc(32,12)`; `prove()` runs `snarkjs groth16.fullProve` against `invoice_js/invoice.wasm` + `invoice.zkey` in `$INVOICE_PROOF_DIR`. CLI modes `issuer` / `proof` print ABI-encoded values to stdout. | No network, no real keys, no signing of transactions, no chain. The fixed secret is a public test vector, not a secret. | **RUN** — safe locally. Requires `INVOICE_PROOF_DIR` to point at a `build-proof.sh` output dir for `proof` mode. Never present the fixed-secret fixture as a real invoice. |
| `invoice-financing/check.cjs` | Read-only Sepolia readiness check via viem: chainId == 11155111, block number, `eth_getCode` on the ENS registry / Bloxchain account / Uniswap router, optional ENS label lookup. Needs `SEPOLIA_RPC_URL`. | Network: Sepolia RPC reads only. No keys, no signing, no broadcast. | **RUN** — read-only. Sepolia-only; useful as the pattern to port for a Celo readiness check, not as a Celo check itself. |
| `scripts/smoke-toolchains.cjs` | Imports packages only: `@hashgraph/sdk`, `@hashgraph/hedera-agent-kit`, `@ensdomains/ensjs`, `@tachibtc/tachi-sdk-ts`, `@bloxchain/sdk`, `viem`, `@uniswap/{sdk-core,v2-sdk,v3-sdk,v4-sdk}`; reads the Bloxchain deployment catalog JSON and asserts it is non-empty. Prints "Loaded …" per package. | No network, no keys, no writes, no chain. | **RUN** — safe. Must run from the scoped repo root so `node_modules` resolves. Hedera/Tachi imports are irrelevant to Celo but harmless. |
| `invoice-financing/execute-demo.cjs` | Replays the 7-step recorded Sepolia demo: reads a digest-pinned plan file, simulates every step with `eth_simulateV1`, asserts state at each step. With `--check` it stops after simulation. With `--send` it **broadcasts real Sepolia transactions** using `SEPOLIA_PRIVATE_KEY` + `BLOXCHAIN_BROADCASTER_KEY` from the environment and writes a receipts journal. | `--check`: Sepolia RPC reads + simulation only. `--send`: real keys, real broadcast, real (test) funds on Sepolia. | **DO-NOT-RUN** `--send` in this job — real keys + broadcast, Sepolia, out of scope. `--check` is **RUN-WITH-CAUTION** only, and only against a plan file whose sha256 digest has been verified; there is no Celo plan file, so in this job: **NOT-RUN**. Celo equivalent: port the simulate-then-assert pattern to a local Anvil fork (see Step 4). |
| `invoice-financing/execute-setup.cjs` | Same shape as `execute-demo.cjs` for the setup run (deploy InvoiceClose, fund broadcaster, configure guard/roles, approve bounded WETH allowance). `--check` simulates; `--send` **broadcasts real Sepolia transactions** with `SEPOLIA_PRIVATE_KEY` + `BLOXCHAIN_BROADCASTER_KEY`. | Same as above. | **DO-NOT-RUN** `--send`. `--check`: **RUN-WITH-CAUTION** only with a digest-verified plan file; **NOT-RUN** in this job (no plan file). |
| `invoice-financing/prepare-demo.cjs` | Builds the demo plan file: reads live Sepolia state, reads **four private keys** from the environment (`SEPOLIA_PRIVATE_KEY`, `INVOICE_AGENT_A_PRIVATE_KEY`, `INVOICE_AGENT_B_PRIVATE_KEY`, `INVOICE_LENDER_AGENT_KEY`), signs digests with them, generates a Groth16 proof, simulates the whole run with `eth_simulateV1`, writes the plan to a `/root/.invoice-*` file (mode 0600). | Live Sepolia reads + local signing with real keys. No broadcast itself, but the output plan is designed to be broadcast by `execute-demo.cjs --send`. | **DO-NOT-RUN** as-is — requires real Sepolia private keys in the environment and is Sepolia/Bloxchain-specific. The simulate-first structure is the model to port for Celo, not a script to run. |
| `invoice-financing/prepare-setup.cjs` | Builds the setup plan file: reads live Sepolia state, reads `SEPOLIA_PRIVATE_KEY` + `BLOXCHAIN_BROADCASTER_KEY`, **generates a fresh agent private key and writes it to `<file>.agent.env`** (mode 0600), spawns a local Anvil fork of Sepolia and rehearses deploy + guard/role config + a signer-denial check on the fork, writes the bundle to a `/root/.invoice-*` file. | Local Anvil fork (safe) + live Sepolia reads + real keys + **writes key material to disk**. | **DO-NOT-RUN** as-is — key material written to disk, Sepolia/Bloxchain-specific. The Anvil-fork rehearsal pattern is the one to copy for Celo (fork + impersonation + denial check), with Anvil's well-known test accounts only. |
| `scripts/pay-agent.cjs` | Multi-mode CLI. `demo` is fully simulated/local fixture (labels itself "simulated", "fixture; no quote or swap", "no on-chain enforcement") — no network. `preflight` / `watch-sepolia` are read-only Sepolia. `plan-sepolia` builds a bounded Sepolia plan (read-only + simulation). `submit-sepolia` **broadcasts a real Sepolia tx** when given `--approve=<digest>` and `SEPOLIA_PRIVATE_KEY`. `pay-hedera` / `submit-tachi` delegate to the scripts below. | Depends on mode. Approve paths: real keys + real broadcast/payment. | **RUN** for `demo`, `preflight`, `watch-sepolia`. **RUN-WITH-CAUTION** for `plan-sepolia` (read-only, Sepolia). **DO-NOT-RUN** for `submit-sepolia --approve=…`, `pay-hedera`, `submit-tachi`. |
| `scripts/pay-hedera.cjs` | Real Hedera x402 payment: fetches a 402 challenge, verifies it against approved terms, signs with `HEDERA_PRIVATE_KEY`, submits to the facilitator. | Real key, real payment, Hedera testnet. | **DO-NOT-RUN**. Out of scope for Celo. |
| `scripts/submit-sepolia.cjs` | Library: sends a bounded Sepolia transaction with a caller-supplied wallet and waits for a receipt. | Real key, real broadcast on Sepolia. | **DO-NOT-RUN**. |
| `scripts/submit-tachi.cjs` | Real Tachi signet EVM transaction: signs with `TACHI_PRIVATE_KEY`, submits, polls for a receipt. | Real key, real broadcast on Tachi signet. | **DO-NOT-RUN**. Out of scope for Celo. |
| `scripts/sponsor-plans.cjs` | Library: builds a bounded Sepolia plan (Uniswap quote via `simulateContract`, Bloxchain mint/request) — read-only + simulation + `estimateGas`, returns the plan. No broadcast, no keys. | Sepolia RPC reads + simulation only. | **RUN-WITH-CAUTION** — read-only/simulation only, Sepolia-only. The "quote then build plan, never broadcast" shape is the pattern to port for Celo. |

## Test files (not executables, for completeness)

- `invoice-financing/proof.test.cjs`, `check.test.cjs`, `tests/pay-agent.test.cjs`,
  `tests/sponsor-adapters.test.cjs`, `tests/submit-sepolia.test.cjs` — `node --test`
  files. They exercise the modules above; `submit-sepolia.test.cjs` is expected to
  mock the wallet/client (verify before running — if it broadcasts, it is
  DO-NOT-RUN). Not reviewed line-by-line in this pass; run only after checking
  each test file for network/key/broadcast use.

## Rules for the rest of the build

1. Nothing in `resources/scoped/repo` broadcasts, signs with a real key, or
   spends funds in this verification job. The only scoped-repo script executed
   so far is the environment job's authorised `npm ci`.
2. The Celo port must re-implement the *pattern* (simulate first, assert state,
   digest-pin the plan, separate `--check` from `--send`) — it must not reuse
   the Sepolia/Bloxchain scripts by editing addresses in place.
3. Any new script that touches a key must refuse to run unless the key is an
   Anvil well-known test key or an explicitly authorised testnet key, and must
   say so in its usage text.
4. `build-proof.sh`'s fixture zkey and `proof.cjs`'s fixed secret are test
   vectors. A mainnet verifier built from them is a *fixture* verifier, not a
   trusted-setup verifier — record that wherever the verifier is deployed.
