# Scoped source inventory (read-only clone)

- **Repo URL:** https://github.com/etvjay/scoped (public)
- **Pinned commit SHA:** `ad8351a43a37f59e9817c257e79bc207b5394668`
- **Commit subject/date:** `docs: publish Sepolia evidence, demo scripts, and submission artifacts` — 2026-12-06 16:35:34 +0000 (from `git log -1`)
- **Verification:** `git rev-parse HEAD` returned `ad8351a43a37f59e9817c257e79bc207b5394668` (detached HEAD, exact match)
- **Clone location:** `~/workspace/scoped-celo/resources/scoped/repo`
- **Clone date/time:** 2026-12-06 22:09–22:10 WAT (21:09–21:10 UTC)
- **File count:** 326 files (excluding `.git`)
- **Chain:** Ethereum Sepolia, chain ID 11155111, test tokens only — no Celo code anywhere in the repo (case-insensitive search for "celo" returns zero files)
- **No installs, no commits, no pushes, no signing, no spending** were performed for this inventory.

## Stack inventory (with file/line evidence)

| Component | Version / address | Evidence |
| --- | --- | --- |
| ENSv2 | ENS.js 5.4.0 (`@ensdomains/ensjs`), ENS CLI (pr.new build); canonical ETHRegistry/UserRegistry reads | `package.json:41-42`; `invoice-financing/public/namespace.cjs:16,34,75,160` (`getSubregistry`, `findOwner`, `findExpiry`); `invoice-financing/InvoiceClose.sol` `currentDelegate()` reads `findOwner`/`getSubregistry`; `invoice-financing/test/ENSAuthority.t.sol:19,22,62` (canonical UserRegistry code on fork) |
| ParticleCS / Bloxchain | `@bloxchain/sdk` 2.0.2, `@bloxchain/contracts` 2.0.0 | `package.json:36-37`; `invoice-financing/public/governed-policy.cjs:2` (BasicAccount ABI); `invoice-financing/public/close-authorization.cjs:3,45,47,56,59,64` (Bloxchain SDK meta-tx, typed-data/scope checks); `invoice-financing/test/BloxFixture.sol`; HANDOFF.md §3 factory `0xd0B7fb73518a6F02A06213c909EcB9F410C48Da8` |
| Uniswap v3 | `@uniswap/v3-sdk` 3.31.11; Sepolia SwapRouter `0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E`, Quoter `0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3`, fee 500 | `package.json:25` (v3 SDK; v2 4.21.11 and v4 2.4.7 also present but settlement uses v3 only); `invoice-financing/InvoiceClose.sol:31,117-118` (`exactInputSingle`, WETH→USDC); `invoice-financing/public/settlement-plan.cjs:5-9` (ROUTER/QUOTER/FEE=500); `invoice-financing/test/InvoicePayout.t.sol:19-20` (same router, fee 500) |
| Circom / snarkjs | circom2 0.2.23, circomlib 2.0.5, circomlibjs 0.1.7, snarkjs 0.7.6; Groth16 | `package.json:52-55`; `invoice-financing/invoice.circom` (pragma circom 2.1.0); `invoice-financing/build-proof.sh:8-9,12` (circom2 + snarkjs, Powers of Tau 14); `invoice-financing/proof.cjs:2-3` (`groth16.fullProve`, `buildEddsa`); generated verifier `invoice-financing/test/generated/Groth16Verifier.sol` (GPL notice retained) |
| Toolchain (pinned, not installed here) | Node 24.19.0, npm 11.16.0, Foundry 1.7.1 (forge/cast/anvil), viem 2.58.10 | `package.json` engines `node >=24.19.0 <25`; `ENVIRONMENT.md` baseline table; `HANDOFF.md` §0 |

## Proof flow — Groth16 80% bound

