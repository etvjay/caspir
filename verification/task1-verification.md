# Task 1 verification record — environment re-verification + RPC / simulation / Anvil

- Date: 2026-12-06, work started 22:20 WAT, Loops closes Mon 7 Dec 10:00 WAT
- Plan: `docs/superpowers/plans/2026-12-06-scoped-celo-unified.md` (Task 1)
- Method: superpowers `verification-before-completion` (evidence before
  assertions), `test-driven-development` (failing test first), `systematic-debugging`
  (root cause before fixes), `subagent-driven-development` (coordinator + two
  parallel check subagents: RPC/simulation, Anvil).
- House rules: `resources/scoped/repo/AGENTS.md` — local mocks/simulations first
  and labelled; no broadcast, deployment, spend or submission without explicit
  authorisation; no secrets in evidence.
- Scope: verification ONLY. Read-only on mainnet, local simulation only. No
  signing with a real key, no real funds, no mainnet broadcast, no submission,
  no recipient contact. Anvil's well-known test accounts only.

## Step 0 — Execution-risk review (BLOCKING, done first)

Full review: `docs/superpowers/reviews/2026-12-06-scoped-scripts-execution-risk.md`

| Script | Verdict |
|---|---|
| `invoice-financing/build-proof.sh` | RUN-WITH-CAUTION (fresh scratch dir; ptau hash pinned; fixture-only zkey) |
| `invoice-financing/proof.cjs` | RUN (local crypto, fixed test-vector secret) |
| `invoice-financing/check.cjs` | RUN (read-only Sepolia) |
| `scripts/smoke-toolchains.cjs` | RUN (imports only) |
| `invoice-financing/execute-demo.cjs` / `execute-setup.cjs` | DO-NOT-RUN `--send`; `--check` only with digest-verified plan file (none exists → NOT-RUN) |
| `invoice-financing/prepare-demo.cjs` / `prepare-setup.cjs` | DO-NOT-RUN as-is (real Sepolia keys; writes key material to disk) |
| `scripts/pay-agent.cjs` | RUN for `demo`/`preflight`/`watch-sepolia`; DO-NOT-RUN approve paths |
| `scripts/pay-hedera.cjs`, `scripts/submit-sepolia.cjs`, `scripts/submit-tachi.cjs` | DO-NOT-RUN (real keys / real broadcast / real payment) |
| `scripts/sponsor-plans.cjs` | RUN-WITH-CAUTION (read-only + simulation, Sepolia-only) |

Note on "obra": the scoped repo's AGENTS.md pins the Superpowers skills to
`https://github.com/obra/superpowers` (commit 22f0b46). "obra" is the GitHub
org, not a separate skill. The local `~/workspace/custom-skills/superpowers_*`
copies are the installed instance of that same suite.

## Step 1 — Environment re-verification

- `bash scripts/verify-environment.sh` (fresh run 22:20 WAT): **ALL CHECKS PASSED,
  exit 0** — 40 checks (29 original + 11 added by the 12-address extension below).
- `tests/environment.test.cjs` (new, TDD): written failing first — test 2 failed
  with `missing onchain code check for ERC-8004 Identity` because the verify
  script only spot-checked one address. Extended `scripts/verify-environment.sh`
  to loop over all 12 addresses from `resources/INVENTORY.md`. Re-run:
  **2/2 tests pass** (`node --test tests/environment.test.cjs`, exit 0).
- Toolchain (re-confirmed, exact versions):
  node v24.22.1, npm 10.9.4, python 3.12.3, git 2.43.0,
  Foundry cast/anvil 1.10.1 (at `~/.foundry/bin`, NOT on PATH — export
  `PATH="$HOME/.foundry/bin:$PATH"`),
  circom 2.2.3 (at `.local/bin/circom`, NOT on PATH),
  snarkjs 0.7.6, Altana SDK 1.2.0, Self SDK 0.3.1, viem 2.58.10,
  Uniswap v3-sdk 3.31.11, workspace `.venv` Python 3.12.3.
- Parallel: live. `.venv/bin/python search.py "Altana smart agentic wallet Celo
  session key"` → **10 results**. Key read from `~/workspace/parallel-starter/.env`,
  never printed.

