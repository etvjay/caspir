# Per-quote binding — why an allowlist alone cannot express it

Phase 3, Task 3.2. The invariant: `close()` settles **one** lender-signed
quote, accepted by **the current** agent delegate, and nothing else. The
Altana session (Task 3.1) cannot express this, and neither can any
allowlist. The checks live in `close()` itself
(`src/contracts/InvoiceCloseCelo.sol`); this note records why, and what
each check does and does not prove.

## 1. What an allowlist can and cannot say

An Altana `CallPermission` carries only `{to, signature}` (plus, for
spending, a per-token per-day cap). It can say:

- "the session key may call `close()` (selector `0x187ec212`) on the
  settlement contract `0x0c626F…` (Task 3.2 binding build)",
- "the session key may call the Textile LimitOrderReactor",
- "the session key may call `transfer`/`approve` on USDT, up to exactly
  the advance per day".

It cannot say:

- "`close()` **for quote Q**" — the allowlist sees a function selector,
  not the quote digest, the deadline, or the nonce inside the calldata;
- "`close()` accepted by **the current delegate**" — it cannot read the
  ERC-8004 registry, and it cannot know that the agent was replaced;
- "`close()` **before the quote deadline**" — it has no notion of the
  quote's expiry.

So a session key holding a valid session could call `close()` with a wrong
quote, an expired quote, or an `Accept` from a rotated-out agent, and the
allowlist would admit every one of those calls. The allowlist bounds
**where** the session can call, never **which quote** it may close. The
binding has to be enforced by the contract being called — that is what
Task 3.2 adds to `close()`. The session and the binding are complementary:
the session limits which keys may spend and how much; the binding limits
which quote and which delegate a close may settle.

## 2. The USDT-recipient gap (Task 3.1 finding, recorded here)

The same `{to, signature}` limitation means the allowlist cannot
constrain the **recipient** of a USDT `transfer` — only that the call
goes to the USDT contract with the `transfer` selector. USDT `transfer`
is in the allowlist because the close needs it to forward unspent USDT
to the settlement contract, so a session key could transfer USDT to
**any** recipient; only the spend cap (exactly the advance, per token
per day) bounds that misdirection. The cap, not the allowlist, is the
protection there. The binding checks in `close()` are what tie a close
to its quote — they do not fix the recipient gap, and they do not claim
to. The forwarding itself (session key forwards **only unspent** USDT
with the converted cNGN) is Task 4.2's acceptance gate; see
`src/contracts/FUNDING_MODEL.md`.

## 3. How `close()` enforces the binding

`close(quote, accept, proof)` — signature unchanged from Task 4.1 — now
enforces, in order:

1. **Quote not expired:** `block.timestamp >= t.deadline` reverts
   `Denied`. Same semantics as the Sepolia source (deadline is
   exclusive: a close must land strictly before it). The check is
   before tag/nonce consumption, so an expired close consumes nothing.
2. **Lender quote:** the EIP-712 `Quote` must recover to `lenderSigner`
   (Task 4.1, unchanged). The lender signature alone authorises nothing
   without the agent `Accept` below.
3. **Current delegate:** `currentDelegate()` reads the ERC-8004 agent
   wallet for the configured agentId **live** from the Identity Registry,
   and the EIP-712 `Accept(quote, tag)` must recover to it. An agent
   replacement via `setAgentWallet` rotates the delegate with no
   contract change; an `Accept` from the rotated-out agent reverts
   `Denied`. The delegate source is configured per deployment by the
   governed lender via `setDelegateSource(registry, agentId)`.
4. **Quote hash bound to the proof:** the proof's `quoteHi`/`quoteLo`
   signals must equal the hi/lo halves of the presented quote digest,
   and the Groth16 verifier must accept the proof. See §4 for the
   `dealBinding` / Poseidon analysis.
5. **Quote nonce unused:** `usedQuote[t.nonce]` reverts (Task 4.1,
   unchanged).

