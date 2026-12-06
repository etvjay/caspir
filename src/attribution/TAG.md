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
