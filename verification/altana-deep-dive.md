# Altana deep dive — how to make the session key work

Date: 2026-12-07 ~10:02 WAT. Read-only research + quotes. No grant attempt,
no wallet creation, no spending, no on-chain transaction. Loops event closed
10:00 WAT; this is post-event product work.

## The question

Jason challenged the closure of the session-key path: the relay bug is not
our fault, so is there another way in? Short answer: **yes, there is one
real lead — a self-delegation fix, documented by another Loops builder
(RigBase) who hit the exact same bug on the same track and chain. It is
untested for us and needs Jason's explicit yes (it is a mainnet transaction
from the lender) plus a small build. Everything else is either partial,
expensive to the story, or a support ticket.**

## 1. What the bug actually is (mechanism, now confirmed)

- The relay prepares the EIP-7702 authorization item for the admin EOA
  with nonce **0, unconditionally** — it assumes a fresh/counterfactual
  wallet. The admin EOA's real on-chain nonce has moved on, so the
  authorization is invalid. The error's "expected" value IS the real nonce:
  mainnet expected 1, then 7; Sepolia expected 6, then 10. The relay knows
  the right number and still prepares 0.
- Live reads 2026-12-07 ~10:01 WAT (Forno, read-only):
  - Lender EOA `0x9Be6…f96F78` mainnet nonce: **7**
  - Agent key `0xfae2…FaAA17` mainnet nonce: **2**
  - Celo KeyStore `0x83b30935…` `getKeys(lender)`: `[]` — admin key never
    registered. `getKeys(agent)`: `[]` — session key never registered.
  - KeyStoreController `0x47bA5fc2…` `getRegistrationFeeInWei()`:
    **10,086,141,701,818,551,521 wei ≈ 10.09 CELO per key**. First grant
    pays twice (admin + session) ≈ 20.17 CELO, +10% margin per the SDK's
    `registrationValueFor` ≈ 22.19 CELO, + relay fee 1.43 CELO ≈ **23.62
    CELO total** — matches the fresh quote
    (`verification/altana-mainnet-quote.json`, 23.6159 CELO).
- SDK 1.2.0 exposes no nonce override for `grantSession`, and its built-in
  `retryInvalidNonce` only matches `/InvalidNonce/i`, which "Invalid auth
  item nonce" does not match. The 1.1.0 changelog fix was for a different
  nonce bug (`InvalidNonce(InvalidNonce)`), not this one.
- The error string "Invalid auth item nonce" appears NOWHERE in Altana's
  docs, changelog, or errors page. The closest documented strings are
  `InvalidNonce(InvalidNonce)` (different bug, fixed 1.1.0) and the
  `wallet_unknown_to_relay` message "Invalid authorization item. Create a
  new wallet to continue." — a different code whose documented remedy is a
  new wallet.

## 2. The RigBase precedent — the lead (self-delegation fix)

Another Loops builder, **RigBase Payout** (Track 4, Celo mainnet, SDK
1.1.0, agentId 10076, tag `celo_f41eab517821`), hit the same wall and
documented the fix on its Loops page
(https://www.loops.house/explore-projects/rigbase-payout-61c81):

> "Lesson documented: the wallet's first tx must go through the relay,
> otherwise the 7702 auth nonce goes stale. We added a tagged
> self-delegation fix command."

Mechanism (inferred from the lesson + Porto semantics, NOT yet verified
for us): if the admin EOA's early transactions went outside the relay (as
ours did — 7 mainnet txs: funding, verifier, settlements, close), the
relay's prepared auth nonce (0) is stale. A **self-delegation** — the
admin EOA submits a direct EIP-7702 transaction delegating itself to the
account implementation, signed with its CURRENT nonce (7) — puts the
delegation onchain. Once the account is already delegated, the relay's
next grant attempt no longer needs to prepare a fresh authorization item
(or reads the correct account nonce), and the grant can proceed.