## Step 2 — RPC reads (read-only)

Full record: `verification/rpc-reads.md` (delegated to the RPC subagent;
coordinator independently re-verified chainId, block, the EIP-1967 slot value
for ERC-8004 Identity, `name()`, and the QuoterV2 code length — all match).

- Celo mainnet: chainId **42220**; block **84,691,430** @ 2026-12-06 21:23:08 UTC;
  base fee 200 gwei, gas price 202.5 gwei; fee history flat 200 gwei, no tips.
- Celo Sepolia: chainId **11142220**; block 43,308,354 @ 21:25:42 UTC; base fee
  50 gwei, gas price 52.5 gwei — but the first `cast` batch timed out on 3 of 4
  calls (MPP timeout); recovered via curl with a 120 s timeout. Sepolia Forno
  is flaky under cast defaults, not dead. Use long timeouts or curl in build
  scripts. (`cast fees` does not exist in cast 1.10.1; used `cast fee` +
  curl `eth_feeHistory` instead.)
- 12× `eth_getCode` on mainnet: **all non-empty, all byte lengths match the
  prior inventory exactly** — 130, 130, 135, 24535, 24497, 8273, 17958, 9152,
  24384, 2227, 2196, 6888. Nothing corrected.
- Proxy resolution (EIP-1967 slot
  `0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc`) —
  **all three resolved, no UNVERIFIED entries**: Identity →
  `0x7274e874…399c02` (14,474 B), Reputation → `0x16e0fa7f…31da34` (10,491 B),
  SelfAgentRegistry → `0xbe81bd95…4c66` (41,516 B). The earlier proxy caveat
  is now closed for implementation addresses. `implementation()` / `admin()`
  getters do not exist — they revert with no reason string on all three; the
  slot read is the only resolution path.
- ERC-8004 Identity `name()` → `"AgentIdentity"`;
  `owner()` → `0x547289319C3e6aedB179C0b8e8aF0B5ACd062603`.
- Uniswap USDT/cNGN pool: **does not exist** at fee 500, 3000, or 10000.
- Uniswap USDT/USDC pools: exist (500: `0x2392AE4B…`, 3000: `0x9AfAc41c…`) but
  **`liquidity() → 0` on both**; initialized slot0, zero active liquidity.

## Step 3 — Transaction simulation (no signing, no broadcast)

Full record: `verification/simulation.md` (delegated to the RPC subagent;
coordinator independently re-ran the Textile preview and got a byte-identical
response).

| Simulation | Result |
|---|---|
| QuoterV2 USDT→cNGN (any tier) | ❌ Reverted — no pool exists |
| QuoterV2 USDT→USDC 1 or 100 USDT (fee 500/3000) | ❌ Reverted `Unexpected error` (verbatim `0x08c379a0…` data recorded) in both directions — pools have zero liquidity |
| QuoterV2 control WCELO→USDC 1 WCELO | ✅ 48,212 (0.048212 USDC), gas est. 131,888 — quoter + RPC path work; the USDT reverts are caused by the pools |
| SwapRouter02 exactInputSingle calldata | ✅ Builds (`0x414bf389…`) |
| SwapRouter02 exactInputSingle eth_call (dummy `0x1111…`) | ❌ Reverted, empty data `0x` — unfunded dummy fails the token pull (`ERC20: transfer amount exceeds balance` for USDT), expected for an unfunded simulation; a funded taker would still revert at the zero-liquidity pool per quoter evidence |
| Textile RFQ preview USDT→cNGN 100 USDT | ✅ **1,462.4646 cNGN/USDT** (100 USDT → 146,246.456887 cNGN, HTTP 200, no wallet/signature/key). vs 2026-12-04's 1,449.96: **+12.50 (+0.86%)**. First attempt timed out at 90 s (curl exit 28); retry succeeded in ~1 s. Levels endpoint corroborates (≈1,462.47, ~25,027 USDT depth). Independently re-run by the coordinator: byte-identical response. |
| Textile firm RFQ (`POST /v2/rfq/request`) | ⏸️ Not attempted — needs a taker wallet + proof-of-control signature or an API key; per instructions no wallet was created. The 1,462.4646 rate is indicative only, not locked. |

