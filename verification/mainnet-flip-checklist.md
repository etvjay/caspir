# Mainnet-flip checklist — Scoped-on-Celo

**CHECKLIST ONLY. Nothing in this file has been executed, and nothing
here authorises execution.** No mainnet broadcast, deployment, signing,
spending, or relay use has happened. Each item names its owner
(**Jason-only** = only Jason can do it; **build** = the agent/coordinator
can do it once the Jason-only inputs exist) and its current state
(**done / open / blocked**).

**Clock:** filing hard stop **08:00 WAT Mon 7 Dec**; Loops closes
**10:00 WAT** the same day. Nothing may be filed after 08:00 WAT.

**What the Sepolia run does NOT prove** (carry these into every
mainnet decision): the Sepolia run is not a closed loop, not a Textile
conversion, not real cNGN, not a session-key close, and not a
counted/independent payout. See `verification/sepolia-run.md` §"Honest
limits". The mainnet flip must close each of those gaps for real — this
checklist is the list of how.

## (a) Funding — run size 1 USDT

- [ ] **OPEN — Jason-only.** Fund the lender with **~30 CELO** on Celo
  mainnet: lender `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78`.
  (~30 CELO covers the Altana grant value ~22.76 CELO + close gas +
  margin; the exact grant value must be re-quoted at run time — see (e).)
- [ ] **OPEN — Jason-only.** Fund the taker with **1 USDT** on Celo
  mainnet: taker `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd`.
  Run size is 1 USDT: advance ≈ 1,463.46 cNGN, face ≈ 1,829.33 cNGN
  (at the live preview rate 1,463.462509 cNGN/USDT, fee 0.000199 USDT).
- [ ] **OPEN — build (after funding).** Verify both balances on mainnet
  by read-only RPC before any tx (lender CELO, taker USDT), and record
  the readback.

## (b) Independent recipient — named + consented

- [ ] **OPEN — Jason-only.** Name the independent recipient: outside
  the team, not funded by Jason, non-family. Record the name (or
  identifier) and the address.
- [ ] **OPEN — Jason-only.** Get that recipient's consent to receive
  the payout and to be named in the filing.
- [ ] **BLOCKED — build.** Set the settlement's payout to the
  independent recipient's address at mainnet deployment time.
  Blocked on the two items above. **RECIPIENT-DEV
  `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` does NOT count** — it is
  a team-generated TEST/DEV address; a payout to it does not satisfy
  the Loops independent-user rule and must never be presented as one.

## (c) Self Agent ID — linked-mode re-init + passport scan

- [ ] **OPEN — Jason-only.** Re-initialise the Self session in
  linked mode with Jason's human wallet address.
- [ ] **OPEN — Jason-only.** Jason scans his passport in the Self app
  (proof-of-human). **DO-NOT-SCAN-YET** until the linked-mode
  re-init above is done — the current session
  (`2f240d101fa4faf5465fa9495ab55172`, stage `handoff_opened`,
  expires 2026-12-07T23:24:08Z) must not be scanned as-is (Ruling 14).
- [ ] **OPEN — build (after the scan).** Record the completed Self
  proof (session, verification) in `src/identity/REGISTRATION.md`.

## (d) Mainnet ERC-8004 registration

- [ ] **OPEN — Jason-only.** Approve the mainnet registration tx +
  funds (explicit approval for that exact tx, per the plan).
- [ ] **OPEN — build (after approval).** Register the agent on the
  Celo mainnet ERC-8004 registry (`0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`)
  and record the new agentId + tx hash. **The Sepolia agentId 1252 does
  NOT carry over; the fork agentId 10310 is stale** (Anvil PID 1817 dead
  2026-12-07 ~05:05 WAT, Ruling 15). The mainnet agentId will be a new
  number — record it exactly and use it everywhere (delegate source,
  filing, tag).

## (e) Altana mainnet grant

- [ ] **BLOCKED — build (blocked on (a) funding).** Get the relay fee
  quote first (`quoteGrantSession` — nothing signed or sent), then
  attempt the mainnet grant with admin = lender key, session key =
  agent key, cap = exact advance, allowlist = settlement `close()` +
  Textile LimitOrderReactor + USDT transfer only, expiry 24h.
  The wallet needs **~22.76 CELO** for the grant (mainnet relay
  `insufficient_funds` refusal at 0 held). Note the Sepolia lesson:
  the Sepolia grant was refused for a different reason — relay
  auth-item nonce (`Invalid auth item nonce, expected 6, got 0`) —
  so a mainnet grant must be verified by its own attempt, not assumed
  from Sepolia.
- [ ] **OPEN — Jason-only (if the grant needs it).** If the mainnet
  grant fails on funds, Jason tops up the lender wallet; if it fails
  on a relay/SDK issue, raise it with Altana (testnet relay nonce
  problem is documented in `src/authority/SESSION.md`).
- [ ] **OPEN — build (after a successful grant).** Record the session
  (KeyStore registration, session key, cap, allowlist, expiry) and
  verify the close can be executed by the session key — a session-key
  close is still unverified anywhere.

## (f) Firm Textile quote + proof-of-control at run time

- [ ] **OPEN — Jason-only.** At run time, provide the taker wallet +
  proof-of-control signature for the firm Textile quote (~12h validity).
  The firm quote has a **60s TTL** — the quote, the swap, and the close
  must be sequenced inside it.
