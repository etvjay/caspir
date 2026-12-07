# Job 2 — fork-only items on Celo Sepolia (recorded trace)

Celo Sepolia ONLY (chain 11142220, `https://celo-sepolia.drpc.org`).
Run 2026-12-07 ~07:12–07:15 WAT (ranAtUtc `2026-12-07T06:04:37Z` is the
script start in UTC; blocks 43339432–43339533). Script:
`scripts/job2-fork-only-sepolia.cjs`; raw record:
`verification/job2-fork-only-sepolia.json`. No Anvil, no fork, no mainnet
anything, no real funds. Filing hard stop 08:00 WAT.

**Verdict: PASS on items 1–4 as listed below; item 5 (funding-model gate)
is UNTESTABLE on Sepolia — all four wallets hold 0 Sepolia USDT, recorded
as the evidence.** Total Job 2 spend **0.03691254 Sepolia CELO** (cap 0.25).
The delegate was rotated out and back; final `currentDelegate()` is the
agent wallet `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`, verified on-chain.

## Honest limits (read first)

- **Not a closed loop, not real cNGN, not an independent payout.** The
  replacement close settles in the stand-in TNGN ("Sepolia Test Naira"),
  NOT real cNGN; the payout goes to RECIPIENT-DEV
  `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` (TEST/DEV only). The
  independent recipient is still TBD.
- **Not a session-key close.** The close was executed by the lender EOA
  (documented Altana fallback). The Altana session is BLOCKED on Sepolia
  and on mainnet, so no session key exists.
- **Fixture-only verifier.** The Groth16 verifier is built from a
  fixture-only zkey (single-operator setup), not a trusted setup — never
  use it for real financing.
- **Revert reasons** are surfaced by post-hoc `simulateContract` with
  identical args (receipts carry no reason string), labelled as such —
  same method as S2/S5.
- What this run proves on Sepolia is the replacement-agent close, the
  expired-quote branch, the governed-caller branch, and the tag-decode
  path — the fork-only items that Sepolia can test.

## Pre-flight (read-only, block 43339432)

| Check | Value |
|---|---|
| Chain | 11142220 |
| `currentDelegate()` before | agent wallet `0xfae2217e…` |
| Settlement TNGN before | 0 |
| Lender TNGN before | 98,536,537,491 raw |
| Recipient (RECIPIENT-DEV) TNGN before | 1,463,462,509 raw (S5 payout intact) |
| Lender / owner / agent Sepolia CELO before | 3.84186501 / 0.89370020 / 0.88808306 |
| Exporter Sepolia CELO before | 0 (needs none — signs the Accept off-chain only) |

## Item 1 — Replacement-agent close on Sepolia: PASS

AgentId **1252 UNCHANGED** throughout; only the agent wallet inside the
registry moved. Replacement wallet is the existing generated exporter key
`0x98CcB63d6d1aE2CF3571a4B6615FD207c39e24F1` (in `wallets/exporter.key`) —
no new key generated, no CELO sent to it. Run economics are the SAME 1 USDT
shape as S5: amountIn 1,000,000 raw (1 USDT), face 1,829,328,137 raw,
advance 1,463,462,509 raw, business 7, asset uint160(TNGN stand-in).