**What this means for the build:** the Uniswap v3 leg cannot price or execute
the settlement swap on Celo mainnet as of this check (no USDT/cNGN pool;
USDT/USDC pools empty). Do not build the settlement leg on Uniswap v3 on Celo
without new liquidity. The Textile FX corridor is live and pricing, and is
the live route for this leg.

## Step 4 — Anvil fork

Full record: `verification/anvil.md`; runbook: `anvil/README.md`.

- **Status: RUNNING** — Anvil 1.10.1, fork of Celo mainnet, port **8545**,
  PID **9553** (9552 is only the wrapper shell — killing it alone will not stop
  Anvil). Stop: `kill 9553`. Log: `anvil/anvil.log`. Fork point block **84691446**.
  One harmless startup warning: CIP-64 native fee accounting; feeCurrency
  preserved but token fees not charged. No workaround needed; Celo Sepolia
  fallback NOT used.
- Independently re-verified by the coordinator after the subagent report:
  `ps` shows PID 9553 running; `cast chain-id` → 42220; `cast block-number` →
  84691446; `cast code` ERC-8004 Identity non-empty (proxy bytecode, starts
  `0x60806040527f360894a13…`); Uniswap v3 Factory code 49,073 hex chars
  (~24.5 KB). Live Forno was 84,691,591 at check time, 145 blocks ahead of the
  pinned fork — expected.
- **eth_call on the fork — target pair FAILS, fork itself is fine:**
  USDT → USDC, 1 USDT in, fee 500 and fee 3000: both revert
  `execution reverted: Unexpected error`. USDT → cNGN: no pool at any fee tier
  (500/3000/10000 all return `0x0`).
  Root cause verified on-chain, not an Anvil problem: both USDT/USDC pools
  exist but `liquidity() = 0` at the fork block — and the same zero liquidity
  was read directly from live Forno, where the identical quote call reverts
  with the same error. The fork faithfully reproduces live mainnet state.
- Control proving the quoter works on the fork: **CELO → USDC, 0.1 CELO in,
  fee 3000 → 4829 raw USDC out** (0.004829 USDC), sqrtPriceAfterX96
  `17435159350812773107100`, ticks crossed 1, gas estimate 131914. Pool
  `0xeCbc2F008c20729b9239317408367377c5473812`, liquidity 105736862914927.
- **Build implication: the settlement leg cannot be rehearsed as USDT→USDC or
  USDT→cNGN on Celo mainnet at this block — no usable liquidity / no pool.**
  The build needs a different pair (CELO→USDC verified working), a different
  route, or a different settlement design. Do not invent a pool.
- Address correction: the commonly quoted Celo USDC
  `0xcebA9300f2b948710d2653dD7B0eEaE06A8cEE16` has **empty code** on mainnet —
  not a contract. Correct Celo USDC per
  `resources/celo-skills/.../token-addresses.md` is
  `0xcebA9300f2b948710d2653dD7B07f33A8B32118C`; all quotes used the corrected
  address.

## Step 5 — All checks

