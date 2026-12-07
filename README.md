# Caspir

Private documents. Public proof. Paid in local money.

A business hands a job to an agent without handing over the document or
more authority than the job needs. The agent proves one fact about the
private document with a zero-knowledge proof, acts under a session key
scoped to exactly one action, and the business is paid in local
stablecoin. The chain checks the proof, the permission, and the payout —
and the document never leaves the business.

> Prove the fact, not the file. Scope the key, not the wallet. Pay in
> the money people spend.

**Chain:** Celo mainnet (chain 42220). **No site, no UI, no playground:**
this repo is CLI/scripts + contracts/verifier + tests only. What runs
here runs on a local Anvil fork of Celo mainnet; nothing has run on
mainnet, and the evidence ledger is `evidence/LEDGER.md`. **Replay:**
re-run the recorded fork run with `npm test` (see "Verify it yourself");
every tx hash below is an Anvil-fork tx except the Celo Sepolia txs in
the leg table (agentId `1252`).

**Status: labelled partial port, fork-only. Nothing here is a mainnet
claim, nothing has been filed, and no end-to-end loop is claimed.**

## Roadmap: one pattern, more documents, still checkable

Today the pattern is proved on one document (an invoice) on a local
fork. The plan, in order, all of it planned and none of it built
(except where the status says otherwise):

1. **Second document: payroll compliance.** A private payroll ledger
   for one pay period; the agent proves the run fits the approved
   budget, every employee clears the agreed minimum, and tax +
   benefits lines sum exactly to the transfers — without seeing a
   salary. Spec written in
   `docs/superpowers/plans/2026-12-07-payroll-compliance-document.md`;
   not built.
2. **Funded mainnet run.** Altana live session grant, Textile firm
   quote + swap, tagged payout to a named, consented, independent
   recipient. Blocked on Jason-only funding and recipient (see
   "Funding the funded run").
3. **Sepolia legs + mainnet ERC-8004 registration.** Sepolia legs
   LANDED 2026-12-07 (agentId `1252`, verifier, settlement, binding,
   recorded run — see the leg table; the run is stand-in TNGN to
   RECIPIENT-DEV, not a closed loop); mainnet registration still not
   done — the fork agentId 10310 is not a mainnet registration.
4. **A real name.** This project will NOT be called Scoped; no new
   name has been picked. Renaming re-derives the ERC-8021 tag (see
   "A note on names and history").

### Start here

The start-here guide is this README plus `SUBMISSION.md` (what is
claimed and what is not) and `evidence/LEDGER.md` (every leg with the
tx hash or test run that proves it). Commands that check this project,
what each one proves, and what it skips are in "Verify it yourself".

Everything that runs on a chain runs on the Anvil fork. Amounts on the
fork are fixtures: the recorded close pays 160,000,000 cNGN (160 cNGN
at 6 decimals) against a 200,000,000 face. What stays private is the
document itself — invoice face value, and (planned) individual
salaries. What is public is the proof, the cap, the totals, and the tx
hashes.

**The fastest way to judge this project needs no keys and no wallet.**
Run `bash scripts/verify-environment.sh`, then `npm test` (48 pass, 1
skip) and `forge test --fork-url http://127.0.0.1:8545`
(19/19). The fork must be up; see "Install and run".

---

## The problem

A business that gives a job to an agent has two bad choices. If it
hands over the private document and a broad wallet permission, the
agent sees everything and can spend beyond the job. If it does the job
by hand, it is slow and does not scale — and the agent economy never
starts.

Scoped-on-Celo splits the job three ways. The proof carries one fact
about the document and nothing else. The session key carries
permission for exactly one action, capped and expiring, enforced
on-chain. The settlement pays the exact agreed amount in local
stablecoin and returns the excess. The business keeps the document;
the chain checks the rest. A settlement that fails any check is
refused and nothing moves.

## How it works

```
flowchart LR
    Document["Private document<br/>invoice or payroll ledger<br/>business keeps it"] --> Proof["Proof: one fact<br/>advance ≤ 80% of face<br/>or payroll fits cap + minimum"]
    Lender["Lender / employer"] --> Quote["Signed quote<br/>EIP-712, bound to the proof"]
    Business["Business"] --> Delegate["Current delegate<br/>the agent that may accept"]
    Proof --> Close["Settlement<br/>close()"]
    Quote --> Close
    Delegate --> Close
    Close -->|Checks pass| Payout["Exact advance in cNGN<br/>to the recipient"]
    Close -->|Checks pass| Excess["Excess USDT back<br/>to the lender"]
    Close -->|Old agent attempts to accept| Denied["Denied: no payout"]
```