| Leg | Tx | Block | Gas | Cost (CELO) | Outcome |
|---|---|---|---|---|---|
| Rotation agent → exporter (`setAgentWallet`, agentId 1252; exporter signs `AgentWalletSet`, agent wallet sends) | `0x9d010f857e26a2ea812bcaf4f414b8fb2d5a61ff790251142eab8c24daef4b26` | 43339496 | 50,428 | 0.00252145 | success; `currentDelegate()` = exporter |
| Old-agent denial (Accept from rotated-out agent; fresh nonce `1796623483580`, fresh tag `16381591948866062039384965380769475951897609819105826320331724671936673208155`, quote `0x9c808aa15fc6b54ee175f9e342da6323eb81ed6bdc6fc76493d878bcf120dfe6`, proof verified on live verifier first, 6,005 ms) | `0xdac5635c8600490ee8a632a34fab9bade7283cbf5187f46d65c672e7493865a2` | 43339505 | 70,150 | 0.00350757 | reverted; `AcceptNotCurrentDelegate` (post-hoc simulation); tag/nonce unconsumed afterwards |
| Funding (lender → settlement, exactly the advance) | `0x272959d6f3aafff02fb1d25649e18dbdcf4c8eeed0cbf959003bae3eb8eee206` | 43339515 | 51,627 | 0.00258140 | success; settlement holds exactly 1,463,462,509 TNGN |
| Replacement close (lender EOA fallback; fresh nonce `1796623492395`, fresh tag `8797345289788735718295567746013367721376261172653620358956856818428899682717`, quote `0x6a6f64fc0ab6e5a03c090fe8a505f0b2009f29f17412516d1433aecabdf0cb59`, proof verified on live verifier first, 5,885 ms; Accept signed by the exporter as current delegate) | `0xa6014ef065aa306ea65ad4cf59545c326f0135065c9452a2937cbfdb1eafc2a7` | 43339517 | 396,873 | 0.01984405 | **success — SETTLED** |
| Rotate-back exporter → agent (MANDATORY; agent signs `AgentWalletSet`, agent wallet sends) | `0x05ab796e1e5db9b80549df986298801354fff343df07d88d2c98b34710b53940` | 43339519 | 50,428 | 0.00252145 | success; `currentDelegate()` = agent wallet, `getAgentWallet(1252)` = agent wallet — verified in-script |