| Check | Command | Result |
|---|---|---|
| Verify script | `bash scripts/verify-environment.sh` | ALL CHECKS PASSED, exit 0 (40 checks) |
| Environment test (TDD) | `node --test tests/environment.test.cjs` | 2/2 pass, exit 0 (red→green verified) |
| Toolchain smoke | `node scripts/smoke-toolchains.cjs` (scoped repo root) | exit 0 — 11 packages loaded, Bloxchain catalog read |
| Scoped mocked tests | `node --test invoice-financing/check.test.cjs tests/submit-sepolia.test.cjs tests/sponsor-adapters.test.cjs tests/pay-agent.test.cjs` | 12/12 pass, exit 0 |
| Scoped `npm test` (static UI build) | `npm test` (scoped repo root) | 1/1 pass, exit 0 |
| Proof build (cleared RUN-WITH-CAUTION) | `sh invoice-financing/build-proof.sh /tmp/proof-build-20261206` | **BUILD_PROOF_EXIT=0** — `Groth16Verifier.sol`, `invoice.r1cs`, `invoice.zkey`, `invoice_js/`, `phase2.ptau` (b2sum-verified by the script), `verification.json` all present, mode 0600 |
| Groth16 proof test | `INVOICE_PROOF_DIR=/tmp/proof-build-20261206 node --test invoice-financing/proof.test.cjs` | 1/1 pass, exit 0 — real proof at the cap (advance 80 / face 100), tamper rejection, advance 81 rejected, face 101 rejected |
| RPC reads (mainnet + Sepolia) | `cast` + curl vs Forno (see `verification/rpc-reads.md`) | Mainnet 42220 @ block 84,691,430; 12/12 code lengths match inventory; all 3 proxies resolved to implementations; `name()` = "AgentIdentity". Sepolia Forno flaky under cast defaults (use long timeouts/curl). |
| QuoterV2 quote (settlement leg) | `cast call` QuoterV2 (see `verification/simulation.md`) | ❌ UNVERIFIED / not viable — USDT→cNGN no pool; USDT→USDC zero liquidity, reverts `Unexpected error`. Control WCELO→USDC 1 WCELO → 48,212 works. |
| SwapRouter02 simulation | calldata build + eth_call (dummy) | Calldata builds; eth_call reverts (empty data) — unfunded dummy fails the token pull; funded taker would still revert at the zero-liquidity pool. |
| Textile RFQ preview | `POST /v2/rfq/preview` USDT→cNGN 100 USDT | ✅ 1,462.4646 cNGN/USDT, HTTP 200, no wallet/key; independently re-run by coordinator, byte-identical. Firm quote NOT attempted (needs taker wallet/signature or API key). |
| Anvil fork | `anvil --fork-url https://forno.celo.org --chain-id 42220 --port 8545` (see `verification/anvil.md`) | ✅ RUNNING, PID 9553, fork block 84,691,446, chainId 42220; code present at ERC-8004 Identity + Uniswap Factory; CELO→USDC 0.1 CELO → 4,829 raw USDC works on the fork. Stop: `kill 9553`. |
| execute-demo / execute-setup `--send` | — | NOT-RUN (review: DO-NOT-RUN — real keys + broadcast) |
| prepare-demo / prepare-setup | — | NOT-RUN (review: DO-NOT-RUN — real keys, writes key material) |
| pay-hedera / submit-sepolia / submit-tachi | — | NOT-RUN (review: DO-NOT-RUN) |

## Verdict — NOT FULLY READY (one design-blocking finding)

The environment, toolchain, proof system, RPC access, and local fork are all
ready. The build as specified is **not** ready in one leg: the settlement swap
cannot go through Uniswap v3 on Celo mainnet in its current state — there is
no USDT/cNGN pool and the USDT/USDC pools have zero liquidity, so every quote
and simulated swap reverts. The build can proceed only if the settlement leg
is redesigned around the live route (Textile FX, indicative 1,462.4646
cNGN/USDT for 100 USDT) or a different pair (CELO→USDC verified working on
the fork and live). Everything else the build needs is verified live.

## Caveats (carried forward, not resolved here)

- ERC-8004 Identity/Reputation return only ~130 bytes of code and
  SelfAgentRegistry ~135 bytes — proxy-style code. Implementation addresses
  behind the proxies are now RESOLVED (Step 2): Identity `0x7274e874…399c02`,
  Reputation `0x16e0fa7f…31da34`, SelfAgentRegistry `0xbe81bd95…4c66`. The
  earlier proxy caveat is closed for implementation addresses.
- **Design-blocking:** no USDT/cNGN pool and zero liquidity in the USDT/USDC
  pools on Celo mainnet. The settlement leg as specified (Uniswap v3 USDT swap)
  reverts. Redesign the leg around Textile FX or a verified-working pair
  (CELO→USDC) before building.
- Celo Sepolia Forno is flaky under cast defaults — use long timeouts or curl
  in build scripts.
- `build-proof.sh` produces a fixture-only zkey (single-operator setup) and
  `proof.cjs` uses a fixed test-vector secret. A verifier built from these is
  a fixture verifier, not a trusted-setup verifier — record that wherever the
  verifier is deployed.
- No mainnet transaction has been broadcast, no wallet created, no funds spent
  in this job. Everything above is read-only, local simulation, or local build.