Before the settlement pays, `close()` checks five things, in order.
A close that fails any check reverts and nothing moves.

```
flowchart LR
    Close["Agent calls close()"] --> Proof2["Proof verifies<br/>Groth16, 80% bound"]
    Proof2 --> Binding["Binding matches<br/>dealBinding = Poseidon(tag, quoteHi, quoteLo)"]
    Binding --> Delegate2["Caller is the current delegate<br/>not a rotated-out agent"]
    Delegate2 --> Funds["Converted cNGN covers<br/>the exact advance"]
    Funds --> Paid["Pays exact cNGN<br/>returns excess USDT"]
    Proof2 -->|any check fails| Refused["Refused, nothing moves"]
    Binding -->|any check fails| Refused
    Delegate2 -->|any check fails| Refused
    Funds -->|any check fails| Refused
```

The business can replace the agent without changing the quote or the
proof: the replacement is a real ERC-8004 `setAgentWallet` rotation,
the old agent's acceptance is denied, and the new agent closes with
the same quote and proof. That control is the recorded run in "One
full loop".

The proof does not verify that a real invoice is valid or
collectible, or that a payroll ledger is genuine. It verifies that
the attested document fits the bound. The attestation is the issuer's
(or employer's) EdDSA-Poseidon signature; the proof shows the
signature is over the committed document and the bound holds.

## What it can do

| Document | What the agent does | Where it has run |
| --- | --- | --- |
| Invoice financing | Proves the advance is at most 80% of the attested face value, accepts under a lender-signed quote, pays the exact cNGN advance and returns excess USDT, refuses a rotated-out agent | Anvil fork of Celo mainnet |
| Payroll compliance | Proves the pay run fits the approved budget, every employee clears the agreed minimum, and tax + benefits lines sum exactly to the transfers — without seeing a salary | Spec only, not built |

Definitions used in this repo: **LANDED** = executed on the Anvil
fork or on Celo Sepolia with a tx hash (or a passing test run behind
it). **PARTIAL** =
part of the leg is landed, part is blocked. **PROVISIONAL** = derived
and probed on the fork, not credited until the entry repo exists.
**DESIGNED-ONLY** = designed and unit-tested, never granted or
executed live. **BLOCKED** = cannot proceed without something outside
the build (funds, a Jason-only step, or a missing market). **STARTED**
= a session exists but the human step has not happened.

| Leg | Status | Evidence |
| --- | --- | --- |
| Groth16 verifier (80% proof) | LANDED (fork + Sepolia) | Fork: `0x7Cf4be31f546c04787886358b9486ca3d62B9acf`, create tx `0x5e4f3f204692f2435895bffe4f11cbe292c5e6ceab9c112ea259f99000b98120` (block 84700586); `tests/proof.test.cjs` (3/3); `src/proof/DEPLOYMENT.md`. Sepolia: `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486`, create tx `0x63cff26fa7e9ca92030db04ed679474bcd8a66ce5353c3cf961ac94d02e8e063` (block 43333399, gas 506,019, 0.02530095 CELO); real 80% proof verifies live, tampered signals fail; fixture-only zkey; `tests/sepolia-deploy.test.cjs` (4/4); `verification/sepolia-run.md` |
| ERC-8004 identity | LANDED (fork + Sepolia) | Fork: agentId `10310`, register tx `0x8c09b151352052a275d952fffa65cc267e0e2a1ec78aa924ff2b89b9b16182c4` (block 84700584) — STALE, Anvil PID 1817 dead 2026-12-07 ~05:05 WAT (Ruling 15). Sepolia: agentId `1252`, register tx `0xef06faff0c3b9d4669ac58d6889685159ad6ab08263ac9314859a49aebeb0db4` (block 43332109), setAgentURI tx `0xa7cfc30f6eb16f02c5a8d6f84035e22b58772bb703568b4cbc50a117b642885b` (block 43332111), total 0.04882 CELO; `tests/identity.test.cjs` (Sepolia 2/2); `src/identity/REGISTRATION.md`, `verification/sepolia-registration.md`. Orphan agentId `1253` (unintended S4 mint) left alone per Ruling 20 — never the run's agentId. |
| Self Agent ID | STARTED (scan Jason-only) | Session `2f240d101fa4faf5465fa9495ab55172`, stage `handoff_opened`, expires 2026-12-07T23:24:08Z; passport scan DO-NOT-SCAN-YET (Ruling 14); `src/identity/REGISTRATION.md` |
| Settlement (InvoiceCloseCelo) | LANDED (Sepolia) | `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C`, create tx `0xe6dc69217ec0b465dc76131f150ed9e69773ae4364749718eae9f53caa9498af` (block 43333939, gas 1,089,336 — the fork figure), setDelegateSource tx `0xc5b13fe5fe9c6db3462ad79df66897eb20094682daeaf52229a104d1cee7090e` (block 43333940); delegate = registry `0x8004A818BFB912233c491871b3d84c89A494BD9e` + agentId `1252`; config = real Sepolia USDT `0xd077A400968890Eacc75cdc901F0356c943e4fDb` + TNGN stand-in `0x3D9B49d4730eB8882c793d7750187B74eE26fb88` ("Sepolia Test Naira", NOT cNGN); contract unchanged, byte-identical to the fork build; `tests/sepolia-deploy.test.cjs` (4/4); `verification/sepolia-run.md` |
| Per-quote binding | LANDED (Sepolia) | Denials (a) advance 170M vs proof-bound 160M → `WrongQuoteHash`, (b) fresh nonce → `WrongQuoteHash`, (c) rotated-out agent Accept → `AcceptNotCurrentDelegate` — each a broadcast reverted tx on Sepolia (S2: `0x955080d2…`, `0x88d7005f…`, `0x97b44e73…`; re-run 7/7 in S4); correct-close probe passes binding, reverts only at the empty payout; `tests/sepolia-binding.test.cjs` (7/7); `verification/sepolia-binding.md` |
| Altana session | DESIGNED-ONLY (live grant BLOCKED) | Mainnet relay refused: `insufficient_funds`, needs ~22.76 CELO, has 0 — no tx sent. Sepolia testnet relay refused deterministically before any tx: `Invalid auth item nonce, expected 6, got 0` (S3; expected 10 on the S4 re-run) — NOT a funding refusal, the quote says the wallet can pay; design tested `tests/authority.test.cjs` (8/8); Sepolia attempt `tests/sepolia-altana.test.cjs` (3/3, records the BLOCKED outcome); `src/authority/SESSION.md`, `verification/sepolia-altana.md` |
| Textile payout (USDT→cNGN) | PARTIAL | Live RFQ preview 100 USDT → 146,355.108009 cNGN (read-only, no tx); latest 1 USDT preview → 1,463.462509 cNGN, fee 0.000199 USDT; fork close-side settlement tx `0x66c229505b3efe6cc0f8231b9b9f2813ecaf31dede52ce12e9c83e4566f6d364` (block 84700592); firm quote BLOCKED; NO Celo Sepolia corridor — firm quote + swap NOT RUNNABLE on Sepolia (mainnet-only); `tests/payout.test.cjs` (11/11); `src/payout/PAYOUT.md` |
| Recorded Sepolia run | LANDED (Sepolia, stand-in, TEST/DEV only) | Funding `0x32da1af9e93f81cd2452b19cd207582ec52fd5c5b3b2c0fff4a000bbfe93fdce` (block 43336157): lender → settlement exactly 1,463,462,509 raw TNGN. Close `0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701` (block 43336158, gas 413,973, status 1, sender lender EOA — documented Altana fallback, NOT a session-key close): RECIPIENT-DEV received exactly 1,463,462,509 raw TNGN; settlement ends 0 TNGN / 0 USDT; tag + nonce consumed. NOT real cNGN, NOT a Textile conversion, NOT a counted/independent payout. `tests/sepolia-run.test.cjs` (5/5); `verification/sepolia-run-trace.md`, `verification/sepolia-run.md` |
| Attribution tag (ERC-8021) | OPERATIVE | Suffix `[celo_b836e07bbac8 (Loops-assigned), celo_b4f5e7ee7c29 (repo-derived from etvjay/caspir)]`; fork probe tx `0x0f19c49c015d17add223eea9395f96373a832d18d3261deaf07c86f19d33fc1c` (block 84700605) decodes to the superseded provisional `celo_6da5a2dee2e2`; mainnet registration txs tagged with the assigned code (agentId 10324); `tests/attribution.test.cjs` (7/7); `src/attribution/TAG.md` |
| Replacement control | LANDED (fork) | Denials reverted for binding reasons; replacement close tx `0x54c617ebc6c21fcc7a54f09f7d583270d3d94ae2590a944528f8647f9cb197dc` (block 84700678), exactly 160,000,000 cNGN to RECIPIENT-DEV (TEST/DEV ONLY); `tests/replacement.test.cjs` (7/7); `evidence/replacement.md` |
| Uniswap settlement | BLOCKED (by design) | No USDT/cNGN pool; USDT/USDC pools zero liquidity — every quote reverts. Control only: 1 WCELO → 48,212 raw USDC, 0.1 CELO → 4,829 raw USDC; `tests/control-uniswap.test.cjs` (3/3); `src/payout/CONTROL.md` |

## The paper trail

A run leaves two records. The chain holds the public one, and the
business holds the private one. A proof and a deal binding recorded
with the close tie them together, so each side can be checked
against the other.

- **Signed quote.** The lender signs the exact advance, recipient,
  and deadline (EIP-712). If any of them differs from the proof, the
  close refuses the whole run with `WrongQuoteHash`.
- **The proof.** A Groth16 proof that the advance is at most 80% of
  the attested face value. The invoice itself never appears on chain.
- **The close.** The settlement verifies proof + binding + current
  delegate, pays the exact cNGN advance, and returns excess USDT to
  the lender in the same flow. The fork close pays 160,000,000 cNGN
  and returns 25,000,000 USDT; contract USDT is 0 afterwards.
- **The replacement trace.** Denials (a) advance above the bound,
  (b) quote outside the proof hash, (c) rotated-out agent — each a
  broadcast reverted tx, each wrong in exactly one way — then the
  replacement agent closes with the same quote and proof. See
  `evidence/replacement.md`.
- **The auditor pack (planned).** For payroll, the employer chooses
  which ledger lines to open and signs that request with the employer
  key. The auditor verifies those lines against the ledger
  commitment and the chain, and sees no other employee. An accountant
  can be given totals with no names or addresses.

Run the recorded trace's checks on your machine, with no keys:

```bash
npm test   # full suite; the replacement test re-runs the trace on the fork
```

The same flow ran on the Anvil fork in the recorded run below. The
limits are plain: the fork is ephemeral (a restart loses deployments
and registrations), and no Textile swap has run anywhere, so the fork
run proves the close side given converted balances, not the swap.

## The contracts on the fork

| Contract | What it is | Deployed code |
| --- | --- | --- |
| `Groth16Verifier` `0x7Cf4be31f546c04787886358b9486ca3d62B9acf` | The verifier every claim here is about. Proves the 80% bound. | 2,095 bytes, create tx `0x5e4f3f20…`, block 84700586, Anvil PID 1817 |
| `InvoiceCloseCelo` `0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94` | The bound settlement. Verifies proof + binding + delegate, pays exact cNGN, returns excess USDT. | 3,659 bytes, create tx `0x36fb0452…`, block 84700590 |
| ERC-8004 Identity Registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` | Celo mainnet deployment (forked). agentId 10310 registered on it. | 130 bytes (proxy); implementation resolved via EIP-1967 |
| Textile LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` | The FX reactor the session key would call. No swap has run against it. | 6,888 bytes |
| SelfAgentRegistry `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` | Self Agent ID registry. Session started, scan not done. | 135 bytes (proxy) |

Code hashes are not recorded in this repo; verify deployed code with
`eth_getCode` against the addresses above (see
`verification/task1-verification.md` for the read-only commands). The
source is in `src/proof/Groth16Verifier.sol` (generated by snarkjs
0.7.6, GPL-3.0 notice retained) and
`src/contracts/InvoiceCloseCelo.sol`.

**What has actually run**, each with a recorded run you can check:

| Stage | Evidence |
| --- | --- |
| Groth16 proof verifies on the fork; tampered signals rejected | `tests/proof.test.cjs` (3/3) |
| ERC-8004 agentId 10310 registered on the fork | Register tx `0x8c09b151…` (block 84700584) |
| Fork close-side settlement pays exact 160,000,000 cNGN + 25,000,000 USDT excess | Close tx `0x66c22950…` (block 84700592) |
| Replacement control: three denials, rotation, replacement close | `evidence/replacement.md` |
| Textile RFQ preview prices 100 USDT → 146,355.108009 cNGN | Read-only API response, `src/payout/PAYOUT.md` |
| Uniswap control quotes work (CELO→USDC) | `tests/control-uniswap.test.cjs` (3/3) |

A redeployed verifier at `0x9c65f85425c619A6cB6D29fF8d57ef696323d188`
(create tx `0xed38885b…`, block 84695562) is on the dead Anvil PID
3367 — it has no code on the current fork and must not be used. Do
not cite it as the deployed verifier.

## One full loop

The run in `evidence/replacement.md` is a complete invoice-financing
loop on the Anvil fork. First, the agent registered as ERC-8004
agentId 10310. Second, the lender signed a quote for a 160,000,000
cNGN advance against a 200,000,000 face, and a Groth16 proof bound
the advance to the quote. Third, three denials were recorded, each a
broadcast reverted tx: an advance above the bound (170,000,000 vs the
160,000,000 bound, `WrongQuoteHash`, tx `0x9a479581…`, block 84700674);
a quote outside the proof hash (`WrongQuoteHash`, tx `0x1dba9a31…`,
block 84700675); and, after a real ERC-8004 rotation, the
rotated-out agent's acceptance (`AcceptNotCurrentDelegate`, tx
`0x94cd48d2…`, block 84700677). Fourth, the replacement agent closed
with the same quote and proof in tx `0x54c617eb…` (block 84700678):
exactly 160,000,000 cNGN to RECIPIENT-DEV (TEST/DEV ONLY) and
25,000,000 USDT excess to the lender, contract USDT 0. Fifth, the
delegate was rotated back (tx `0x3c945f89…`, block 84700679).

