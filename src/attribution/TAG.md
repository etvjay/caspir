# ERC-8021 attribution tag

## Provisional tag: `celo_6da5a2dee2e2`

Derived from the candidate entry repo `etvjay/scoped-celo` using the
attribution-tags repo's `codeFromRepo("owner/repo")` derivation:

```text
code = "celo_" + sha256("<owner>/<repo>" trimmed, lowercased).hex.slice(0, 12)
```

## Derivation (verified 2026-12-06 23:32 WAT)

```bash
printf "%s" "gigahierz/trading-bot-updown" | shasum -a 256 | cut -c1-12
# → 7b3c251337be  (matches BUILDERS.md — derivation method confirmed)

printf "%s" "etvjay/scoped-celo" | shasum -a 256 | cut -c1-12
# → 6da5a2dee2e2  → tag celo_6da5a2dee2e2

printf "%s" "etvjay/scoped" | shasum -a 256 | cut -c1-12
# → b2fc9edefae9  → tag celo_b2fc9edefae9 (if the entry reuses the scoped repo)
```

## Status: PROVISIONAL

The tag is self-serve — no organiser-issued code is needed (see
`resources/loops/attribution-tags/BUILDERS.md`: "Tagging is open to
everyone; which codes get *credited* on the attribution dashboard is
resolved at the registry/indexer layer"). The final code MUST be
re-derived from the actual public repo used for the Loops entry once
Jason creates it. A code derived from the wrong repo name tags
transactions that credit nobody, and nothing on-chain tells you.

## Loops-assigned code (Jason, 2026-12-07) — OPERATIVE for the flip

- Assigned code: `celo_b836e07bbac8` — supplied by Jason from the event
  form. This is the code Loops credits; it MUST be in every mainnet
  tx's suffix (BUILDERS.md: "If a program assigned you a code, it must
  be in the suffix").
- Repo-derived code: `celo_b4f5e7ee7c29` = codeFromRepo(`etvjay/caspir`),
  verified by recomputation 2026-12-07 (same computation reproduces
  `celo_6da5a2dee2e2` for `etvjay/scoped-celo`). The public repo
  `etvjay/caspir` exists (git ls-remote HEAD `6a0c2bd`, 2026-12-07).
- Flip suffix (see `src/attribution/tagged-client.cjs`): ONE multi-code
  Schema 0 suffix, assigned code FIRST, repo code second:
  `[celo_b836e07bbac8, celo_b4f5e7ee7c29]` — attached once, where the
  wallet client is built (viem `dataSuffix` on `createWalletClient`),
  so every mainnet send through that client is tagged. Exception: the
  Altana grant is relay-submitted and may not carry the suffix —
  recorded in `verification/mainnet-flip-run.md`.
- The provisional `celo_6da5a2dee2e2` (from `etvjay/scoped-celo`) is
  superseded for credit purposes. Do NOT file with it alone.
