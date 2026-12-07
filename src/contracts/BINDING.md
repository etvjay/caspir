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
  settlement contract `0xA21DDc…` (Task 3.2 fix-round-1 build)",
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
enforces, in order (fix round 1: every binding failure reverts with a
distinct error, so a revert proves the binding reason):

1. **Quote not expired:** `block.timestamp >= t.deadline` reverts
   `QuoteExpired`. Same semantics as the Sepolia source (deadline is
   exclusive: a close must land strictly before it). The check is
   before tag/nonce consumption, so an expired close consumes nothing.
2. **Tag and nonce unused:** `financed[tag]` reverts `TagAlreadyFinanced`;
   `usedQuote[t.nonce]` reverts `NonceAlreadyUsed` (Task 4.1, now with
   distinct reasons).
3. **Lender quote:** the EIP-712 `Quote` must recover to `lenderSigner`
   (Task 4.1), else `WrongLenderSignature`. The lender signature alone
   authorises nothing without the agent `Accept` below.
4. **Current delegate (fail-closed):** `currentDelegate()` reads the
   ERC-8004 agent wallet for the configured agentId **live** from the
   Identity Registry. When no delegate source is configured, or the
   registry read fails or returns zero, the delegate is `address(0)` and
   `close()` reverts `DelegateUnset` — there is no unbound close. The
   EIP-712 `Accept(quote, tag)` must recover to the delegate, else
   `AcceptNotCurrentDelegate`. An agent replacement via `setAgentWallet(agentId, newWallet, deadline, signature)` — the deployed ERC-8004 v2.0.0 registry's real form, with an EIP-712 `AgentWalletSet` signature from the NEW wallet and a 5-minute deadline window (Task 5.1) — rotates the delegate with no contract change; an `Accept` from the
   rotated-out agent reverts `AcceptNotCurrentDelegate`. The delegate
   source is configured per deployment by the governed lender via
   `setDelegateSource(registry, agentId)` — one-time and validated; see §5.
5. **Quote hash bound to the proof:** the proof's `quoteHi`/`quoteLo`
   signals must equal the hi/lo halves of the presented quote digest,
   else `WrongQuoteHash`; the remaining public signals must match the
   terms and the Groth16 verifier must accept the proof, else
   `InvalidProof`. See §4 for the `dealBinding` / Poseidon analysis.

Tests: `test/PerQuoteBinding.t.sol` (11 tests, forge, Anvil fork) and
`test/InvoiceCloseCelo.t.sol` (8 tests). The positive rotation control
(close succeeds after rotation with the current delegate's `Accept`)
proves the rotated-out revert is the binding reason, not a misconfigured
allowlist or delegate source — that control pair is the shape Task 5.1's
negative control needs.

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

## 5. Fail-closed when the delegate source is unset — read this before trusting a deployment

`currentDelegate()` returns `address(0)` when no delegate source is
configured, or when the registry read fails (unknown agentId, no code at
the registry address). `close()` then reverts `DelegateUnset`: there is
no unbound close. This is the fix-round-1 correction of the Task 3.2
fail-open: the original build skipped the `Accept` check when the
delegate was zero, so the binding held only on deployments where someone
remembered to configure the source, and any registry misconfiguration
silently degraded to the same unbound state. The review (Finding 1,
Critical) rejected that; the fail-closed rule makes the Accept binding a
property of `close()` itself.

The deployment procedure still matters, but as a liveness requirement
rather than a safety one:

- the fork deployment script (`src/contracts/Deployment.s.sol`) reverts
  without `AGENT_ID` and calls `setDelegateSource` with the real
  registry (`0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`) and the live
  agentId (`10310` on the current fork) immediately after deploying — a
  deployment with no source set can never settle, so forgetting the
  wiring is a visible deployment failure, not a silent unbound close;
- the deployment record (`src/contracts/DEPLOYMENT.md`) verifies
  `currentDelegate()` returns the agent wallet
  (`0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`);
- the Task 4.1 in-test deployments configure a source mechanically in
  `setUp`.

`setDelegateSource` is governed-only (the lender) and one-time: once
set, any further call reverts `DelegateSourceAlreadySet`, and the setter
rejects a no-code registry or agentId 0 (`InvalidDelegateSource`). The
one-time rule is what stops the governed lender — the same party that
signs quotes and calls `close()` — from re-pointing the delegate to an
address it controls and closing with an `Accept` it signed itself,
collapsing the two-party requirement to lender-only (review Finding 2,
Important). A legitimate re-registration under a new agentId is not a
reason to re-point: agent replacement changes the agent wallet inside
the ERC-8004 registry for the SAME agentId (`setAgentWallet(agentId, newWallet, deadline, signature)` + EIP-712 `AgentWalletSet` proof from the new wallet, see §4), which
`currentDelegate()` reads live — the registry + agentId pair the source
points at never changes. A deployment that genuinely needs a different
registry or agentId must be redeployed.

## 6. What this does NOT prove

- **Not a fully bound close.** These tests prove the guards; the
  recorded trace — a pre-replacement agent attempting a spend above the
  bound / outside the invoice hash, reverting for the binding reason,
  then the replacement agent closing with the same quote and proof —
  is Task 5.1's job. That negative control HAS passed (Task 5.1,
  replacement close tx `0x54c617eb…`, block 84700678; see
  `evidence/replacement.md`): the close is fully bound in the
  recorded-trace sense on the fork. It is still not a counted payout
  (test/dev recipient only) and not a live session close. (Corrected
  2026-12-07 01:45 WAT per final-branch review I-3.)
- **Not the session.** The Altana session is DESIGNED-ONLY (Task 3.1):
  no live grant exists, and the live grant/revoke paths are
  UNVERIFIED until a funded mainnet grant. Nothing here grants a
  session or claims one exists.
- **Not the payout.** The Textile conversion and the exact-advance
  cNGN payout are Task 4.2's job; the funding-model invariant (session
  key forwards only unspent USDT) is its acceptance gate.
- **Not a trusted setup.** The verifier is fixture-only; see
  `src/proof/DEPLOYMENT.md`.