- Circuit `invoice-financing/invoice.circom`: `LessEqThan(67)` enforces `5 * advance <= 4 * face`, i.e. **advance ≤ 80% of face value** (lines with `cap.in[0] <== 5 * advance; cap.in[1] <== 4 * face; cap.out === 1`). `advance` and `face` are each constrained to 64 bits (`Num2Bits(64)`).
- The issuer attests the invoice with an EdDSA-Poseidon signature over `Poseidon(invoiceId, business, asset, face)`; the circuit verifies it in-circuit (`EdDSAPoseidonVerifier`, `sig.enabled <== 1`).
- Public signals (7, declared in `component main {public [issuerX, issuerY, business, asset, advance, quoteHi, quoteLo]}`): issuer public key, business, asset, advance, and the quote digest split into hi/lo 128-bit halves. Private: `invoiceId`, `face`, signature `(rX, rY, s)`. The face value stays hidden; only the 80% bound is proven.
- `tag = Poseidon(issuerX, issuerY, invoiceId)` is the invoice tag (prevents repeat financing per settlement contract); `dealBinding = Poseidon(tag, quoteHi, quoteLo)` binds the proof to the quote.
- Proving: `invoice-financing/proof.cjs` (`fixture` builds the EdDSA-signed input, `prove` runs `groth16.fullProve` with `invoice.wasm`/`invoice.zkey`); `build-proof.sh` compiles the circuit and runs the Powers-of-Tau ceremony. **Dev-only caveat:** the fixture uses a fixed secret (`Buffer.alloc(32,12)`) and fixed invoiceId `1029384756` — synthetic issuer only. README states the proof "does not verify that a real invoice is valid or collectible."

## Lender-signed quote flow