- [ ] **OPEN — build (at run time).** Get the firm quote for 1 USDT →
  cNGN, execute the swap via the session key through the Textile
  LimitOrderReactor (`0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`) into
  the settlement contract, then `close()` in the same flow.
  Indicative preview only so far (latest: 1 USDT → 1,463.462509 cNGN,
  fee 0.000199 USDT) — no firm quote has ever been obtained and no
  LimitOrderReactor swap has run anywhere.

## (g) Loops tag code

- [x] **DONE — build (2026-12-07).** Tag re-derived from the final entry repo name: repo code `celo_b4f5e7ee7c29` = codeFromRepo(`etvjay/caspir`), verified by recomputation (shasum + `src/attribution/tag.cjs`); recorded in `src/attribution/TAG.md` (commit `2ac4f0d`) and `src/attribution/tag.cjs` ERC8021_TAG. Old provisional `celo_6da5a2dee2e2` (from `etvjay/scoped-celo`) superseded for credit purposes.
- [x] **DONE — build (2026-12-07).** Loops-assigned code `celo_b836e07bbac8` (supplied by Jason from the event form) is in the flip suffix, assigned FIRST: `[celo_b836e07bbac8, celo_b4f5e7ee7c29]` — one multi-code Schema 0 suffix attached via viem `dataSuffix` in `src/attribution/tagged-client.cjs` (commit `2ac4f0d`); mainnet registration txs tagged with it (agentId 10324, commit `860e7ac`).
- [ ] **OPEN — build.** Verify a tagged tx decodes back to the tag before filing (fork probe only so far: tx `0x0f19c49c…`, block 84700605 — decodes to the superseded provisional; no decode of a mainnet tagged tx on file yet; `verification/mainnet-flip-run.md` does not exist yet).

## (h) Public entry repo

- [x] **DONE — Jason-only (2026-12-07).** Repo name decided: Caspir. (The `etvjay/tapeout` visibility decision is a separate item, still open.)
- [x] **DONE — build (2026-12-07).** Public entry repo created: https://github.com/etvjay/caspir (public); main pushed (HEAD `6a0c2bd`, flip commits `2ac4f0d`..`35f6ee6` go up with the tag-update push); code-from-repo derivation verified (repo code `celo_b4f5e7ee7c29`). GitHub Pages publishes the UI from the `gh-pages` branch — live at https://etvjay.github.io/caspir/ with real `/app` and `/docs` routes (publish tree built by `ui/scripts/build-publish.py`).

## (i) Demo video + Loops form

- [ ] **OPEN — Jason-only.** Record and upload the demo video
  (long pole — no video file exists in the workspace, only the script).
- [ ] **OPEN — Jason-only.** File the Loops form with the public repo
  URL, the video, and the mainnet tx hashes. Nothing filed after
  **08:00 WAT Mon 7 Dec**.

## (j) Filing clock

- [ ] **OPEN — Jason-only.** Filing hard stop: **08:00 WAT Mon 7 Dec**.
  Loops closes **10:00 WAT** the same day. If any item above is still
  open at 08:00 WAT, do NOT file an end-to-end claim — file only what
  the evidence proves, or do not file.

## (k) Pre-flight re-checks (before any mainnet close)

- [ ] **OPEN — build.** Immediately before the mainnet close, re-check
  by read-only RPC: delegate = current agent wallet for the NEW
  mainnet agentId (see (d)); settlement balances (converted cNGN ≥
  advance, USDT as expected); tag/nonce fresh and unconsumed
  (`financed(tag)` / `usedQuote(nonce)` false); firm quote still
  inside its 60s TTL; session key live and within cap/expiry (see (e)).
- [ ] **OPEN — build.** After the close, verify by independent read
  calls: recipient received exactly the advance in real cNGN;
  settlement ends 0 cNGN / expected USDT; tag + nonce consumed;
  `Financed` event carries the signed quote digest.
- [ ] **OPEN — build.** If the close reverts, STOP — record the revert
  reason and tx hash, do not retry with changed terms, and do not
  present the run as settled.

## Current state summary (at time of writing, 2026-12-07 ~06:30 WAT)

| # | Item | Owner | State |
|---|---|---|---|
| (a) | Funding (~30 CELO lender + 1 USDT taker) | Jason-only | open |
| (b) | Independent recipient named + consented | Jason-only | open |
| (c) | Self linked-mode re-init + scan | Jason-only | open (DO-NOT-SCAN-YET) |
| (d) | Mainnet ERC-8004 registration | Jason-only (approval) / build (tx) | open |
| (e) | Altana mainnet grant (~22.76 CELO) | build / Jason-only (top-up) | blocked (unfunded) |
| (f) | Firm Textile quote + proof-of-control | Jason-only / build | open |
| (g) | Loops tag code | build / Jason-only | done (decode check open) |
| (h) | Public entry repo | Jason-only / build | done |
| (i) | Demo video + Loops form | Jason-only | open |
| (j) | Filing clock (08:00 WAT hard stop) | Jason-only | open |
| (k) | Pre-flight re-checks before mainnet close | build | open |

**Done on Sepolia (does not carry over):** verifier, settlement,
per-quote binding, recorded run — see `verification/sepolia-run.md`.
**Note (2026-12-07 ~08:30 WAT):** rows (d)/(e) below are stale — the
mainnet registration LANDED (agentId 10324, commit `860e7ac`) and the
Altana grant was attempted and FAILED on the relay nonce bug
(commit `35f6ee6`, 0 CELO spent); the flip record owes the table
update. Rows (g)/(h) are current.
**Still Jason-only / still open:** independent recipient, Altana
session, trusted setup for the verifier, mainnet flip itself.
