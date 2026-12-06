# Attribution tags (ERC-8021) — digest + cross-check

Sources: https://github.com/celo-org/attribution-tags — local clone
`resources/loops/attribution-tags/` (shallow, 2026-12-06 22:09 WAT),
`BUILDERS.md` read 2026-12-06 23:48 WAT; `src/attribution/TAG.md`
(provisional tag derivation, verified 2026-12-06 23:32 WAT);
`resources/loops/page.md` (Loops FAQ).

## What the repo says

ERC-8021: append a small attribution suffix to a transaction's calldata. The
suffix is invisible to the contract (the EVM discards trailing bytes), so it
never changes execution — it just makes the transaction identifiable as coming
from your app. SDK: `@celo/attribution-tags` (npm), wraps `ox/erc8021`.

Exports (`BUILDERS.md`):

```ts
toDataSuffix(code | [codes])               // → encoded suffix (Hex)
withAttribution(code | [codes])            // → viem wallet-client extension that tags every tx
codeFromHostname(hostname)                 // → "celo_" + 12 hex chars, derived from a hostname
codeFromRepo("owner/repo")                 // → "celo_" + 12 hex chars, derived from a GitHub repo
fromDataSuffix(data)                       // → { codes, schemaId } | null
verifyTx({ client, hash })                 // → { codes, schemaId } | null
```

Code format: `celo_` + 12 lowercase hex chars, derived as
`sha256("<owner>/<repo>" trimmed, lowercased).hex.slice(0, 12)` (repo) or the
same over a hostname (lowercased, leading `www.` stripped; subdomains stay
distinct). Verified example in BUILDERS.md:
`printf "%s" "mondeto.app" | shasum -a 256 | cut -c1-12` → `b057492a5aa5`.

Placement: in the code that builds/sends transactions (frontend or agent
backend, e.g. via `withAttribution()`), **never in the smart contract**. "It
cannot be added later, so set it up before your first transaction."
(Loops FAQ.) For Textile FX: "append your tag to `transactions.swap.data`
before you send it; if you use a Textile API key, leave `includeAttribution`
off so your tag is the only one." x402 payments do not carry tags yet —
register the PayTo address at sign-up instead. (Loops FAQ.)

## The assigned-code warning (read this before filing)

BUILDERS.md: "If a program assigned you a code, it must be in the suffix.
Hackathons and cohort programs (e.g. Celo Builders hackathon registration,
Proof of Ship onboarding) assign your code when you register — often derived
from something other than your hostname, such as your GitHub repository.
Leaderboards and reward programs only credit the assigned code: a code you
self-derive with `codeFromHostname` is a *different* value and will silently
never be credited on its own, even though the transactions look correctly
tagged on-chain."

"You don't have to drop your own code — ERC-8021 suffixes carry multiple
codes. Pass an array that includes the assigned one:
`toDataSuffix(['your_own_code', 'celo_assigned1234'])`."

And: "Tagging is open to everyone; which codes get *credited* on the
attribution dashboard is resolved at the registry/indexer layer, not at the
tagging step."

## Cross-check against the provisional tag

- Provisional tag in `src/attribution/TAG.md`: `celo_6da5a2dee2e2`, derived
  from candidate entry repo `etvjay/scoped-celo` via `codeFromRepo`.
  Recomputed in this pass (see verification below): **matches**.
  (`etvjay/scoped` would give `celo_b2fc9edefae9`.)
- Derivation method confirmed against BUILDERS.md's own worked example
  (`gigahierz/trading-bot-updown` → `7b3c251337be`, matches BUILDERS.md).
- **Status remains PROVISIONAL.** The Loops page (`resources/loops/page.md`)
  does NOT state that Loops assigns a code at registration — it only says
  "add your attribution tag". No assigned code has been found in any Loops
  material fetched. BUT per the BUILDERS.md warning above, **if registration
  assigns a code, that assigned code must be added to the suffix (multi-code
  suffix) or the transactions will not be credited** — this must be checked
  at registration time (Jason-only) and the tag re-derived from the actual
  public entry repo. A code derived from the wrong repo name tags transactions
  that credit nobody, and nothing on-chain tells you.
- No per-team code needs requesting from the organiser based on current
  evidence — tagging is self-serve — with the caveat above: check at
  registration whether a code was assigned.

## Verification (this pass, 2026-12-06 23:48 WAT)

```bash
printf "%s" "etvjay/scoped-celo" | shasum -a 256 | cut -c1-12
# → 6da5a2dee2e2  (matches TAG.md — confirmed)
```