The payout went to a team-generated test address, not an independent
recipient. That is the loop as recorded — and the limit of what is
claimed.

## Funding the funded run

All Jason-only. No faucet tokens were ever received or used — fork
runs used Anvil's built-in test accounts, and the hackathon faucets
(CELO 0.25/claim, code `PM2M4C`; USDT 0.10/claim, code `QXO4ND`)
remain unclaimed because their pages drip only to a browser-connected
wallet.

| What | Amount | To | Evidence |
| --- | --- | --- | --- |
| Altana session grant (KeyStore registration) | ~22.76 CELO (relay quote, varies 22.73–22.76; ≈ $1.11 at ~$0.0486/CELO) | Lender wallet `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` | Relay refusal `insufficient_funds`, 2026-12-07 00:56 WAT, `src/authority/SESSION.md` |
| Gas buffer across registrations, deployments, swaps, and payouts | ~7 CELO | Same lender wallet | Estimate, not a quote |
| **Recommended total to send** | **~30 CELO (≈ $1.46)** | **Lender wallet above** | 23 for Altana + ~7 buffer |
| Advance funds (USDT for the Textile conversion) — **RUN SIZE 1 USDT** (Jason's yes 2026-12-07 04:36 WAT) | **1 USDT → ~1,463.46 cNGN** at the live 04:35 WAT preview (1,463.462509 cNGN/USDT, fee 0.000199 USDT); 100 USDT preview → ~146,355 cNGN retained as historical evidence | Taker wallet `0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd` | Live RFQ preview, `src/payout/PAYOUT.md` |

The taker also needs CELO for gas on the firm-quote and swap txs,
and the firm quote needs a ~12h proof-of-control signature at run
time. Amounts above are the build's own figures; the Altana relay
re-quotes at grant time, so the exact CELO figure moves.

## Verify it yourself

You need Node.js 24 and Foundry (cast/anvil/forge, `~/.foundry/bin`).

```bash
bash scripts/verify-environment.sh        # 40 checks: toolchain, RPC, 12 on-chain addresses
npm test                                  # 48 pass / 0 fail / 1 skipped (Altana live-grant probe)
forge test --fork-url http://127.0.0.1:8545   # contract suite, 19/19 (needs the Anvil fork up)
```

The environment check exited 0 on the last full run (2026-12-07
~02:30 WAT). The 1 skip is the pre-existing Altana live-grant probe
(`ALTANA_LIVE_PROBE=1`), which needs a funded mainnet wallet. The
fork is ephemeral: a restart loses deployments and registrations, so
re-running the suite re-deploys and re-registers (and rewrites
`evidence/replacement.md` with the new run — the ledger pins the
reviewed run, blocks 84700674–84700679, and must not be "fixed" to
match a regenerated file).

- The test suites include checks that this README and `SUBMISSION.md`
  agree with the ledger (`tests/submission.test.cjs` enforces that
  every submission claim traces to ledger evidence).
- Proving runs client-side too: snarkjs ships browser builds, and the
  same `fullProve`/`verify` calls run in a browser in ~3.1 s for
  proving on this machine (see `verification/browser-proof.md`). The
  page there is evidence tooling, local only — the DOM path has not
  been executed (no headless browser on this machine), and the setup
  is fixture-only.
- Every claim has an entry in `evidence/LEDGER.md` with the command
  or tx hash that reproduces it, and every BLOCKED / UNVERIFIED item
  is listed there with its exact reason.

## Install and run

```bash
git clone <the entry repo, once Jason creates it>   # no remote yet; working tree is local-only
cd scoped-celo
npm ci
bash scripts/verify-environment.sh
anvil --fork-url https://forno.celo.org --chain-id 42220 --host 127.0.0.1 --port 8545
npm test
```

There is no remote yet and no public repo; the working tree is local
only (`HEAD 9b1dee8`). The entry repo determines the final ERC-8021
tag code — see `src/attribution/TAG.md`. `docs/DEPLOYMENTS.md` does
not exist; deployment records live in `src/proof/DEPLOYMENT.md`,
`src/contracts/DEPLOYMENT.md`, and `src/identity/REGISTRATION.md`.

## Documentation

| Topic | Document |
| --- | --- |
| The implementation plan (Phases 0–5) | `docs/superpowers/plans/2026-12-06-scoped-celo-unified.md` |
| The second document: payroll compliance (spec only) | `docs/superpowers/plans/2026-12-07-payroll-compliance-document.md` |
| The submission package (claims only what the ledger proves) | `SUBMISSION.md` |
| The evidence behind each claim | `evidence/LEDGER.md` |
| The replacement trace | `evidence/replacement.md` |
| The proof (circuit, verifier, fixture-only zkey) | `src/proof/README.md`, `src/proof/DEPLOYMENT.md` |
| Identity (ERC-8004, Self Agent ID) | `src/identity/REGISTRATION.md` |
| Scoped authority (Altana session design) | `src/authority/SESSION.md` |
| Per-quote binding | `src/contracts/BINDING.md` |
| Settlement + Textile payout | `src/payout/PAYOUT.md`, `src/payout/CONTROL.md` |
| Attribution tag | `src/attribution/TAG.md` |
| Environment + resource inventory | `ENVIRONMENT.md`, `resources/INVENTORY.md` |
| Task 1 verification (RPC, simulation, Anvil, proof) | `verification/task1-verification.md` |
| Execution-risk review of the scoped scripts | `docs/superpowers/reviews/2026-12-06-scoped-scripts-execution-risk.md` |
| Wallets (addresses only; keys gitignored) | `wallets/README.md`, `wallets/INVENTORY.md` |

## What is not shown

- **No end-to-end loop.** No payout has gone to a named, consented,
  independent recipient. The only payouts on record went to
  RECIPIENT-DEV (a team-generated TEST/DEV address) and to Anvil test
  account 2. A payout to RECIPIENT-DEV does not satisfy the Loops
  independent-user rule and must never be presented as one.
- **No live Textile swap.** The firm quote is BLOCKED (unfunded
  taker) and no LimitOrderReactor swap has run anywhere. The fork
  settlement proves the close side given converted balances, not the
  swap.
- **No live Altana session.** The session is DESIGNED-ONLY; the mainnet
  grant was refused by the relay for insufficient funds, and the Sepolia
  grant was refused deterministically for a relay auth-item nonce error
  (`Invalid auth item nonce, expected 6, got 0`). Closes in the
  recorded traces were executed by the lender EOA via the test
  harness, not a session key.
- **No mainnet transaction.** Every tx hash in this repo is an
  Anvil-fork tx or a Celo Sepolia tx. All wallets are unfunded on mainnet.
- **No trusted setup.** The verifier is built from a fixture-only
  zkey (single-operator setup). Never use it for real financing.
- **Sepolia is not a closed loop.** Sepolia legs have landed
  (verifier, settlement, per-quote binding, recorded run — see the leg
  table and `verification/sepolia-run.md`; total Sepolia job spend
  ≈ 0.30987 CELO), but the recorded run settles in stand-in TNGN, not
  real cNGN — Textile has no Celo Sepolia corridor — the close was by
  the lender EOA, not a session key, and the payout went to
  RECIPIENT-DEV (TEST/DEV only), not a named, consented, independent
  recipient. The faucet agent-key flow is still BLOCKED (needs a
  mainnet registration).
- **No credited attribution.** The tag is PROVISIONAL until the
  Loops-assigned code is in the suffix and the entry repo exists.
- **No Self proof-of-human.** The session is started; the passport
  scan is Jason-only and must not happen until the session is
  re-initialised in linked mode with his human wallet address.
- **Fork state is ephemeral.** A restart loses deployments and
  registrations; the ledger pins the reviewed run, not whatever the
  current fork holds.

## Originality

This is a port of [etvjay/scoped](https://github.com/etvjay/scoped)
(invoice financing on Sepolia, created 2026-12-06, commit
`ad8351a43a37f59e9817c257e79bc207b5394668`) to Celo, unifying the
stack on one chain: ENSv2 → ERC-8004 (+ Self Agent ID),
ParticleCS/Bloxchain → Altana session key, Uniswap v3 Sepolia →
Uniswap v3 Celo (control leg only — the settlement leg is Textile FX,
because the Uniswap USDT legs are dead on Celo). The Groth16 80%
proof, lender-signed quote, and agent-replacement denial are kept
unchanged from the Sepolia build. The code in `src/`, `tests/`,
`test/`, `scripts/`, and `evidence/` was written 2026-12-06–07, during
the hackathon window (code from 20 Nov). The libraries it builds on
were not: snarkjs 0.7.6, circomlib, viem, the Altana SDK 1.2.0, the
Self agent SDK 0.3.1, the Uniswap v3 SDK, and Foundry. They are used
as published. The build was executed by coordinator subagents under
Jason's direction, with a Reed Council deliberation (thought
`ec197634e8d9`, verdict DROP as a build) on the record and overridden
by Jason. The payroll compliance document is a new second document
type in the same pattern, specified here, not yet built.

## Licence

No licence file exists in this repo yet — that is an open item. The
upstream etvjay/scoped is MIT licensed; this repo has no `LICENSE`
file and none is claimed.

## A note on names and history

This project is Caspir — named by Jason on 2026-12-07 (zk-ghost
framing: the document is invisible, only the proof appears). The
public entry repo is `etvjay/caspir` (created 2026-12-07, public), and
the ERC-8021 tag was re-derived from it: repo code
`celo_b4f5e7ee7c29` via `codeFromRepo`, operative suffix
`[celo_b836e07bbac8 (Loops-assigned), celo_b4f5e7ee7c29]` — see
`src/attribution/TAG.md`. The old provisional `celo_6da5a2dee2e2`
(from candidate repo `etvjay/scoped-celo`) is superseded for credit
purposes. Internal identifiers keep the scoped vocabulary on purpose
(the `invoice` circuit, `InvoiceCloseCelo.sol`, the `scoped-celo`
working tree), so the evidence and the reproducible build still match.

History: Jason proposed reimplementing etvjay/scoped unified on Celo
on 2026-12-06, ran it through the Reed Council first (verdict DROP),
overrode the verdict the same evening, and ordered the environment,
verification, scaffold, and phases built step by step with
superpowers skills and the Parallel API key. Phases 0–5 are done on
the fork (HEAD `9b1dee8`); the funded mainnet run is still Jason-only.