What is still missing to build it:
- The Porto/Altana account-implementation (delegation target) address for
  Celo mainnet. It is NOT in the SDK config (`config.js` has no
  account-implementation address) and the docs publish account-stack
  addresses for testnets only. RigBase's repo was not locatable via web
  search (its Loops page carries no repo link in the fetched text).
- The exact command: build a type-4 (EIP-7702) transaction with viem
  (`signAuthorization` with the lender key, current nonce 7, delegation
  to the account implementation), tag it with `celo_b836e07bbac8`, submit
  from the lender. Cost: gas for one direct tx only (small; exact figure
  needs the built tx — no quote was taken because building it is the
  implementation step).
- Verification after: retry the grant (same terms, ~23.62 CELO if it
  succeeds). The self-delegation tx itself is the test of the mechanism;
  the grant retry is the proof.

Needs Jason's explicit yes: the self-delegation IS a mainnet transaction
from the lender (signing + spending gas), and it changes the wallet's
on-chain state (delegates the EOA to the account implementation). It does
NOT change wallet identity (same lender EOA, same wallet address).

## 3. What the Loops CLI knowledge graph returned (3 queries, 96 credits left)

`loops knowledge query --event agents-open-for-business --sponsor altana`
(credits: 100 → 96; used 4 total including the earlier sponsor-docs pull).
Saved raw output: `/tmp/altana-knowledge.txt` (ephemeral; key chunks below).

- **Errors doc** (`docs.altana.network/sdk/errors`): "A wallet's operations
  running into each other. The relay picks an intent's nonce by reading
  the account's nonce onchain and remembers nothing between requests…"
  (account/userOp nonce — NOT the 7702 auth-item nonce; the auth-item
  nonce is undocumented). Relay status 300–499 = pre-inclusion rejection.
  `wallet_unknown_to_relay`: "Invalid authorization item. Create a new
  wallet to continue."
- **Changelog**: "The two calls now go as two sequential intents… They do
  not need to be atomic — the direct (no-relay) registry path has always
  sent one transaction per call — and if the first lands and the second
  fails, a retry of grantSession reads KeyStore, finds the admin key, and
  sends only registerKey." "A signed request can be delivered by a sender
  other than the relay, and on Ethereum one was: the session key's
  registration landed, delivered by another sender earlier in the same
  block…" (Celo mainnet, 2026-11-16). "When the relay reports a
  registration as not done, the SDK now reads the KeyStore; if the key is
  there, the registry leg is CONFIRMED."
- **Entities**: `registerKey` = "Keystore write that registers a session";
  `registerSessionKey` = "registers a session key later, particularly
  after a grant made with `register: false`"; `keystore_encode_register_key`
  = "returns the unsigned call registering a root or session key; a session
  key can carry an expiry timestamp"; "The SDK never calls the Keystore
  directly; all Keystore writes are batched into the same userOp as the
  actual call."
- **Support channel**: the graph returned no Telegram/Discord/email. The
  bounty text's channel (Telegram SDK – Bug Report) was not confirmed by
  any retrieved doc (see §6).

## 4. What the Altana docs say (direct read, docs.altana.network)

Full subagent read: grant-session, keystore, errors, changelog, networks,
setup, SDK reference, hypersigner MCP, llms.txt; plus altana.network home
+ architecture, docs.celo.org/build/agents/altana, npm metadata.

- **No documented path to a working session key avoids the relay.** The
  grant has two legs; only the registry leg has a relay-free encoding.
- **Registry leg** (KeyStore registration): relay-free encoding exists via
  the Hypersigner KeyStore MCP (`keystore_encode_register_key` returns an
  unsigned call; `keystore_registration_quote` reads the fee). "It is not
  a wallet. It reads the KeyStore and returns unsigned calls; the user's
  own wallet or SDK signs and sends them." Programmatic equivalents:
  `buildRegisterCall`, `buildRevokeCall`, `deriveKeyId`,
  `readIsValidKey` from `"@altananetwork/hypersigner-keystore-mcp/keystore"`.
