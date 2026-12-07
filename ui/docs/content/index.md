---
title: What Caspir is
kicker: Docs
description: A business hands a job to an agent without handing over the document or more authority than the job needs. The agent proves one fact about the private document, acts under a key scoped to exactly one action, and the business is paid in local stablecoin.
---

{{zkHeadline}}

A business that gives a job to an agent has two bad choices. Hand over the private document and a broad wallet permission, and the agent sees everything and can spend beyond the job. Do the job by hand, and it is slow and does not scale — and the agent economy never starts.

{{productName}} splits the job three ways. The proof carries one fact about the document and nothing else. The session key carries permission for exactly one action, capped and expiring, enforced on chain. The settlement pays the exact agreed amount in local stablecoin and returns the excess. The business keeps the document; the chain checks the rest.

{{zkProofLine}}

Like a ghost: the document is invisible; only the proof appears.

{{zkDocumentLine}}

## The loop, in one paragraph

A business holds a private invoice. An agent computes a zero-knowledge proof — a short mathematical object that convinces a checker that one statement about the invoice is true, without revealing the invoice — that the advance the business wants is at most 80% of the invoice's face value. A lender signs a quote for that advance. The agent accepts the quote under a session key scoped to this one close. The settlement contract checks the proof, the quote, and that the caller is the current agent — and then pays the exact advance in local money to the recipient and returns any excess to the lender. If any check fails, the whole close is refused and nothing moves. Read the loop step by step in [the loop](page:guide/the-loop).

## Mainnet live

This build's recorded run is on **Celo mainnet** (chain 42220). On 2026-12-07 the loop ran end to end on mainnet at the 1 USDT size: ERC-8004 agentId 10324 registered, the Groth16 verifier and the settlement deployed, a Textile firm quote filled (1 USDT → 1,463,719,612 cNGN), and the close settled exactly the advance to the named, independent recipient Simeon Jude. The tag is operative, not provisional: `[celo_b836e07bbac8 (Loops-assigned), celo_b4f5e7ee7c29 (repo-derived from etvjay/caspir)]`. The [evidence](page:reference/evidence) page links every deployment and transaction to Celoscan, and [verify a run](page:guide/verify-a-run) walks through the mainnet close transaction by transaction. Nothing has been filed.

Two honest limits remain on mainnet. The Altana session key was not granted — the mainnet relay refused with `Invalid auth item nonce`, 0 CELO spent — so the close was executed by the lender's wallet, the documented fallback, not a session key. And the verifier still runs on a fixture-only zkey, not a trusted setup. The [limits](page:reference/limits) page states all of this in full.

## Sepolia rehearsal

Before mainnet, the same loop ran on **Celo Sepolia** (chain 11142220), the test network, as the rehearsal. The recorded Sepolia run settles in a stand-in token, not real cNGN — Textile has no Celo Sepolia corridor — and the payout went to a team-generated test address. Sepolia is where the binding denials, the replacement close, and the reverted-close behaviour were proven; mainnet is where the conversion and the independent payout ran.

## Where to go next

- [Quickstart](page:get-started/quickstart) — open the app, connect a wallet on Celo Sepolia, and get test CELO.
- [The loop](page:guide/the-loop) — the seven steps, in plain words, and what the chain checks, in order.
- [Proofs and quotes](page:guide/proofs-and-quotes) — the 80% bound, the deal binding, and what the proof does not verify.
- [Verify a run](page:guide/verify-a-run) — re-read the recorded mainnet run on Celoscan yourself, then the Sepolia rehearsal.
- [Evidence](page:reference/evidence) — deployments, transactions, and the per-leg status table, mainnet first.
- [Limits](page:reference/limits) — the six honest limits, and the funding-model note.
- [FAQ](page:reference/faq) — what happens when a close reverts, agent replacement, and what mainnet still needs.

:::note
The product is named {{productName}} — decided by Jason on 2026-12-07. The name lives in one constant (`PRODUCT_NAME` in `ui/shared/config.js`), so the docs, the app, and the landing all follow it. The repo, the files, and the ERC-8021 tag are not renamed.
:::

## The second document

The same pattern is planned for a second document: payroll compliance. A private payroll ledger for one pay period; the agent proves the run fits the approved budget, every employee clears the agreed minimum, and tax plus benefits lines sum exactly to the transfers — without seeing a salary. That document is specified, not built. The spec is `docs/superpowers/plans/2026-12-07-payroll-compliance-document.md` in the repo.
