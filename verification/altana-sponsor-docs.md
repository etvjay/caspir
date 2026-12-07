# Altana sponsor documents — pulled via Loops CLI knowledge graph

- Fetched: 2026-12-07 ~09:52 WAT (08:52 UTC), via `loops knowledge query --event agents-open-for-business --sponsor altana` (1 credit; balance after: 99/100 remaining).
- Auth: supremacy817@gmail.com. Event: agents-open-for-business.
- Also grounded in the installed skill: `.claude/skills/loops-agents-open-for-business/SKILL.md` (Altana sponsor block, slug `altana`).

## Track 4 — Altana Smart Agentic Wallets: what the track requires

- **1st place ($750 + 25,000 Altana XP):** "Top-scoring agent working from an Altana wallet on Celo mainnet, under a session key a person grants and can revoke, with real use and a named user. Earns $750 plus 25,000 Altana XP, credited to the Altana wallet the team built with."
- **2nd place ($250 + 10,000 Altana XP):** "Runner-up, scored on the same criteria."
- **Product reviews (5,000 XP each, up to 10, one per team):** "Reviews must be specific, reproducible, and new, posted in the SDK - Bug Report channel of Altana's Telegram group by builders who set up an Altana wallet and onchain session key on Celo mainnet, each with its transaction hash. XP is credited to the Altana wallet the team built with. A use-case winner can also earn review XP."
- **Judging criteria (25% each):** Quality of execution (works on Celo mainnet end to end, repo clear, README reproducible); Clear value proposition (one or two sentences); Initial traction with tagged onchain activity (tagged txs + x402 payments to registered PayTo addresses, independent users, repeat use weighs more than one-off volume); A named user and a real job done (person/business, job, what it saves in time or money).
- Track tagline: "Agents that act from a non-custodial wallet, under limits the chain enforces." Website: https://altana.network/

## Grant / session-key flow (from Altana docs, via the knowledge graph)

Source: https://docs.altana.network/sdk/grant-session

- `grantSession({ wallet, signer: admin, permissions, expiry, chainId })` — the admin signer authorizes the session onchain; from then on the session can act on the wallet within its permissions, enforced onchain.
- It resolves once the wallet's account on that chain has authorized the key, with the transaction in `session.transactionHash`; it throws when the account did not authorize it.
- `status === 'granted'` only when every chain went through; `legs` says how each one went. A grant on several chains does not throw for a chain that failed.
- The session's public key is written to Keystore via the Controller, batched into the same userOp (register flag on by default). Registration is what makes the key's authority provable to anyone: third parties can verify it on-chain (`getKeys` / `isValidKey`, or the MCP `verify_authorization` tool).
- `client.quoteGrantSession` takes the same options and returns one line per leg plus the payers' balances, without signing or sending anything. On Celo the registration is part of the account line: its value is the registration fee, twice on a wallet's first grant.
- Session shape: call allowlist (or contract-function allowlist), spend cap / daily spend ceiling, expiry. A session that passes its cap or calls something off the list reverts before it executes; one transaction revokes it.
- `grantSession` and `revokeSession` return as soon as the Keystore write and the account legs are confirmed — that is when the session is usable (or stopped). L2 cache proofs keep running in the background.
- **Retry semantics (docs):** "The SDK can retry grantSession; when the first registry call lands, the retry reads KeyStore and sends only registerKey." And: "If your process stopped in the meantime, registerSessionKey registers what is missing and proves it into the cache."

## Relay failures (from Altana changelog, via the knowledge graph)

Source: https://docs.altana.network/changelog

- "Relay failures are AltanaErrors. Every failure the relay reports is thrown as an AltanaError: code to branch on (`insufficient_funds`, `quote_expired`, `session_expired`, `spend_limit_exceeded`, `call_not_permitted`, `relay_unreachable`, `chain_not_served`, `wallet_unknown_to_relay`, `price_unavailable`, `prices_stale`, `unknown`), message as one sentence a person can act on."
- "A wallet the relay has no record of says what to do. 'Invalid authorization item. Create a new wallet to continue.' (`wallet_unknown_to_relay`)."
- Our failure — `Invalid auth item nonce, expected 1, got 0` (mainnet; Sepolia: expected 6, then 10, got 0) — matches none of the named codes; it falls under `unknown`. The relay prepares auth-item nonce 0 while the Keystore expects the admin's current nonce (1 on mainnet). No doc retrieved names this exact error or a fix.
- Our SDK: `@altananetwork/sdk` 1.2.0 installed (package.json `^1.2.0`).