Tests: `test/PerQuoteBinding.t.sol` (6 tests, forge, Anvil fork). The
positive rotation control (close succeeds after rotation with the
current delegate's `Accept`) proves the rotated-out revert is the
binding reason, not a misconfigured allowlist or delegate source — that
control pair is the shape Task 5.1's negative control needs.

## 4. `dealBinding == Poseidon(tag, quoteHi, quoteLo)` — enforced without an on-chain Poseidon

The brief asked for `dealBinding == Poseidon(tag, quoteHi, quoteLo)` to
be enforced in `close()`, implemented as the Sepolia source does it.
What the Sepolia source actually does: **it does not compute Poseidon
on-chain anywhere.** Verified by grep over
`resources/scoped/repo/invoice-financing/`: Poseidon appears only in
`invoice.circom` (the circuit) and in the off-chain `proof.cjs` /
`credential.cjs` (circomlibjs). The Sepolia `InvoiceClose.close()`
enforces the binding exactly the way this contract does:

- the circuit constrains `dealBinding = Poseidon(tag, quoteHi, quoteLo)`
  (`invoice.circom`, `binding = Poseidon(3)` over `tag, quoteHi,
  quoteLo`), and `tag = Poseidon(issuerX, issuerY, invoiceId)`;
- `close()` calls the verifier with the presented public signals, so a
  proof verifies **only if** `signals[1]` equals
  `Poseidon(signals[0], signals[7], signals[8])`;
- `close()` additionally pins `signals[7]`/`signals[8]` to the hi/lo
  halves of the **presented** quote digest.

Chained together: a verifying proof plus matching hi/lo halves means
`signals[1] == Poseidon(tag, presented quote hi, presented quote lo)`.
A same-proof/different-quote close reverts at the hi/lo check; a proof
whose `dealBinding` signal was tampered with fails verification. Both
are pinned by tests (`testCloseRevertsForWrongQuoteHash`,
`testCloseRevertsForTamperedDealBinding`).

Recomputing Poseidon on-chain would add no binding power beyond the
verifier constraint — the verifier already proves the equality — and
would require vendoring a Poseidon implementation (or writing one, which
the brief rightly forbids: "do not invent a different hash"). So this
contract follows Sepolia: no on-chain Poseidon, the binding enforced
transitively through the verifier plus the hi/lo pinning. If a future
reviewer wants the recomputation anyway, the correct move is to vendor
the audited circomlib Poseidon contract and check
`signals[1] == poseidon(signals[0], signals[7], signals[8])` explicitly
— not to write a new one.

## 5. Fail-open when the delegate source is unset — read this before trusting a deployment

`currentDelegate()` returns `address(0)` when no delegate source is
configured, or when the registry read fails (unknown agentId, no code at
the registry address). `close()` then enforces **no** `Accept` binding.
That is deliberate, not an oversight, and it is the one place this
contract diverges from Sepolia (which fails closed: its `currentDelegate()`
returns `address(0)` when the ENS ownership checks fail, and `close()`
denies on `delegate == address(0)`).

Why the divergence: Sepolia always has its registry — the ENS
`InvoiceRegistry` and subregistry exist by construction, so "no
delegate" always means "misconfigured or revoked". Celo has no
equivalent always-present registry: the ERC-8004 registry address and
the agentId are deployment configuration, and the Task 4.1 in-test
deployments never configure them. Failing closed on unset would break
those tests, which the brief requires to pass unchanged. So unset means
unenforced, and the safety moves to the deployment procedure:

- the fork deployment script (`src/contracts/Deployment.s.sol`) calls
  `setDelegateSource` with the real registry
  (`0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`) and the live agentId
  (`10310` on the current fork) immediately after deploying;
- the deployment record (`src/contracts/DEPLOYMENT.md`) verifies
  `currentDelegate()` returns the agent wallet
  (`0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`);
- a deployment with no source set is an **unbound close** and must be
  treated as such — never as evidence of binding.

`setDelegateSource` is governed-only (the lender): the lender is
already trusted to sign quotes and call `close()`, and the delegate
source is deployment configuration, not per-close data. It may be
called again if the agent is re-registered under a new agentId; a mere
agent-wallet rotation needs no call, because `currentDelegate()` reads
the wallet live.

## 6. What this does NOT prove

- **Not a fully bound close.** These tests prove the guards; the
  recorded trace — a pre-replacement agent attempting a spend above the
  bound / outside the invoice hash, reverting for the binding reason,
  then the replacement agent closing with the same quote and proof —
  is Task 5.1's job. Do not present the close as fully bound until
  that negative control passes.
- **Not the session.** The Altana session is DESIGNED-ONLY (Task 3.1):
  no live grant exists, and the live grant/revoke paths are
  UNVERIFIED until a funded mainnet grant. Nothing here grants a
  session or claims one exists.
- **Not the payout.** The Textile conversion and the exact-advance
  cNGN payout are Task 4.2's job; the funding-model invariant (session
  key forwards only unspent USDT) is its acceptance gate.
- **Not a trusted setup.** The verifier is fixture-only; see
  `src/proof/DEPLOYMENT.md`.
