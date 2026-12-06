# Attribution tags — one-line summary

- **Source repo:** https://github.com/celo-org/attribution-tags
- **Cloned:** 2026-12-06 22:09 WAT (shallow, depth 1) into `attribution-tags/` in this folder
- **Saved by:** Task B, Celo documentation resources pull

**What it is and where it goes:** an attribution tag is a short ERC-8021 code (`celo_` + 12 hex chars, derived from your hostname or GitHub repo, or a custom code) that your app appends as a suffix to the calldata of every transaction it sends — in the code that builds/sends transactions (frontend or agent backend, e.g. via the `@celo/attribution-tags` SDK's `withAttribution()` viem client extension), never in the smart contract — so Loops/Celo can identify the transaction as yours; the EVM discards the trailing bytes, so execution is unaffected, and it cannot be added retroactively.

**Details from the repo:**
- SDK published on npm as `@celo/attribution-tags`; wire format and derivation algorithm are stable; license MIT.
- Repo contents: `README.md` (overview), `BUILDERS.md` (app builders), `INDEXERS.md` (parsers/indexers/Dune models), `sdk/` (npm package source).
- For Textile FX: append your tag to `transactions.swap.data` before sending; if you use a Textile API key, leave `includeAttribution` off so your tag is the only one. x402 payments do not carry tags yet — register your PayTo address at sign-up instead.
- Tagging is open to everyone; which codes get credited on the attribution dashboard is resolved at the registry/indexer layer, not at the tagging step.
