---
title: Proofs and quotes
kicker: Guide
description: The proof reveals one fact and nothing else. The quote binds one deal to one proof. This page says exactly what each one proves — and what neither proves.
---

{{zkHeadline}}

{{zkProofLine}}

{{zkDocumentLine}}

Think of the document as a ghost: invisible on chain, present only as the proof it leaves behind.

## The 80% bound

The proof is a Groth16 proof — a zero-knowledge proof, a short mathematical object that convinces a verifier that a statement is true without revealing the private inputs behind it. The statement it proves here is one inequality:

**The advance is at most 80% of the face value.**

In the circuit's own arithmetic: `5 * advance <= 4 * face`. The proof is computed from the private invoice (face value, business, asset, the issuer's attestation) on the business's own device. What goes on chain is nine public signals and the proof itself — no face value, no invoice, no salary, no document of any kind.

The public signals, in order, are: tag, deal binding, issuer public key (x, y), business, asset, advance, quote high, quote low. The verifier contract checks the proof against those signals; a tampered signal fails verification.

:::warning
The proof is built from a fixture-only zkey — a proving key made by a single operator, not by a trusted setup ceremony. It proves the statement under that fixture only. The recorded mainnet run used this fixture at the 1 USDT size — a bounded demonstration, not a financing product. Do not use it for real financing.
:::

## The deal binding

A proof on its own is not tied to any deal. The binding ties one proof to one quote, so a proof made for one advance cannot be reused for a different one. It is a Poseidon hash — Poseidon is a hash function designed for use inside proofs — over three values:

`dealBinding = Poseidon(tag, quoteHi, quoteLo)`

- **tag** — the number that identifies one deal. It is itself a Poseidon hash of the issuer, the business, and the invoice id. Once a tag is financed, it can never be financed again.
- **quoteHi / quoteLo** — the high and low 128 bits of the quote's fingerprint (the keccak hash of the quote's terms). Together they are the whole fingerprint, split so the circuit can work with it.

The verifier contract constrains the binding: the proof only verifies if the binding in its signals equals `Poseidon(tag, quoteHi, quoteLo)` for the tag and quote the close is actually using. And `close()` checks separately that the quote's fingerprint matches the proof's signals — a quote that differs in any term (a different advance, a different recipient, a different deadline) produces a different fingerprint and the close reverts with `WrongQuoteHash`.

## EIP-712 quote and accept

EIP-712 is the standard way for a wallet to sign structured data so the signature can be checked on chain. Two signatures are involved, under the domain `InvoiceClose`, version `1`, on the chain the settlement lives on:

- **Quote.** The lender signs the terms: `amountIn` (how much goes in), `advance` (how much is paid out), `recipient`, `deadline`, and `nonce` (a one-use number). The fingerprint of those terms is the quote digest. `close()` recovers the signer and requires it to be the lender.
- **Accept.** The agent signs the acceptance: the quote digest plus the tag. `close()` recovers the signer and requires it to be the current delegate — the wallet the ERC-8004 registry currently names for this agentId.

Neither signature can be transplanted: the quote is bound to its terms, the acceptance is bound to the quote and the tag, and the tag is bound to the deal. Change any one of them and a different signature is needed.

## What the proof does NOT verify

This is the boundary that matters most. The proof verifies that **the attested document fits the bound**. It does not verify that a real invoice is valid or collectible, or that a payroll ledger is genuine. The attestation is the issuer's (or employer's) EdDSA-Poseidon signature over the committed document; the proof shows the signature is over the committed document and the bound holds. Whether the underlying document is real, collectible, or honest is the issuer's attestation — and the lender's judgement of the issuer — not something the mathematics can check.

The same boundary applies to the planned payroll document: the proof will show the run fits the budget, every employee clears the minimum, and the tax and benefits lines sum exactly to the transfers — it will not show that the ledger itself is genuine.

## Proving in the browser

The same proof runs client-side. snarkjs ships browser builds, and the project's proof uses exactly the calls those builds expose (`groth16.fullProve` and `groth16.verify`). Measured in Node against the same artifacts: proving takes about 3.1 seconds, verification 30–519 milliseconds, and the first load fetches about 9.7 MB of proving artifacts (wasm, zkey, verification key, snarkjs). The proving page itself has not been executed in a real browser — no headless browser exists on the build machine — so the DOM path (click, prove, verify in a browser) is not executed. See `verification/browser-proof.md`.

:::note
Client-side proving is the point of the privacy: the document is read locally in the page, the proof is computed locally, and only the proof leaves the device. Any implementation that uploads the document to a proving server defeats the pattern and must be refused.
:::