- Quote terms (`InvoiceClose.sol: Terms`): `amountIn` (WETH in), `advance` (USDC out, uint64), `recipient`, `deadline`, `nonce`.
- The lender signs the quote as EIP-712 typed data `Quote(uint256 amountIn,uint64 advance,address recipient,uint64 deadline,uint256 nonce)` under domain `InvoiceClose` v1, chain ID + settlement address (`InvoiceClose.sol: QUOTE`, `quoteDigest`, `_typed`; `invoice-financing/public/signing.cjs: quoteData` builds the same typed data and rejects expired/empty quotes; chain must be Sepolia 11155111).
- The current settlement delegate (agent) separately signs `Accept(bytes32 quote, uint256 invoiceTag)` (`InvoiceClose.sol: ACCEPT`, `acceptanceDigest`; `signing.cjs: acceptanceData`).
- `close()` (`InvoiceClose.sol`) requires: caller is the governed Bloxchain account, recipient is the configured payout address, `amountIn` non-zero and ≤ `maxInput`, not expired, tag/quote unused, lender signature recovers to `lenderSigner`, agent signature recovers to the **current** ENS delegate (`currentDelegate()` = owner of the `receivables` child of the exporter's subregistry), proof public signals match pinned issuer/business/USDC/advance/quote halves, and the Groth16 verifier returns true. Tag and nonce are consumed **before** external calls.
- Hard cap: `MAX_INPUT = 100000000000000n` = 0.0001 WETH per run (`invoice-financing/public/funding.cjs:6`); `settlement-plan.cjs: previewMarketQuote` refuses if the quoter estimate is below the signed advance.

## Settlement flow — exact advance, excess back to lender

- `_payout` (`InvoiceClose.sol`, `exactInputSingle`): pulls `amountIn` WETH from the governed lender via `transferFrom`, approves the Uniswap v3 router, swaps WETH→USDC with `amountOutMinimum = t.advance` (fee 500, `sqrtPriceLimitX96 = 0`), then pays **exactly `t.advance` USDC to the exporter/recipient** and returns any surplus (`actual - advance`) to `msg.sender` — the governed lender — **in the same transaction**. If output < advance, or either transfer fails, the whole transaction reverts (`PayoutFailed`/`Denied`); approval is reset to 0 afterwards.
- Recorded run (README.md, "One recorded run"): exporter received **1 test USDC**; payout tx `0x315ed634740a63e11dd2f7ed39ce3eb54e600e90c5326fc7cc21d6a36a401c22`, internal status `5`, block `12281470`.

## Agent-replacement test (as recorded)

- **Fork test** `invoice-financing/test/InvoicePayout.t.sol: testRealProofSwapRotationAndRollback` (116 lines): same quote + same proof, delegate rotated from Agent A key (`OLD_KEY`) to Agent B key (`NEW_KEY`) via `_rotate` (line 51); old-agent close reverts `Denied` (Bloxchain internal status `6`); new-agent close succeeds and pays exactly the advance; replay of the same quote/proof then reverts `Denied`. Also asserts `financed`/`usedQuote` flags and that a too-large advance (150 test USDC) atomically rolls back with "Too little received" and the lender keeps its full 0.0001 WETH input. A second test, `testAgentCannotMoveTreasuryFunds`, proves the agent cannot re-allowance WETH to itself (`SignerNotAuthorized`).
- **Live recorded run** (README.md): (1) rotation tx `0xe4a56c745421f3e3cd93609feda77c80ff3b960a3ce9bb506a9a407d9b767e54`; (2) old-signer attempt denied inside Bloxchain, exporter received nothing — tx `0x2345a43e6931a865c41ab389bf7a06930a41fd8bd8738467d30f9a3857784a22`, internal status `6`, block `12281469`; (3) replacement closed with the same quote/proof, exporter received 1 test USDC — tx above, block `12281470`. README warns to check the **internal** execution result, not the outer receipt.
- Stage C (HANDOFF.md §7–8) planned the same rotation with independent outside agents (Agent A denied after rotation, Agent B closes) on fresh BYO + sandbox tenants; at this commit it is planned/partially staged, not yet executed as a fresh-tenant live run.

## Key files (one line each)

### Repo root
- `README.md` — Project pitch, flow diagram, recorded Sepolia run, verify-yourself instructions.
- `HANDOFF.md` — Stage B-in-progress handoff: live Sepolia anchors, code map, secrets map (paths only), approval boundary, next steps.
- `AGENTS.md` — Workspace rules: Superpowers workflow, evidence gate, no-broadcast-without-exact-approval.
- `ENVIRONMENT.md` — Toolchain baseline (Node 24.19.0, Foundry 1.7.1, SDK versions) and reproduce steps.
- `agent-checkout.md` — Separate EIP-712 agent-checkout authorization spike (no ZK, no deployment).
- `agentic-markets-build-guide.md` — Sponsor resource manifest (27 seed links) and smallest-credible-demo per track.
- `agentic-markets-verified-checklist.md` — ETHGlobal prize checklist; deadline Sun 6 Dec 2026 17:00 UTC.
- `package.json` — Pinned deps: Bloxchain 2.0.x, ENS.js 5.4.0, Uniswap v2/v3/v4 SDKs, viem 2.58.10, circom2/snarkjs (runtime deps).
- `package-lock.json` — Locked dependency tree.
- `LICENSE` — MIT (project code; generated verifier stays GPL).
- `skills-lock.json` — Pinned Superpowers skill revisions.
- `parallel-ultra-raw.md` — Raw Parallel research output; background only, not authoritative.
- `github-release-review.json` — GitHub release review artifact.
- `bloxchain-approval.YXSnE4.json` / `bloxchain-mint-config.json` — Bloxchain approval/mint config artifacts.
- `uniswap-approval.pWMhwF.json` — Uniswap approval artifact.

### invoice-financing/ (core prototype)
- `invoice-financing/README.md` — Private-prototype guide: ENS authority, proof, closing contract, governed account, validation gates.
- `invoice-financing/InvoiceClose.sol` — Settlement contract: EIP-712 quote/accept, Groth16 check, Uniswap v3 swap, exact advance + excess refund.
- `invoice-financing/invoice.circom` — Circom circuit: 80% cap, EdDSA-Poseidon issuer attestation, tag/deal binding.
- `invoice-financing/proof.cjs` — snarkjs proving + EdDSA fixture builder (synthetic issuer).
- `invoice-financing/build-proof.sh` — Circuit compile + Powers-of-Tau + zkey build script.
- `invoice-financing/check.cjs` / `check.test.cjs` — Read-only Sepolia infrastructure/bytecode check + tests.
- `invoice-financing/proof.test.cjs` — Proof generation/verification tests.
- `invoice-financing/prepare-demo.cjs` / `prepare-setup.cjs` — Demo/setup preparation scripts.
- `invoice-financing/execute-demo.cjs` / `execute-setup.cjs` — Demo/setup execution scripts.
- `invoice-financing/verifier-deployment.json` — Deployed Groth16 verifier record.
- `invoice-financing/ens-*.json` — ENS staging artifacts (allowance, commit, subregistry deploy/attach, receivables assignment, top-up).
- `invoice-financing/test/InvoicePayout.t.sol` — Fork test: real proof, swap, agent rotation, rollback, treasury guard.
- `invoice-financing/test/ENSAuthority.t.sol` — Fork test: ENSv2 authority/rotation semantics on canonical registry code.
- `invoice-financing/test/PublicTenantClose.t.sol` — Fork test: public-tenant close path.
- `invoice-financing/test/LiveENSDelegate.t.sol` — Fork test: live ENS delegate behavior.
- `invoice-financing/test/SandboxRecovery.t.sol` — Fork test: sandbox recovery path.
- `invoice-financing/test/BloxFixture.sol` — Bloxchain governed-account test fixture.
- `invoice-financing/test/generated/Groth16Verifier.sol` (+ `COPYING`) — snarkjs-generated verifier (GPL).

### invoice-financing/public/ (Stage B public-tenant system)
- `invoice-financing/public/README.md` — Public prototype guide: contracts, verification, rollout boundaries.
- `invoice-financing/public/namespace.cjs` — ENSv2 namespace reads/planning (`planExporterNamespace`).
- `invoice-financing/public/provision.cjs` — Registration/rotation calldata + receipt reading.
- `invoice-financing/public/wallet-provision.cjs` — Deterministic ENS proxy provisioning.
- `invoice-financing/public/governed-provision.cjs` — Bloxchain governed-account mint + pairing reads.
- `invoice-financing/public/settlement-plan.cjs` — Settlement deployment planning + Uniswap quoter preview (fee 500).
- `invoice-financing/public/signing.cjs` — EIP-712 quote/accept typed-data builders + signature verification.
- `invoice-financing/public/credential.cjs` — Issuer credential handling.
- `invoice-financing/public/deal.cjs` / `deal-store.cjs` / `deal-intake.cjs` — Deal model, store, intake.
- `invoice-financing/public/close-authorization.cjs` — Bloxchain SDK meta-tx close authorization.
- `invoice-financing/public/close-pipeline.cjs` / `close-worker.cjs` / `close-journal.cjs` — Staged, approval-gated, restart-safe close pipeline + journal.
- `invoice-financing/public/governed-policy.cjs` — Lender policy planning/reading (`readLenderPolicy`).
- `invoice-financing/public/execution.cjs` — Inner-vs-outer execution outcome handling.
- `invoice-financing/public/chain.cjs` — Sepolia reader (CCIP off, canonical block-hash checks).
- `invoice-financing/public/funding.cjs` — Budget/funding caps (`MAX_INPUT` = 0.0001 WETH).
- `invoice-financing/public/funding-readiness.cjs` — Funding readiness checks.
- `invoice-financing/public/treasury.cjs` / `sandbox-service.cjs` / `sandbox-runtime.cjs` / `sandbox-operator.cjs` — Sandbox treasury + operator.
- `invoice-financing/public/recovery-plan.cjs` — Deal-scoped sandbox recovery planning.
- `invoice-financing/public/contracts/SandboxRecovery.sol` / `TenantAuthority.sol` / `TenantClose.sol` — Public-tenant contracts.
- `invoice-financing/public/onboarding.cjs` / `onboarding-http.cjs` / `registrar-worker.cjs` — Exporter onboarding + registrar worker.
- `invoice-financing/public/pairing.cjs` / `pairing-workflow.cjs` — Lender/exporter pairing.
- `invoice-financing/public/participant-backend.cjs` / `participant-server.cjs` / `participant-cli.cjs` — Participant API/CLI (quote/prove/attach).
- `invoice-financing/public/agent.cjs` / `agent-api.cjs` / `agent-cli.cjs` / `agent-http.cjs` / `agent-mcp.cjs` / `agent-server.cjs` / `agent-tool-schema.cjs` — Agent discovery + read-only MCP/HTTP/CLI.
- `invoice-financing/public/discovery-plan.cjs` — ENSIP-26-style discovery record planning.
- `invoice-financing/public/initial-bundle.cjs` — Initial bundle planner (registrar + two fresh tenant paths).
- `invoice-financing/public/release-execute.cjs` / `release-run.cjs` / `release-stage-b.cjs` — Approved-envelope executor + Stage B driver.
- `invoice-financing/public/review-close.cjs` — Approval review printer (no calldata).
- `invoice-financing/public/check-reference-{proof,execution,policy}.cjs` — Reference-run verification checks.
- `invoice-financing/public/check-close-simulation.cjs` / `check-provision-previews.cjs` / `check-participant-preview.cjs` — Simulation/preview checks.
- `invoice-financing/public/public-catalog.cjs` / `export-public-catalog.cjs` — Public deal catalog.
- `invoice-financing/public/public-mcp-server.cjs` — Read-only public MCP server.
- `invoice-financing/public/receipt-view.cjs` — Receipt rendering.
- `invoice-financing/public/sepolia-agent-reader.cjs` — Sepolia agent record reader.
- `invoice-financing/public/prepare-root-proxies.cjs` — Root proxy preparation.
- `invoice-financing/public/docs/agent-quickstart.md` — Agent CLI/MCP quickstart.
- `invoice-financing/public/railway-mcp/` — Railway MCP deployment files.
- `invoice-financing/public/*.test.cjs` — Unit tests for the above modules (one per module).
- `invoice-financing/ui/` — Static replay UI (landing, demo, receipt; `build.cjs`, `build.test.cjs`, `browser.test.cjs`, `demo.js`, `site.js`, views, vendor Geist fonts).
- `invoice-financing/ui/README.md` — Replay UI guide.

### docs/
- `docs/superpowers/specs/2026-12-06-public-invoice-financing-design.md` — Binding product spec for the public system.
- `docs/superpowers/specs/2026-12-06-invoice-ui-wrackline-design.md` — UI design decisions (Wrackline).
- `docs/superpowers/specs/2026-12-06-local-streamable-mcp-design.md` — Local MCP design spec.
- `docs/superpowers/plans/2026-12-06-public-invoice-financing.md` — Implementation plan (Phases 1–2 done, Phase 3 UI/release).
- `docs/superpowers/plans/2026-12-06-agent-explainer.md` / `2026-12-06-local-streamable-mcp.md` / `agentic-markets-finish.md` / `public-invoice-catalog.md` / `public-invoice-railway-mcp.md` — Further plans.
- `docs/agentic-markets-submission-draft.md` — Submission draft.
- `docs/agent-explainer-storyboard.md` — 90-second explainer storyboard.
- `docs/local-design-kit/` / `docs/local-wrackline-kit/` — Bundled local design kits (build-e2e, design-system, web-ui-build, wrackline skills).

### evidence/
- `evidence/README.md` — Evidence conventions.
- `evidence/ledger.json` — Evidence ledger (46 checks, 18 deployments per HANDOFF.md).
- `evidence/bootstrap.md` — Bootstrap evidence.
- `evidence/public-invoice-release-stage-a.md` / `public-invoice-release-stage-b.md` — Stage A/B execution evidence.
- `evidence/public-invoice-b-d-checkpoint.md` — Fresh tenant settlements + funding/policy verification.
- `evidence/public-invoice-tenant-fork.md` — Forge fork-test evidence.
- `evidence/public-invoice-ens-record-review.md` — ENS record envelopes + verification.
- `evidence/public-invoice-delegate-review.md` — Delegate appointments + exporter pointers.
- `evidence/public-invoice-catalog.md` — Public catalog publication evidence.
- `evidence/public-invoice-railway-mcp.md` — Railway MCP hosting evidence.
- `evidence/public-invoice-local-mcp.md` — Local MCP verification.
- `evidence/public-invoice-participant-backend.md` — Participant-backend staging preview.
- `evidence/public-invoice-root-proxies.unsigned.json` / `public-invoice-root-registration.md` — Root proxy/registration evidence.
- `evidence/public-invoice-reference-receipt.html` — Reference receipt page.
- `evidence/public-invoice-agent-registration-preview.json` / `public-invoice-stage-b-funding-preview.json` — Registration/funding previews.
- `evidence/invoice-ens-role-free-fork.md` — ENS role-free fork evidence.
- `evidence/invoice-ui/` / `evidence/invoice-ui-wrackline/` — UI screenshot evidence (light/dark, 390/1440px).
- `evidence/explainer-reference/` — Explainer reference image + video.

### scripts/ and tests/
- `scripts/pay-agent.cjs` — Pay-a-named-agent CLI (read-only watcher + local 5-stage demo; live execution not implemented).
- `scripts/pay-hedera.cjs` — Hedera payment script.
- `scripts/submit-sepolia.cjs` / `submit-tachi.cjs` — Sepolia/Tachi submission scripts.
- `scripts/sponsor-plans.cjs` — Sponsor plan helper.
- `scripts/smoke-toolchains.cjs` — Toolchain smoke test.
- `scripts/check_evidence.py` — Evidence ledger completeness check (offline, not a chain receipt check).
- `tests/pay-agent.test.cjs` / `tests/sponsor-adapters.test.cjs` / `tests/submit-sepolia.test.cjs` — Workspace-level tests.
- `tests/test_check_evidence.py` — Evidence-check tests.
- `fixtures/AgentCheckout.sol` / `AgentCheckout.t.sol` / `ReceiptAnchor.sol` / `ReceiptAnchor.t.sol` — Agent-checkout + receipt-anchor fixtures.

### scoped-submission-assets/
- `scoped-submission-assets/scoped-cover.html` / `scoped-cover.png` / `scoped-logo.html` / `scoped-logo.png` — Submission cover/logo assets.
- `scoped-submission-assets/screens/` — Submission screenshots.

## Contradictions / corrections to the task summary

1. **No Celo anywhere.** The repo is Sepolia-only (chain 11155111 hardcoded in `signing.cjs`, `settlement-plan.cjs`, `InvoicePayout.t.sol`, etc.). A Celo port (ERC-8004, Altana, Uniswap v3 on 42220, Textile FX) does not exist here; it must be built, not copied.
2. **No `FEEDBACK.md` in the repo** (required by the Uniswap and ParticleCS prize checklists). The checklist file describes the requirement but the artifact is absent at this commit.
3. **Stale README vs HANDOFF.** `invoice-financing/README.md` says "Live governance and checkout are not wired yet," but HANDOFF.md records live governed mints, closes, and the recorded Sepolia payout. The README is outdated relative to the handoff.
4. **Test-count figures differ across checkpoints** (83/83, 85/85, 91/91, 92/92 in HANDOFF.md at different times) — these are successive runs, not a single stable count; do not quote one as canonical.
5. **HANDOFF.md §1 claims "no commits on master; ~25 untracked top-level entries"** — that describes the author's local session state on 2026-12-06, not this pinned commit; at `ad8351a` the files are committed (commit message: "docs: publish Sepolia evidence, demo scripts, and submission artifacts").
6. **Advance size in the fork test vs the recorded run.** The fork test first attempts a 150 test-USDC advance, which fails on pool liquidity ("Too little received"), then succeeds at 1 test USDC. The recorded live run paid 1 test USDC. The "exact advance" is exact per signed quote, but the demo-scale advance is 1 USDC, not 150.
7. **"Lender-signed quote" is accurate but incomplete as a summary:** settlement also requires a separate agent-signed `Accept` bound to the *current* ENS delegate; the lender signature alone does not authorize a close.
8. **The 80% proof does not prove invoice validity.** README/HANDOFF state explicitly: the proof checks the ratio against a *synthetic issuer's* attestation; it does not verify a real invoice is valid or collectible, and the issuer sees the underlying data.
9. **Sponsor deadline had already passed at clone time:** checklist/HANDOFF deadline was 6 Dec 2026 17:00 UTC; clone was 21:09 UTC the same day. Stage B was still in progress and Stage C (fresh-tenant rotation) not yet executed at this commit.