- **Account leg** (authorizing the session on the wallet's smart account):
  always "through its relay" per the grant-session doc. No direct-call
  ABI, no nonce override, no direct mode. Registration alone does NOT
  make a session usable: "nothing in `execute` reads the Keystore or the
  cache" — execution checks the account's own authorization state. A key
  registered via Hypersigner but never authorized on the account would
  show valid in `isValidKey` yet fail every `execute`.
- `registerKey` ABI is NEVER published in the docs (no signature,
  parameter list, or key-type enum). Key id = keccak256 of the SEC1
  public key. Fee paid in native token, live from
  `getRegistrationFeeInWei()`; first grant pays twice.
- `register: false` does NOT dodge the failure: the failure is in
  preparing the 7702 authorization for the account leg, which happens
  before/without registration.
- **No self-hosted relay documented.** `createClient` accepts a `relayUrl`
  override, but there is no second relay to point at.
- **1.2.0 is latest** (npm, published 2026-11-23). No fix for the
  auth-item nonce error in 1.2.0 (ERC-8021 tags, x402 caps, misc fixes
  only). 1.1.0 fixed the different `InvalidNonce(InvalidNonce)` bug.
- **No Telegram, Discord, or support email named anywhere in Altana's
  docs.** GitHub issues (`altananetwork/altana-sdk`) are the de-facto bug
  channel (changelog cites issues #53–#164 throughout). Only published
  contact: `founders@altana.network` (privacy page, not presented as a
  bug channel).

## 5. What the installed SDK source says (1.2.0, read-only)

- `registerSessionKey` (lazy registration after `grantSession({
  register: false })`): on Celo (local registry, NOT cached) it STILL
  submits via the relay (`submitCalls(relayClient, …)`). The direct
  `submitRegistryCalls` path applies only to cached-registry networks
  (Base Sepolia — KeyStore lives on another chain). Celo keeps its
  KeyStore locally; `keyStoreCacheOf` throws for it. So the SDK's own
  lazy-registration path does NOT bypass the relay on Celo.
- `buildFirstActionPrepend` reads `getKeys(wallet)` — empty means not
  registered (confirmed empty onchain, §1).
- `registrationValueFor` = quoted fee + 10% margin
  (`REGISTRATION_FEE_MARGIN_PERCENT = 110n`); the controller refunds
  excess to msg.sender.
- Account provisioning goes through the relay: `provisionAccount` →
  `prepareUpgradeAccount` (relay prepares) → admin signs digests →
  `upgradeAccount`. The delegation target is inside the relay's
  preparation, not exposed in SDK config.
- `grantSession` userOp (relay-built) contains: `initialRegisterKey`
  (first write) + `registerKey` (session) + the account authorization,
  batched in one userOp on chains with their own KeyStore (BNB, Ethereum,
  Celo) — "so the registration and the authorization land atomically."

## 6. Fresh nonce-0 admin EOA — assessed concretely (NOT created)

Why it would likely work: the relay prepares auth-item nonce 0, so a
brand-new EOA (nonce 0) matches its assumption. This is also the docs'
own remedy for the neighbouring `wallet_unknown_to_relay` code ("Create a
new wallet to continue") — for a different error, so treat as an untested
workaround, not a fix.

Exact steps if Jason approves it:
1. Generate a fresh EOA offline (new lender/admin identity). Fund it with
   ~24 CELO (grant ~23.62 + gas) from the current lender or an exchange.
2. The wallet address CHANGES: Porto-style, wallet address = admin EOA
   address. The new wallet is a different wallet from the current lender
   `0x9Be6…`.
3. Grant a session from the new admin (same agent session key
   `0xfae2…`, same cap/allowlist/expiry — but the allowlist must name the
   LIVE settlement of the deal being closed; see §7).
4. The ERC-8004 agent identity is UNAFFECTED (agent key unchanged,
   agentId 10324 stays). The x402 PayTo and the settled deal-1 record are
   unaffected.
5. The old lender keeps its 29.19 CELO; moving funds to the new admin is
   extra transactions (and extra nonces on the old wallet — irrelevant,
   it is abandoned as admin).

Trust-story changes: the "lender" becomes a new EOA with no history; the
story "the lender funded and governed the first deal" splits across two
identities. The new admin must be funded and its key held to the same
standard (chmod 600, never committed). Cost: ~24 CELO funding + the grant
itself (~23.62 CELO, mostly registration fees, spent not recoverable).
This is the most expensive path in story terms, not in CELO terms.

## 7. The close() rule blocker (applies to EVERY live-session path)

`src/authority/SESSION.md` and `scripts/grant-altana-mainnet.cjs` both
record it: the session design's `close()` allowlist rule points at the
dead-fork settlement `0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94`, NOT the
live mainnet settlement `0x8a725501…`. Deal 1 is already closed (lender
EOA, financed, nonce consumed) — no session can close it. A session-key
close only makes sense for a NEW deal (Simeon's real invoice): deploy a
new settlement for deal 2, then grant with the allowlist naming THAT
settlement. Any grant built from the current design files without this
change grants a session that cannot close the live deal. Files to change
when a live grant is attempted: `src/authority/altana.cjs` (allowlist
settlement address), `src/authority/SESSION.md` (design table),
`scripts/grant-altana-mainnet.cjs` (known-limitation note), plus a fresh
grant per deal.

## 8. Support / bug-report channel

- **GitHub issues — `altananetwork/altana-sdk`** (de-facto channel;
  changelog cites issues throughout). A report needs: SDK 1.2.0, chain
  Celo 42220 (+ Sepolia 11142220), admin address, the relay's exact error
  with expected-vs-got nonces, `AltanaError` fields, and the reproduction
  (first grant for an admin EOA whose on-chain nonce already advanced).
- **Email — `founders@altana.network`** (only published contact address;
  not presented as a bug channel).
- **"Altana builders channel" — unverified, no link in Altana docs.**
  CapRail (another Loops project,
  https://www.loops.house/explore-projects/caprail-f36ad) records sending
  "EIP-7702 re-provisioning (Invalid auth item nonce) & Celo Mainnet
  feeToken feedback to the Altana builders channel" at SDK 1.1.0 — so the
  team has had this exact bug since the 1.1.0 era and 1.2.0 contains no
  fix. Worth asking the team (or CapRail's author) for the channel link
  rather than assuming a Telegram handle.
- **Can the relay team fix it server-side? Yes, and only they can**: the
  relay prepares the authorization item and its nonce; the SDK supplies
  neither and exposes no override. The fix is for the relay to read the
  admin EOA's actual on-chain nonce when preparing the auth item for an
  already-used EOA instead of assuming 0.
- **Product-review XP**: still needs a live session key + its tx hash, so
  a bug report alone earns nothing. Post the report anyway — free, and
  the only route to a real fix.

## 9. Ranked paths

### 1. Self-delegation fix (RigBase precedent) — RECOMMENDED next step
- What: admin EOA submits a direct EIP-7702 tx delegating itself to the
  account implementation, signed with its current nonce (7), tagged with
  `celo_b836e07bbac8`; then retry the grant with the same terms.
- Cost: gas for one direct tx (small) + grant ~23.62 CELO if it succeeds.
- Evidence: another Loops builder on the same track/chain/SDK family hit
  the identical failure mode and fixed it this way; the lesson is
  published on their Loops page.
- Missing before building: the Porto/Altana account-implementation address
  for Celo mainnet (not in SDK config or docs; RigBase repo not found via
  search — ask RigBase/CapRail or find it in Porto's deployment).
- Needs Jason's explicit yes: it is a mainnet transaction from the lender
  (sign + gas) that changes the wallet's on-chain state. Same wallet
  identity — no new EOA, no re-funding.
- Open risk: the mechanism (relay skips the auth item once delegated) is
  inferred, not verified for us. The self-delegation tx itself is the
  cheap test; the grant retry is the proof. If it fails, we are out only
  the delegation gas.

### 2. Fresh nonce-0 admin EOA — likely works, highest story cost
- What: new EOA (nonce 0) as admin; fund ~24 CELO; grant from it (§6).
- Cost: ~24 CELO funding + ~23.62 CELO grant. New wallet identity, old
  lender's 29.19 CELO stranded unless moved; trust story splits.
- Needs Jason's explicit yes: new wallet + funding + identity change.
- Use when: self-delegation fails or the implementation address cannot
  be found.

### 3. Direct Keystore registration (Hypersigner encode / hand-built registerKey) — partial only
- What: encode `initialRegisterKey` + `registerKey` and send as plain
  transactions from the admin EOA, bypassing the relay for the registry
  leg only.
- Cost: ~20.17 CELO fees + gas.
- Why it does not solve the problem: registration is visibility, not
  power. The account-authorization leg has no documented direct path, and
  `execute` still goes through the relay. A registered-but-unauthorized
  key shows valid in `isValidKey` yet fails every `execute`.
- Use only as a complement AFTER the account leg works.

### 4. Bug report to Altana (GitHub issue + email + builders channel) — do regardless
- What: file an issue on `altananetwork/altana-sdk` with verbatim errors
  and reproduction; email `founders@altana.network`; ask for the builders
  channel link.
- Cost: $0. Only the relay team can fix the prepared nonce server-side.
- Earns nothing on its own (product-review XP needs a live session key +
  tx hash). Draft the issue text for Jason; filing from his GitHub needs
  his go-ahead.

### 5. grantSession with `register: false` — does NOT help
- The failure is in preparing the 7702 authorization for the account leg,
  which happens before/without registration. Ruled out by the docs.

## 10. Recommended next step

Ask Jason for a yes on path 1 (self-delegation fix) as the next move:
build the tagged self-delegation command (needs the account-implementation
address — first try to get it from RigBase/CapRail or Porto's Celo
deployment), run it from the lender, then retry the grant. Attach it to
deal 2 (Simeon's real invoice): deploy the new settlement first, then
grant with the allowlist naming it — otherwise the session cannot close
anything live. In parallel (no approval needed beyond the draft), prepare
the GitHub issue text for path 4 and have Jason approve posting it.

## Sources

- Loops CLI knowledge graph, sponsor `altana` (3 queries; credits 99→96):
  `docs.altana.network/sdk/errors`, `/changelog`, `/sdk/grant-session`.
  Raw output: `/tmp/altana-knowledge.txt` (ephemeral).
- docs.altana.network (grant-session, keystore, errors, changelog,
  networks, hypersigner MCP, llms.txt); altana.network; docs.celo.org.
- Installed SDK 1.2.0 source: `node_modules/@altananetwork/sdk/dist/`
  (`client.d.ts`, `registerSessionKey.js`, `internal/keystore.js`,
  `internal/cachedRegistry.js`, `internal/relay.js`, `config.js`).
- RigBase Payout, Loops House:
  https://www.loops.house/explore-projects/rigbase-payout-61c81
- CapRail, Loops House:
  https://www.loops.house/explore-projects/caprail-f36ad
- Live reads (Forno, 2026-12-07 ~10:01 WAT): lender nonce 7, agent nonce
  2, KeyStore `getKeys` empty for both, `getRegistrationFeeInWei()` =
  10,086,141,701,818,551,521 wei.
- Prior records: `verification/altana-sponsor-docs.md`,
  `verification/altana-mainnet-quote.json`,
  `verification/altana-mainnet-grant.json`,
  `verification/altana-session-closed.md` (commit dfdb341 — the closure
  this dive reopens as a question, not as a reversal: same-terms retry
  stays futile; the paths above are different moves, not repeats).
