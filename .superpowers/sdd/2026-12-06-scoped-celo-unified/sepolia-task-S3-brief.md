# Brief — Sepolia task S3: Altana session attempt on Celo Sepolia

## Where this fits

Scoped-on-Celo, Sepolia completion. S1/S1b delivered live Sepolia deployments (verifier `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486`, settlement `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` bound to agentId 1252) and S2 proved the per-quote binding on Sepolia (negative control PASS, delegate restored). This task attempts the Altana session grant on Sepolia — the mainnet grant is BLOCKED (relay `insufficient_funds`, needs ~22.76 CELO) and has never been attempted on Sepolia. Anvil is DEAD — do NOT restart it; nothing here touches the fork.

## Exact values (use verbatim)

- Sepolia RPC: `https://celo-sepolia.drpc.org`, chain ID `11142220`. Altana testnet relay: `https://testnet-relay.altana.network` (per Altana testnet docs); SDK config `CELO_SEPOLIA` (the full stack — keystore, account contracts, relay — is deployed on Sepolia; KeyStore `0xCC3df52B6aD826781AAD86EcEB1459ed0b1Ae3F6` per the docs — verify on-chain before use). SDK: `@altananetwork/sdk` 1.2.0 (in `node_modules`).
- Sepolia test stablecoins (verified on-chain by the coordinator): USDT `0xd077A400968890Eacc75cdc901F0356c943e4fDb` (name "Tether USD", symbol "USD₮", 6 decimals), USDC `0x01C5C0122039549AD1493B8220cABEdD739BC44E`, USDm `0xdE9e4C3ce781b4bA68120d6261cbad65ce0aB00b`. The relay accepts CELO or one of these as fee tokens.
- Altana wallet: admin = LENDER key `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` (the wallet address is counterfactual — same as the admin signer address, Porto-style). Session key = AGENT key `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`.
- Settlement for the allowlist: `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` (Sepolia).
- Wallets / balances (Sepolia test CELO, after S2): owner `0x32DBeA56742A41fBAE70252DCd46847720086c69` ~0.8937, agent `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` ~0.94614, lender `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` ~3.9526; lender holds 100,000 TNGN stand-in. Total across wallets ≈ 5.79 CELO.
- Session parameters (design, from `src/authority/SESSION.md`): spend cap = EXACT advance for the Sepolia run, `1,463,462,509` raw TNGN (≈1,463.46 units, the 1 USDT run-size advance at the recorded preview rate); allowlist = settlement `close()` + Sepolia USDT transfer + TNGN transfer (the Textile LimitOrderReactor has NO Sepolia deployment and no Celo Sepolia corridor — it CANNOT be allowlisted on Sepolia; record that explicitly and do NOT put the mainnet reactor address in a Sepolia allowlist as if it were live there); expiry 24h from grant.

## Requirements (TDD — failing test first)

1. **Write the failing test first** (`tests/sepolia-altana.test.cjs` or extend the authority suite with a Sepolia section — do not touch fork tests): the Sepolia session grant attempt — assert the client connects with the `CELO_SEPOLIA` config, the wallet resolves to the lender address, and `grantSession` either returns a live session (record its KeyStore registration + session id) or fails with the relay's exact `insufficient_funds` quote. Run it and confirm it FAILS (no live Sepolia session yet).
2. **Read the installed SDK's Sepolia config first** (the SDK's config source in `node_modules/@altananetwork/sdk`, or its published docs): confirm the `CELO_SEPOLIA` chain config, relay URL, and KeyStore address, and verify the KeyStore has code on Sepolia (`eth_getCode`) before any write. Record the exact config values used.
3. **Attempt the grant on Sepolia** with the parameters above (admin = lender key, session key = agent key, cap = exact advance, allowlist as above, 24h expiry). Get the relay's fee quote FIRST if the SDK exposes it; if the grant needs more test CELO than the wallet holds, STOP — record the exact relay quote (needed vs held) and mark the task BLOCKED with that evidence. Do NOT move funds between wallets. Do NOT claim anything from the MAINNET relay (testnet relay only).
4. **If the grant succeeds:** record the session (wallet address, KeyStore registration tx, session id/key, cap, allowlist, expiry) in `src/authority/SESSION.md` (new Sepolia section), then run ONE session-key-executed close on Sepolia: fund the settlement with exactly the advance in TNGN from the lender (record the funding tx), generate a fresh proof/quote/Accept for run-size economics (face ≈ 1,829,328,136 raw, advance `1,463,462,509` raw — fresh tag/nonce, NOT the S2 control nonces 1796618480430–1796618480432), execute `close()` via the session key, and record the tx, block, and payout (exact TNGN advance to RECIPIENT-DEV TEST/DEV only, USDT excess — expect 0, since the settlement holds no USDT). If the session-key close fails, record the exact error and mark that leg BLOCKED — do NOT fall back to a lender-EOA close silently (that is S5's documented fallback, not this task's).
5. **If the grant is BLOCKED:** record the exact relay error/quote in `src/authority/SESSION.md` (Sepolia section) and in your report; the session stays DESIGNED-ONLY on Sepolia as on mainnet. Do NOT attempt any workaround (no mainnet relay, no fund-moving, no contract change).
6. **Verify on-chain with independent read calls** (cast/viem against drpc Sepolia): KeyStore code; wallet address resolution; if granted, the session's on-chain state (as exposed by the SDK/KeyStore reads) and the close tx receipt (status, block, gas); the settlement's TNGN balance after (0 if the close paid out, or the funded amount if it did not execute).
7. **Run the test to verify it passes** (grant outcome recorded + either session live or exact BLOCKED quote), then **commit** (one commit per step-group, clear messages).

## Global constraints

- **Celo Sepolia ONLY (testnet relay only).** No mainnet broadcast, deployment, spending, or relay use. No real funds (test CELO only). No submission, no messages to organisers/recipients.
- Do NOT attempt the Celo Sepolia faucet agent-key flow; do not sign any challenge for any agentId other than Sepolia agentId 1252, never agentId-2.
- Do NOT attempt the Self passport scan.
- Never print secrets. Keys in `wallets/*.key`, chmod 600, gitignored — run time only.
- Do NOT restart Anvil. Do NOT rewrite `agent.json`. Do NOT touch fork tests. Do NOT change `InvoiceCloseCelo.sol`.
- Do NOT move funds between wallets. Do NOT present a session-key close as a counted payout — RECIPIENT-DEV is TEST/DEV only, and the Sepolia close settles in stand-in TNGN, NOT real cNGN.
- If spend in this task exceeds ~0.5 CELO total (excluding any grant fee the relay quotes — if the fee itself exceeds the wallet balance, that is the BLOCKED outcome, not a spend), STOP and report.
- Every claim in your report cites command output. Unverified = UNVERIFIED, failed = FAILED/BLOCKED with the exact error.
- You do NOT dispatch subagents — no helpers, no reviewer. Review arrives from the coordinator after your report.

## Report

Write your full report to `.superpowers/sdd/2026-12-06-scoped-celo-unified/sepolia-task-S3-report.md` (repo-relative path from `~/workspace/scoped-celo/`) and return only status, commits, a one-line test summary, and concerns. The report must contain: per-requirement status with evidence (commands + outputs / tx hashes / blocks / relay quotes / gas), the grant outcome (granted with session details, or blocked with the exact relay quote), the session-key close result if applicable, test results, what is BLOCKED/UNVERIFIED with exact reasons, and the next step.
