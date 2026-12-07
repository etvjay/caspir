---
title: The loop
kicker: Guide
description: Seven steps from a private document to a paid advance — and the eight checks the chain runs, in order, before a single token moves.
---

{{zkHeadline}}

That is the whole idea. A business proves a fact about a document it never shows, an agent acts with permission scoped to one job, and the chain checks the proof, the permission, and the payout before anything moves.

## The seven steps

:::steps
1. **Private document.** The business holds an invoice: a face value, a business, an asset, and the issuer's attestation (a signature) that the invoice is real. The invoice never leaves the business.
2. **Groth16 proof.** A zero-knowledge proof is computed — on the business's own device — that the advance is at most 80% of the invoice's face value. {{zkProofLine}} {{zkDocumentLine}}
3. **Lender-signed quote.** The lender signs a quote: how much goes in, how much is advanced, who gets paid, and a deadline. The signature follows EIP-712, the standard way for a wallet to sign structured data so the signature can be checked on chain.
4. **Agent accept.** The agent — the current delegate, recorded in the ERC-8004 registry — signs its acceptance of the quote. ERC-8004 is the on-chain registry where an agent's identity (an agentId) and its current wallet are recorded.
5. **Fund.** The converted local money is placed in the settlement contract, exactly the advance.
6. **Close.** The agent (or, as a fallback, the lender's wallet) calls `close()` on the settlement contract. The contract runs its checks, in order — see below. If every check passes, it pays the exact advance to the recipient and returns any excess to the lender, in the same transaction.
7. **Verify.** Anyone can re-read the run on the explorer: the close transaction, the payout, and the two markers the contract leaves behind. See [verify a run](page:guide/verify-a-run).
:::

## What the chain checks, in order

`close()` checks eight things, in order. A close that fails any check reverts — the transaction fails, nothing moves, and the tag and nonce stay unconsumed, so the run can be retried. The checks, as written in `src/contracts/InvoiceCloseCelo.sol`:

1. **The caller and the terms are allowed.** The caller must be the governed lender, the recipient must be the configured payout address, and the advance and input must be non-zero and within the configured maximum. Otherwise `Denied`.
2. **The quote has not expired.** The current time must be before the quote's deadline. Otherwise `QuoteExpired`.
3. **The tag has not been financed.** A tag is the number that identifies one deal. Once a tag is financed it can never be financed again. Otherwise `TagAlreadyFinanced`.
4. **The nonce has not been used.** A nonce is a one-use number inside the quote. Once used it can never be reused. Otherwise `NonceAlreadyUsed`.
5. **The lender's signature is genuine.** The quote must recover to the lender's signing key. Otherwise `WrongLenderSignature`.
6. **The agent is the current delegate.** The acceptance must recover to the delegate the registry currently names for this agentId. A rotated-out agent is denied here. If no delegate is configured at all, the close fails closed. Otherwise `AcceptNotCurrentDelegate` (or `DelegateUnset`).
7. **The quote matches the proof.** The quote's fingerprint must equal the fingerprint the proof carries. Otherwise `WrongQuoteHash`.
8. **The proof verifies, and the money is there.** The issuer, business, asset, and advance in the proof must match the settlement's configuration, the Groth16 proof must verify against the verifier contract, and the settlement must hold at least the advance in converted money. Otherwise `InvalidProof` (or `PayoutFailed` if the balance is short).

Only then does the contract consume the tag and nonce, pay the exact advance, return the excess, and emit a `Financed` event carrying the quote's fingerprint.

:::note
The order matters. The expiry, tag, and nonce checks run before the proof is verified, so an expired quote fails fast without spending proof-verification work — and a failed close never consumes the tag or nonce, which is what makes a retry possible.
:::

## Who does what

| Step | Who acts | What they sign or send |
| --- | --- | --- |
| Private document | Business (the invoice issuer) | The attestation: an EdDSA-Poseidon signature over the invoice |
| Proof | Business's device | Nothing leaves the device except the proof |
| Quote | Lender | The EIP-712 quote |
| Accept | Agent (current delegate) | The EIP-712 acceptance |
| Fund | Lender | The converted advance, into the settlement |
| Close | Agent, or the lender's wallet as fallback | The `close()` call |
| Verify | Anyone | Read-only checks on the explorer |

## Replacing the agent

The business can replace the agent without changing the quote or the proof. The replacement is a real ERC-8004 rotation (`setAgentWallet`): the registry names the new wallet, the old agent's acceptance is denied at check 6, and the new agent closes with the same quote and proof. That is the recorded replacement run on Sepolia — see [verify a run](page:guide/verify-a-run#the-replacement-close). On mainnet this control has not been re-run: agentId 10324 still names the agent wallet as delegate, and the recorded mainnet close used that delegate.