## Caspir state against these requirements (before the retry)

- Mainnet grant FAILED 2026-12-07 07:21 UTC, verbatim: `AltanaError unknown: Invalid auth item nonce, expected 1, got 0. Try again; the debug log has the whole failure.` 0 CELO spent. Record: `verification/altana-mainnet-grant.json` (backed up as `verification/altana-mainnet-grant-2026-12-07-0721.json` before this retry).
- Sepolia grant FAILED twice with the same kind: expected 6, then 10, got 0.
- No Altana session key is live on either chain; no grant tx hash; no revoke tx. The settled mainnet close ran by lender EOA.
- Session design (unchanged for the retry): admin = lender 0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78, session key = agent 0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17, cap = exactly 1 USDT/day, allowlist = settlement close + Textile LimitOrderReactor + USDT transfer/approve, expiry 24h.
- KNOWN LIMITATION (carried): the design's close() rule points at the dead-fork settlement 0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94, not the live mainnet settlement 0x8a7255018e7b707a7d49ce052bbc9a5b884f2930. A session-key close of the real settlement would need a fresh grant with the real settlement address. The retry tests whether the relay nonce bug is fixed, with the same terms as before.
- Product-review prerequisite is NOT met: it requires a builder who "set up an Altana wallet and onchain session key on Celo mainnet, each with its transaction hash" — we have neither a grant tx hash nor a session key yet. If the retry succeeds, that prerequisite is met and the relay-nonce bug becomes a reportable, reproducible review.

## Retry result — 2026-12-07 08:51:50 UTC (09:51 WAT)

- Fresh re-quote first (quote only, signs nothing): `complete=true`. Relay fee 1.430458933751249958 CELO; registration value 22.185448161179297748 CELO; total needed 23.615907094930547706 CELO. Lender balance 29.191353744497402272 CELO, sufficient. Record: `verification/altana-mainnet-quote.json` (overwritten by the re-quote).
- Grant retry, same admin (lender 0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78), same session key (agent 0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17), same terms (1 USDT/day cap, same allowlist, 24h expiry): **FAILED, same bug.**
- Verbatim error: `AltanaError unknown: Invalid auth item nonce, expected 7, got 0. Try again; the debug log has the whole failure.`
- The "expected" nonce moved 1 → 7 between the two mainnet attempts (07:21 UTC → 08:51 UTC); the relay still prepares nonce 0 every time. Sepolia showed the same pattern (expected 6, then 10, got 0). Each attempt appears to advance the expected nonce while the relay never advances its prepared nonce — the gap widens, it does not heal.
- 0 CELO spent: lender balance after the attempt is 29,191,353,744,497,402,272 wei — identical to the pre-attempt quote. No session key live, no grant tx hash, no keyId/keyHash. Record: `verification/altana-mainnet-grant.json` (overwritten by the retry; first attempt preserved as `verification/altana-mainnet-grant-2026-12-07-0721.json`).
- The Altana docs retrieved name no fix for this error, and the SDK retry semantics in the docs ("the retry reads KeyStore and sends only registerKey") do not describe this failure: nothing landed onchain for a retry to resume from.
- Conclusion: Altana cannot work now. The grant path is blocked by a relay-side nonce bug that is deterministic, reproducible on both chains, and getting worse (expected nonce climbs with each attempt). No further retry with the same wallet/terms is expected to succeed. The only untested path remains a fresh nonce-0 admin EOA — explicitly NOT attempted; it changes the wallet/trust story and needs Jason's decision.
- The bug itself is now a stronger product-review candidate (specific, reproducible, new, with three mainnet/Sepolia data points and verbatim errors) — but the review prerequisite (a live session key with its tx hash) is still unmet, so any XP remains Altana's judgement call, not an earned entitlement.