Post-close verification (independent reads): recipient TNGN after
2,926,925,018 raw (before 1,463,462,509; delta exactly 1,463,462,509 =
the advance — i.e. S5 payout + this run's payout); settlement 0 TNGN /
0 USDT after; lender TNGN after 97,073,074,982 raw (before minus exactly
the advance); `financed(tag)` = true; `usedQuote(nonce)` = true.

## Item 2 — Expired-quote denial: PASS

Fresh tag/nonce/proof bound to a quote whose deadline is in the past
(deadline `1796619883`, i.e. now − 3600 s at build time; nonce
`1796623506442`, tag
`9430981548973809410667067657803817282150077098502014509664661465366842076264`,
quote `0x261ffe954e278ab0c456036c7b45bbd34b43dd4ef1989a7e31957675f34014ae`,
proof generated in 6,177 ms).

| Field | Value |
|---|---|
| Close tx | `0x25e49394b8b767531593dd3a17b031b292250ad9e17a3a68f8fd3d2fab1b144f` |
| Block | 43339529 |
| Gas used | 48,180 |
| Cost | 0.00240905 CELO |
| Status | reverted |
| Revert reason | `QuoteExpired` (post-hoc simulation) |
| Tag / nonce after | unconsumed (`financed` / `usedQuote` false) |
| Proof valid anyway? | **Yes** — the fresh proof verified on the live Sepolia verifier BEFORE the broadcast, so the revert is the expiry branch, not a bad proof. This matches `close()`'s check order: `QuoteExpired` fires before proof verification (`Denied` → `QuoteExpired` → tag/nonce → lender sig → delegate → `WrongQuoteHash` → `InvalidProof` → `PayoutFailed`). |

## Item 3 — Governed-caller denial (contract-level half): PASS

Same expired-quote args as item 2, re-sent with the sender = the agent
key `0xfae2217e…` (a non-governed address; it holds ~0.888 Sepolia CELO
for gas). `Denied` is the FIRST check in `close()`, so it fires before
the expiry/tag checks; reusing the args consumed no state (tag/nonce
re-verified unconsumed afterwards).

| Field | Value |
|---|---|
| Close tx | `0x8f473c597b50514330d378607c5c20ff5f53b6844b44805ba8d06224f9ff2d0f` |
| Block | 43339531 |
| Gas used | 48,180 |
| Cost | 0.00240905 CELO (paid from the agent wallet) |
| Status | reverted |
| Revert reason | `Denied` (post-hoc simulation) |
| Tag / nonce after | unconsumed |

**Altana session-allowlist half: still BLOCKED, not attempted.** No live
Altana session exists on any chain (Sepolia relay nonce refusal,
mainnet `insufficient_funds`), so there is no session key to call
out-of-allowlist with. Only the contract-level `Denied` (governed
caller) half is proven here.

## Item 4 — Tag decode on Sepolia: PASS

- S5 close tx `0x9b7511b4…` (input length 1,802 hex chars, read from the
  chain via `getTransaction`): **untagged** — `decodeAttributionTag`
  returns null. (An earlier `cast tx --json` read returned an empty
  input field; the viem read is authoritative and shows 1,802 chars
  with no ERC-8021 suffix.)
- Tagged probe tx sent (0 CELO self-send from the lender, tag suffix as
  the tx data — a decode-path probe, NOT a counted tx):

| Field | Value |
|---|---|
| Probe tx | `0x68ccbe7a15bd5ee907e7dabbe42c3b3917cb933a7995417a42e6292e565d59b7` |
| Block | 43339533 |
| Gas used | 22,368 |
| Cost | 0.00111852 CELO |
| Status | success |
| Decoded back from the chain | `celo_6da5a2dee2e2` (Schema 0, via `decodeAttributionTag` on the on-chain input) |

Provisional-tag warning (unchanged): `celo_6da5a2dee2e2` is the
provisional code from `codeFromRepo("etvjay/scoped-celo")`; the
Loops-assigned code at registration may differ, and txs tagged with the
provisional code are NOT credited until the Loops-assigned code is in
the suffix.

## Item 5 — Funding-model gate: UNTESTABLE on Sepolia (BLOCKED)

Sepolia USDT balances re-read in-script (and independently by `cast`
before the run):

| Wallet | Sepolia USDT |
|---|---|
| Lender `0x9Be6a6f6…` | 0 |
| Owner `0x32DBeA56…` | 0 |
| Agent `0xfae2217e…` | 0 |
| Taker `0xC964aDd6…` | 0 |

No wallet holds Sepolia USDT, so the gate (fund the settlement with a
small USDT excess alongside the TNGN advance; assert lender USDT gain =
amountIn − spent, contract USDT 0 after, recipient TNGN exactly the
advance) cannot be exercised on Sepolia. No USDT was invented, minted,
or faucet-claimed — no Sepolia USDT faucet exists. The gate stays
FORK-ONLY (fork test with direct funding) and the live-forwarding step
stays UNTESTED (no swap ran anywhere).

## Spend

| Leg | Cost (CELO) |
|---|---|
| Rotation agent → exporter | 0.00252145 |
| Old-agent denial | 0.00350757 |
| Funding | 0.00258140 |
| Replacement close | 0.01984405 |
| Rotate-back | 0.00252145 |
| Expired-quote denial | 0.00240905 |
| Governed-caller denial (agent wallet) | 0.00240905 |
| Tagged probe tx | 0.00111852 |
| **Total** | **0.03691254** (36,912,538,236,000,000 wei; cap 0.25) |

Balance-delta cross-check: lender CELO fell by the lender-paid legs;
agent CELO fell by exactly the governed-denial leg (0.00240905) plus
its rotation sends — the script asserts the cumulative receipt total
against the 0.25 CELO cap. Final delegate verified = agent wallet.

## What was deliberately NOT done

- **No fresh-fork items** ("absent"-via-revert path, re-point
  affordability gate): fork-specific; the Anvil fork is dead and was
  not restarted (per the coverage audit §4 — restarting risks the live
  Sepolia leg ~1 h before the filing hard stop).
- **No Altana session-allowlist / revocation test**: no live session
  on any chain; blocked both chains (see item 3).
- **No Textile swap / firm quote**: no Celo Sepolia corridor
  (mainnet-only); firm quote needs a funded taker + ~12 h
  proof-of-control (Jason-only).
- **No new key generated** for the replacement wallet: the existing
  exporter key was reused as instructed; it was not funded (0 CELO
  before and after — it only signs off-chain).
- **No mainnet anything, no signing for any agentId other than Sepolia
  1252** (orphan 1253 untouched), no Self scan or session re-init, no
  fresh Altana admin wallet, no filing/submission.
- **No second funded run of `tests/sepolia-run.test.cjs`**: the
  replacement close IS the second funded run; re-running S5 would spend
  another advance for no new evidence.

## Verdict

**The fork-only list that Sepolia can test is now CLOSED on Sepolia:**
replacement-agent close (5.1c), expired-quote denial (3.2b), tag decode
on a Sepolia tx (4.3b), and the contract-level governed-caller denial
(3.1c, contract half) are all proven with tx hashes above. Still open
and NOT closable on Sepolia: the funding-model gate (4.2c — no Sepolia
USDT anywhere), the Altana session-allowlist/revocation half (3.1c/d —
no live session), the Textile swap (4.2b — no Sepolia corridor), and the
two fresh-fork items (fork dead, restart skipped deliberately).
