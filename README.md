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

**Chain:** Celo mainnet (chain 42220). **Site:**
https://etvjay.github.io/caspir/ — landing, the app at `/app`, docs at
`/docs`. **Replay:** the mainnet close is tx
`0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855`
(block 84728836); check it with `cast receipt` or on CeloScan (see
"Verify it yourself"). The Sepolia rehearsal re-runs with `npm test`;
the Anvil fork is dead, so fork runs are history, not something you
re-run.

**Status, 2026-12-07:** the mainnet loop is closed. Simeon Jude
received 1,463,719,612 cNGN — 1 USDT converted through Textile FX —
in close tx `0x3695095f…`. The close ran by the lender EOA, not a
session key, because the Altana grant failed. The Loops project has
not been created yet, the video is being storyboarded, and the Self
passport scan has not happened.

## Roadmap: one pattern, more documents, still checkable

The pattern is proved on one document (an invoice) on Celo mainnet.
The plan, in order:

1. **Second document: payroll compliance, built.** A private payroll
   ledger for one pay period; the agent proves the run fits the
   approved budget, every employee clears the agreed minimum, and tax
   + benefits lines sum exactly to the transfers — without seeing a
   salary. Spec written in
   `docs/superpowers/plans/2026-12-07-payroll-compliance-document.md`;
   circuit and close not built.
2. **Loops filing.** The project is not created yet. What the filing
   still needs: the video, the Self scan (not done; Track 3 is not
   enterable as things stand), and the submission fields
   (see "What is not shown").
3. **A run under a live Altana session key.** The mainnet run closed
   by the lender EOA. The grant failed on mainnet and on Sepolia with
   the same relay error (`Invalid auth item nonce`); a session-key
   close needs the relay fixed or a fresh grant against the real
   settlement address.
4. **Trusted setup for the verifier.** The current zkey is
   fixture-only (single-operator setup). The mainnet run used it at 1
   USDT with Jason's approval, so the risk stayed inside the run
   size. A real ceremony comes before any larger financing.

### Start here

The start-here guide is this README plus `SUBMISSION.md` (the claims
package) and `evidence/LEDGER.md` (every leg with the tx hash or test
run that proves it). Both cover the fork and Sepolia legs; neither has
been updated for the mainnet close yet — the mainnet record is in
`verification/mainnet-close.json`, `verification/mainnet-swap.json`,
and `verification/mainnet-verifier.json`. Commands that check this
project, what each one proves, and what it skips are in "Verify it
yourself".

What stays private is the document itself — invoice face value, and
(planned) individual salaries. What is public is the proof, the cap,
the totals, and the tx hashes. The mainnet run moved real amounts: 1
USDT in, 1,463,719,612 cNGN out to Simeon Jude.

**The fastest way to judge this project needs no keys and no wallet.**
Run `node --test tests/submission.test.cjs` (5 tests, checks the
submission claims against the ledger and the README legs), then read
the mainnet close receipt:
`cast receipt 0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855 --rpc-url https://forno.celo.org`.

---

## The problem

A business that gives a job to an agent has two bad choices. If it
hands over the private document and a broad wallet permission, the
agent sees everything and can spend beyond the job. If it does the job
by hand, it is slow and does not scale — and the agent economy never
starts.

Caspir splits the job three ways. The proof carries one fact about
the document and nothing else. The session key carries permission for
exactly one action, capped and expiring, enforced on-chain. The
settlement pays the exact agreed amount in local stablecoin and
returns the excess. The business keeps the document; the chain checks
the rest. A settlement that fails any check is refused and nothing
moves. The mainnet run closed by the lender EOA, not a session key,
because the Altana grant failed; the design above is what the session
key is for once the grant works.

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
the same quote and proof. That control is proved on the fork
(replacement close tx `0x54c617eb…`, block 84700678) and on Sepolia
(replacement close tx `0xa6014ef0…`, block 43339517).

The proof does not verify that a real invoice is valid or
collectible, or that a payroll ledger is genuine. It verifies that
the attested document fits the bound. The attestation is the issuer's
(or employer's) EdDSA-Poseidon signature; the proof shows the
signature is over the committed document and the bound holds.

## What it can do

| Document | What the agent does | Where it has run |
| --- | --- | --- |
| Invoice financing | Proves the advance is at most 80% of the attested face value, accepts under a lender-signed quote, pays the exact cNGN advance and returns excess USDT, refuses a rotated-out agent | Celo mainnet (close block 84728836), Celo Sepolia, Anvil fork |
| Payroll compliance | Proves the pay run fits the approved budget, every employee clears the agreed minimum, and tax + benefits lines sum exactly to the transfers — without seeing a salary | Spec only, not built |

Definitions used in this repo: **LANDED** = executed on Celo mainnet,
Celo Sepolia, or the Anvil fork with a tx hash (or a passing test run
behind it). **PARTIAL** = part of the leg is landed, part is blocked.
**OPERATIVE** = live and in use on mainnet. **DESIGNED-ONLY** =
designed and documented, never granted or executed live. **BLOCKED**
= cannot proceed without something outside the build (funds, a
Jason-only step, or a missing market).

| Leg | Status | Evidence |
| --- | --- | --- |
| Groth16 verifier (80% proof) | LANDED (mainnet + Sepolia + fork) | Mainnet: `0x6de72d84A3b6F8E9E053D4B97790613aa0FD4a01`, create tx `0x2461a6c759d92d64bbae6b6c3cc7f65abcc0139d4cf8c2765ebff5a74c73b5bd` (block 84727346, gas 506,859); bytecode sha256 `7a2bfb66d7ed4fdaf814750695384943b6536dc3ff8f9cd033e1872799d955ca`, identical to the committed build; fresh 1 USDT proof verifies live, tampered signals fail; fixture-only zkey; `verification/mainnet-verifier.json`. Sepolia: `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486`, create tx `0x63cff26fa7e9ca92030db04ed679474bcd8a66ce5353c3cf961ac94d02e8e063` (block 43333399, gas 506,019, 0.02530095 CELO); `tests/sepolia-deploy.test.cjs` (4/4). Fork: `0x7Cf4be31f546c04787886358b9486ca3d62B9acf`, create tx `0x5e4f3f204692f2435895bffe4f11cbe292c5e6ceab9c112ea259f99000b98120` (block 84700586); `tests/proof.test.cjs` (3/3); `src/proof/DEPLOYMENT.md` |
| ERC-8004 identity | LANDED (mainnet + Sepolia) | Mainnet: agentId `10324`, register tx `0xebb98ecc2510820c5e34b6e5799e9ace616dc535afccbe22722330a121d12cda` (block 84727111), setAgentURI tx `0xa3a7cf73039adca0a833c4e7e4ec8ddb87b673c3a932febd47343be3052eda5e` (block 84727113), total 0.201226188 CELO; readback ownerOf + getAgentWallet = agent wallet; all three txs tagged `celo_b836e07bbac8`; `src/identity/REGISTRATION.md`. Sepolia: agentId `1252`, register tx `0xef06faff0c3b9d4669ac58d6889685159ad6ab08263ac9314859a49aebeb0db4` (block 43332109), setAgentURI tx `0xa7cfc30f6eb16f02c5a8d6f84035e22b58772bb703568b4cbc50a117b642885b` (block 43332111), total 0.04882 CELO; `tests/identity.test.cjs` (Sepolia 2/2); `verification/sepolia-registration.md`. Orphan agentId `1253` (unintended S4 mint) left alone — never the run's agentId. |
| Self Agent ID | DESIGNED-ONLY (no scan, no attestation) | Not used. A session was started (`2f240d101fa4faf5465fa9495ab55172`, stage `handoff_opened`, expires 2026-12-07T23:24:08Z) but no passport scan was ever done, no Self attestation exists, and there is no Self agentId on any chain. The session binds a fresh key `0xD207ECAd8300070a4949Ba4cC8a5f8430E8968F5`, NOT the ERC-8004 agent key — the Self CLI always generates a fresh key, so a scan of the current QR would attest a different identity from agentId `10324`. The session is DO-NOT-SCAN-YET; the path is a linked-mode re-init with Jason's human wallet address. Self was not used in any recorded run (mainnet, Sepolia, or fork). Track 3 (Self Agent ID) is not enterable as things stand. `src/identity/REGISTRATION.md`; `resources/self/DIGEST.md` |
| Settlement (InvoiceCloseCelo) | LANDED (mainnet + Sepolia) | Mainnet: `0x8A7255018E7b707A7d49ce052bBC9A5B884F2930`, create tx `0xa7ba34da4fb407046d508637aa58e43eae241e95a1b7018a74647f0d694d8da9` (block 84728573, gas 1,090,192), setDelegateSource tx `0x7059ae593d36ada64b4ebcc4a757154260d7a90c82a6e0e636815c2c41f8d1d5` (block 84728575); delegate = registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` + agentId `10324`; config = real mainnet USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` + cNGN `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f`; `verification/mainnet-settlement.json`. An earlier mainnet settlement `0x985e76237b6c3ea67ab01c80af1e2edf762206c3` (deploy tx `0x436b8ec8d13a03c3215f8cbdfef3f54566dc12b06086853a6381c94f4eca8aaa`, block 84727912) was superseded: its payout address carried a transcription typo and the close reverted Denied against it — never close against it; `verification/mainnet-settlement-superseded.json`. Sepolia: `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C`, create tx `0xe6dc69217ec0b465dc76131f150ed9e69773ae4364749718eae9f53caa9498af` (block 43333939), setDelegateSource tx `0xc5b13fe5fe9c6db3462ad79df66897eb20094682daeaf52229a104d1cee7090e` (block 43333940); config = real Sepolia USDT `0xd077A400968890Eacc75cdc901F0356c943e4fDb` + TNGN stand-in `0x3D9B49d4730eB8882c793d7750187B74eE26fb88` ("Sepolia Test Naira", NOT cNGN); `tests/sepolia-deploy.test.cjs` (4/4); `verification/sepolia-run.md` |
| Binding (per-quote) | LANDED (Sepolia) | Denials (a) advance 170M vs proof-bound 160M → `WrongQuoteHash`, tx `0x431396b2bae2cad5b03265f3bfc9b6d714515674f1764cc3ff582aa2721aa265` (block 43339629); (b) fresh nonce → `WrongQuoteHash`, tx `0xd0776ec6dae3edd5747e4b8c90606dc8f5151649b75c3c3a5a16898a67d59851` (block 43339631); (c) rotated-out agent Accept → `AcceptNotCurrentDelegate`, tx `0x62e18b6cde1b470c3d1ff3877c9d28ea2c4e968c6e1fdbdb07bc09d0345548b0` (block 43339635); correct-close probe passes binding, reverts only at the empty payout; `tests/sepolia-binding.test.cjs` (7/7); `verification/sepolia-binding.md` |
| Altana session | DESIGNED-ONLY (live grant FAILED) | Mainnet grant refused by the relay before any tx: `Invalid auth item nonce, expected 1, got 0` — 0 CELO spent, no session key, no grant tx; `verification/altana-mainnet-grant.json`. Sepolia testnet relay refused the same way: `Invalid auth item nonce, expected 6, got 0` (S3; expected 10 on the S4 re-run) — not a funding refusal, the quote says the wallet can pay; `verification/sepolia-altana.md`. Design tested `tests/authority.test.cjs` (8/8); Sepolia attempt `tests/sepolia-altana.test.cjs` (3/3, records the BLOCKED outcome); `src/authority/SESSION.md`. Closes run by the lender EOA (the fallback), not a session key. |
| Textile payout (USDT→cNGN) | LANDED (mainnet) | Firm quote `rfq_o4sbOZkhtQ9hxPu9`: 1 USDT → 1,463,719,612 cNGN, fee 199, rate 1463.719612 cNGN/USDT, expired 2026-12-07T07:37:47Z; `verification/mainnet-firm-quote.json`. Swap FILLED: tx `0x60d1d6cf13c30b51f680ce1768bb133bd85500ece99340c74e5dd54f341d518f` (block 84728191, gas 309,595); taker spent 1,000,000 USDT, received 1,463,719,612 cNGN; `verification/mainnet-swap.json`. No Celo Sepolia corridor — the Sepolia leg could only preview (latest 1 USDT preview → 1,463.462509 cNGN, fee 0.000199 USDT); `tests/payout.test.cjs` (11/11); `src/payout/PAYOUT.md` |
| Recorded run (Sepolia) | LANDED (Sepolia, stand-in, TEST/DEV only) | Funding `0x32da1af9e93f81cd2452b19cd207582ec52fd5c5b3b2c0fff4a000bbfe93fdce` (block 43336157): lender → settlement exactly 1,463,462,509 raw TNGN. Close `0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701` (block 43336158, gas 413,973, status 1, sender lender EOA — the Altana fallback, NOT a session-key close): RECIPIENT-DEV received exactly 1,463,462,509 raw TNGN; settlement ends 0 TNGN / 0 USDT; tag + nonce consumed. NOT real cNGN, NOT a Textile conversion, NOT a counted/independent payout. `tests/sepolia-run.test.cjs` (5/5); `verification/sepolia-run-trace.md`, `verification/sepolia-run.md` |
| Recorded run (mainnet) | LANDED (mainnet) | Fund tx `0x143b901ceb877fcd0cb7345f65317b90ed77c8b1f02bda04780ca28fc93693d9` (block 84728632): taker → settlement exactly 1,463,719,612 cNGN (the firm quote's buyAmount; no USDT entered the settlement — the 1 USDT was fully spent on the conversion). Close `0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855` (block 84728836, gas 451,805, status 1, sender lender EOA — the Altana fallback): Simeon Jude received exactly 1,463,719,612 cNGN; settlement ends 0 cNGN / 0 USDT; tag + nonce consumed; `Financed` event carries the signed quote digest; close tx decodes to `celo_b836e07bbac8` + `celo_b4f5e7ee7c29`. Face 1,829,649,515 (= ceil(advance / 0.8)); proof verified on the live mainnet verifier before use (50,002 ms). `verification/mainnet-close.json` |
| Attribution tag (ERC-8021) | OPERATIVE | Suffix `[celo_b836e07bbac8 (Loops-assigned), celo_b4f5e7ee7c29 (repo-derived from etvjay/caspir)]`, attached once where the wallet client is built (`src/attribution/tagged-client.cjs`); every mainnet tx goes through it. Close tx `0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855` decodes to both codes; registration txs tagged the same way; fork probe tx `0x0f19c49c015d17add223eea9395f96373a832d18d3261deaf07c86f19d33fc1c` (block 84700605) decodes to the superseded provisional `celo_6da5a2dee2e2`; `tests/attribution.test.cjs` (7/7); `src/attribution/TAG.md` |
| Replacement control | LANDED (fork + Sepolia) | Fork: denials reverted for binding reasons; replacement close tx `0x54c617ebc6c21fcc7a54f09f7d583270d3d94ae2590a944528f8647f9cb197dc` (block 84700678), exactly 160,000,000 cNGN to RECIPIENT-DEV (TEST/DEV ONLY); `tests/replacement.test.cjs` (7/7); `evidence/replacement.md`. Sepolia: replacement close tx `0xa6014ef065aa306ea65ad4cf59545c326f0135065c9452a2937cbfdb1eafc2a7` (block 43339517), exactly 1,463,462,509 TNGN to RECIPIENT-DEV (TEST/DEV ONLY), rotate-back verified; `verification/job2-fork-only-sepolia.md` |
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
  the lender in the same flow. The mainnet close pays 1,463,719,612
  cNGN and returns 0 USDT (the 1 USDT was fully spent on the
  conversion); the fork close pays 160,000,000 cNGN and returns
  25,000,000 USDT; contract USDT is 0 afterwards in both.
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

Run the recorded checks on your machine, with no keys:

```bash
node --test tests/submission.test.cjs   # 5 tests: submission claims vs ledger, README legs vs ledger
```

The same flow ran on Celo mainnet in the recorded run below. The
limits are plain: the close ran by the lender EOA, not a session key
(the Altana grant failed); the verifier is fixture-only; and the fork
is ephemeral (a restart loses deployments and registrations).

## The contracts

The contracts table leads with mainnet, then Sepolia, then the fork
as history. The fork is dead; its deployments are recorded, not
re-runnable.

| Contract | What it is | Deployed code |
| --- | --- | --- |
| Groth16Verifier `0x6de72d84A3b6F8E9E053D4B97790613aa0FD4a01` (mainnet) | Verifies the 80% proof on the live chain | sha256 `7a2bfb66d7ed4fdaf814750695384943b6536dc3ff8f9cd033e1872799d955ca`, identical to the committed build; create tx `0x2461a6c759d92d64bbae6b6c3cc7f65abcc0139d4cf8c2765ebff5a74c73b5bd` (block 84727346, gas 506,859, 0.101878659 CELO); fixture-only zkey |
| InvoiceCloseCelo `0x8A7255018E7b707A7d49ce052bBC9A5B884F2930` (mainnet) | The settlement that paid Simeon Jude | create tx `0xa7ba34da4fb407046d508637aa58e43eae241e95a1b7018a74647f0d694d8da9` (block 84728573, gas 1,090,192, 0.219128592 CELO); setDelegateSource tx `0x7059ae593d36ada64b4ebcc4a757154260d7a90c82a6e0e636815c2c41f8d1d5` (block 84728575) |
| InvoiceCloseCelo `0x985e76237b6c3ea67ab01c80af1e2edf762206c3` (mainnet, superseded) | An earlier settlement deployment, never closed against | create tx `0x436b8ec8d13a03c3215f8cbdfef3f54566dc12b06086853a6381c94f4eca8aaa` (block 84727912); payout address carried a transcription typo; the close reverted Denied against it |
| ERC-8004 Identity Registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` (mainnet) | ERC-8004 agent identity on Celo mainnet | 130 bytes (proxy); agentId `10324` registered, ownerOf + getAgentWallet = agent wallet `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` |
| Textile LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` (mainnet) | Executes the Textile FX order | 6,888 bytes; swap filled tx `0x60d1d6cf13c30b51f680ce1768bb133bd85500ece99340c74e5dd54f341d518f` (block 84728191) |
| SelfAgentRegistry `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` (mainnet) | Self proof-of-human registry | 135 bytes (proxy); the registry exists and has code, but no agent from this project is registered on it — session started, scan not done, no attestation, no Self agentId |
| Groth16Verifier `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` (Sepolia) | Verifies the 80% proof on Celo Sepolia | create tx `0x63cff26fa7e9ca92030db04ed679474bcd8a66ce5353c3cf961ac94d02e8e063` (block 43333399, gas 506,019, 0.02530095 CELO); fixture-only zkey |
| InvoiceCloseCelo `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` (Sepolia) | The settlement that ran the Sepolia recorded run | create tx `0xe6dc69217ec0b465dc76131f150ed9e69773ae4364749718eae9f53caa9498af` (block 43333939); setDelegateSource tx `0xc5b13fe5fe9c6db3462ad79df66897eb20094682daeaf52229a104d1cee7090e` (block 43333940) |
| Groth16Verifier `0x7Cf4be31f546c04787886358b9486ca3d62B9acf` (fork, historical) | Verifies the 80% proof on the Anvil fork | 2,095 bytes; create tx `0x5e4f3f204692f2435895bffe4f11cbe292c5e6ceab9c112ea259f99000b98120` (block 84700586) |
| InvoiceCloseCelo `0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94` (fork, historical) | The settlement that ran the fork recorded run | 8,182 bytes; create tx `0x36fb04520795996311e36566389eb8a5650722e90d5cc14439d92491faf17dc0` (block 84700590) |

The verifier addresses the `verifyProof` call targets are
`0x6de72d84A3b6F8E9E053D4B97790613aa0FD4a01` (mainnet),
`0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` (Sepolia), and
`0x7Cf4be31f546c04787886358b9486ca3d62B9acf` (fork). The verifier is
bytecode-identical to the committed build on mainnet (sha256
`7a2bfb66…`) and on Sepolia (sha256 `cd6c9f5b…` — same source, same
compiler settings). Every contract above was verified before use by
comparing deployed code to the committed build. A settlement contract
with no code at its address is a different contract — never close
against one. The settlement has no rescue or withdraw function: funds
sent to it can leave only through a successful `close()`.

### What has actually run

| Stage | Where it ran | Result |
| --- | --- | --- |
| Identity: ERC-8004 agent registered | Celo mainnet (agentId `10324`, block 84727111), Celo Sepolia (agentId `1252`, block 43332109), Anvil fork (agentId `10310`, block 84700584) | Verified live. The fork one is stale (its registry is dead with the fork) and was never used beyond the fork |
| Proof: Groth16 verifier deployed and exercised | Celo mainnet (block 84727346), Celo Sepolia (block 43333399), Anvil fork (block 84700586) | Fresh 1 USDT proof verifies live on all three; tampered signals fail on all three; fixture-only zkey |
| Payment: Textile FX quote → swap | Celo mainnet | Firm quote `rfq_o4sbOZkhtQ9hxPu9`, swap FILLED tx `0x60d1d6cf…` (block 84728191): 1 USDT → 1,463,719,612 cNGN. Sepolia: preview only (no Sepolia corridor); fork: preview only |
| Settlement: one full loop closed | Celo mainnet (close block 84728836), Celo Sepolia (close block 43336158), Anvil fork (close block 84700678) | Mainnet: Simeon Jude +1,463,719,612 cNGN. Sepolia: RECIPIENT-DEV +1,463,462,509 TNGN (stand-in, TEST/DEV only). Fork: RECIPIENT-DEV +160,000,000 cNGN (TEST/DEV only) |
| Replacement: rotated-out agent denied, replacement closes | Anvil fork (close block 84700678), Celo Sepolia (close block 43339517) | Both closed with the same quote and proof |
| Control: Uniswap v3 pricing | Anvil fork | No USDT/cNGN pool; zero-liquidity pools revert; WCELO→USDC control proves the call works |
| Browser proof | Chrome (local, no headless browser on the VM) | snarkjs `fullProve` ~3.1s, ~9.7 MB first load; DOM path NOT executed (no headless browser on the VM), so browser execution is verified by script, not by a run in the app |

## One full loop

The run closed on Celo mainnet on 2026-12-07. It took a day to
rehearse and an hour to run, and it is small on purpose: 1 USDT,
with Jason's approval at each step.

1. The agent registered as ERC-8004 agentId `10324`. The lender
   funded the agent wallet with 0.25 CELO (tx `0xa68241c4…`, block
   84727109); the register landed in tx `0xebb98ecc…` (block
   84727111) and `setAgentURI` in tx `0xa3a7cf73…` (block 84727113);
   the total registration cost was 0.201226188 CELO, and the readback
   showed ownerOf + getAgentWallet both equal to the agent wallet.
   All three transactions carry the tag suffix
   `celo_b836e07bbac8` + `celo_b4f5e7ee7c29`.
2. The verifier deployed at `0x6de72d84…` (tx `0x2461a6c7…`, block
   84727346). A fresh 1 USDT proof verified live on it before any
   settlement used it; tampered signals fail.
3. The settlement deployed at `0x8A7255018E7b707A7d49ce052bBC9A5B884F2930`
   (tx `0xa7ba34da…`, block 84728573), with its delegate source set to
   the ERC-8004 registry + agentId `10324` (tx `0x7059ae59…`, block
   84728575). An earlier deployment at `0x985e7623…` was abandoned
   before use: its payout address carried a transcription typo and
   the close reverted Denied against it, so the run redeployed
   rather than paying the wrong address.
4. The Altana grant failed. The relay refused before any tx with
   `Invalid auth item nonce, expected 1, got 0`; 0 CELO was spent and
   no session key exists. The close went ahead by the lender EOA —
   the fallback proven on Sepolia.
5. The firm Textile quote priced 1 USDT at 1,463,719,612 cNGN
   (`rfq_o4sbOZkhtQ9hxPu9`, fee 199, expired 2026-12-07T07:37:47Z).
   The swap filled in tx `0x60d1d6cf…` (block 84728191): the taker
   spent 1,000,000 USDT and received 1,463,719,612 cNGN.
6. The close settled in tx `0x3695095f…` (block 84728836, gas
   451,805, status 1, sender lender EOA). Simeon Jude received
   exactly 1,463,719,612 cNGN. The settlement ended 0 cNGN / 0 USDT.
   The tag and the nonce were consumed. The `Financed` event carries
   the signed quote digest. The face was 1,829,649,515
   (= ceil(advance / 0.8)); the proof verified on the live mainnet
   verifier before use.

The rehearsals ran first. On Celo Sepolia, the same loop closed in
tx `0x9b7511b4…` (block 43336158) — 1,463,462,509 stand-in TNGN to
RECIPIENT-DEV, a team-generated test recipient, not a counted or
independent payout. On the Anvil fork, the loop closed in tx
`0x66c229505b3efe6cc0f8231b9b9f2813ecaf31dede52ce12e9c83e4566f6d364`
(block 84700592) with a replacement close at block 84700678. The
fork is dead now; those runs are history.

## Funding the funded run

The run was funded by Jason, in three transfers, and every spend is
on chain.

| What | Amount | Evidence |
| --- | --- | --- |
| Lender funded (Jason, 2026-12-07) | 30.1065 CELO | Lender balance read before registration (`src/identity/.registration-mainnet.json`) |
| Agent funded (lender → agent) | 0.25 CELO | tx `0xa68241c48055772669d8b0b5a3e56ea5301f8d9b114bb66c4f825c44412ad96d` (block 84727109) |
| Registration total | 0.201226188 CELO | Register + setAgentURI txs (above) |
| Verifier deploy | 0.101878659 CELO | tx `0x2461a6c759d92d64bbae6b6c3cc7f65abcc0139d4cf8c2765ebff5a74c73b5bd` |
| Settlement deploys (two) | 0.219128592 CELO each | txs `0x436b8ec8d13a03c3215f8cbdfef3f54566dc12b06086853a6381c94f4eca8aaa` (superseded) and `0xa7ba34da4fb407046d508637aa58e43eae241e95a1b7018a74647f0d694d8da9` (current) |
| Swap gas | 0.062228595 CELO | tx `0x60d1d6cf13c30b51f680ce1768bb133bd85500ece99340c74e5dd54f341d518f` |
| Close (fund + close) | 0.016806816 + 0.090812805 CELO | txs `0x143b901ceb877fcd0cb7345f65317b90ed77c8b1f02bda04780ca28fc93693d9` and `0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855` |
| Taker funded (Jason, 2026-12-07) | 1.2 USDT + ~1.48 CELO | Taker balance read before the swap (`verification/mainnet-swap.json`: 1,200,000 USDT, 1,483,612,182,981,016,250 wei CELO) |
| Altana grant | 0 CELO spent (refused by the relay) | `verification/altana-mainnet-grant.json` |
| Lender balance after the run | ~29.19 CELO (read 2026-12-07 ~08:47 WAT) | Forno read; unspent buffer is recoverable — the ~22.76 CELO the grant would have cost was never spent |
| Taker balance after the run | 204,550 USDT, 0 cNGN | Forno read (`verification/mainnet-swap.json` post-swap read) |

## Verify it yourself

You need Node.js 24+ and Foundry (`cast`, `forge`) for the on-chain
reads. No keys, no wallet, no funds.

```bash
git clone https://github.com/etvjay/caspir.git
cd caspir
npm ci
bash scripts/verify-environment.sh
node --test tests/submission.test.cjs
```

- `scripts/verify-environment.sh` — 40 checks (wallet files, env,
  registry addresses, Textile endpoints, token addresses). Last full
  run 2026-12-07 ~02:30 WAT: 40/40.
- `node --test tests/submission.test.cjs` — 5 tests: the submission
  claims against the ledger, the README legs against the ledger, and
  the claim boundaries. No fork, no keys.
- `npm test` — the full suite (70 tests). Last recorded full run
  (S4, 2026-12-07): 53 pass / 16 fail / 1 skip, all 16 failures
  fork-dead (ECONNREFUSED — the Anvil fork was down). The fork suites
  need a live fork; see "Install and run".
- `forge test` — the contract suites, against the fork. Needs the
  fork up; fork is dead since 2026-12-07 ~05:05 WAT.
- Check the mainnet close directly:
  `cast receipt 0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855 --rpc-url https://forno.celo.org`
  and `cast call 0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f "balanceOf(address)(uint256)" 0x60fca230712c9b6aeedb96245d192198fc41ca9e --rpc-url https://forno.celo.org`
  — the balance is 1,463,719,612.

The proof itself runs in a browser: snarkjs `fullProve` takes ~3.1s
with a ~9.7 MB first load (verified in Chrome, local). The DOM path
was NOT executed (no headless browser on the VM), so browser
execution is verified by script, not by a run in the app. The app is
at https://etvjay.github.io/caspir/app/ — it is a demo surface
(mainnet writes disabled there); the mainnet run was executed by
scripts, not by the app.

## Install and run

```bash
git clone https://github.com/etvjay/caspir.git
cd caspir
npm ci
bash scripts/verify-environment.sh
# Start a fork (needs a live Anvil instance; the last one died 2026-12-07 ~05:05 WAT)
bash scripts/start-fork.sh
npm test
```

The last full run of the repo is HEAD `71227c2` (2026-12-07; the
mainnet close). The repo is public at
https://github.com/etvjay/caspir; the local working tree is
`~/workspace/scoped-celo`. The app and docs are also hosted at
https://etvjay.github.io/caspir/ (landing, `/app`, `/docs`).

## Documentation

| What | Where | What it covers |
| --- | --- | --- |
| Submission package | `SUBMISSION.md` | The fork and Sepolia legs, claim by claim, with the evidence that proves each one. Not yet updated for the mainnet close |
| Evidence ledger | `evidence/LEDGER.md` | Every leg with the tx hash or test run that proves it (fork and Sepolia) |
| Mainnet close record | `verification/mainnet-close.json` | Close tx, fund tx, settlement readback, balances, tag decode, quote digest, proof timing |
| Mainnet swap record | `verification/mainnet-swap.json` | Firm quote, swap receipt, taker balances before and after |
| Mainnet firm quote | `verification/mainnet-firm-quote.json` | Quote id, rate, fee, expiry |
| Mainnet verifier record | `verification/mainnet-verifier.json` | Deploy tx, bytecode sha256, live proof check |
| Mainnet settlement record | `verification/mainnet-settlement.json` | Deploy tx, setDelegateSource, config readback; superseded deployment in `verification/mainnet-settlement-superseded.json` |
| Mainnet registration record | `src/identity/.registration-mainnet.json` | Funding, register, setAgentURI txs, balances, costs |
| Mainnet Altana grant record | `verification/altana-mainnet-grant.json` | Relay refusal, expected vs actual nonce, 0 spent |
| Sepolia run record | `verification/sepolia-run.md`, `verification/sepolia-run-trace.md` | The Sepolia recorded run, tx by tx |
| Sepolia binding record | `verification/sepolia-binding.md` | The three Sepolia denials and the correct-close probe |
| Replacement evidence | `evidence/replacement.md` | The fork replacement trace (denials + replacement close) |
| Payroll compliance spec | `docs/superpowers/plans/2026-12-07-payroll-compliance-document.md` | The second document type, specified not built |
| Environment + resource inventory | `environment-check.md` | Everything the build needs, and what is missing |
| Mainnet flip checklist | `verification/mainnet-flip-checklist.md` | The flip steps, in order, with the outcome of each |
| Live site | https://etvjay.github.io/caspir/ | Landing, `/app`, `/docs` |
| Loops skill (v0.6.0) | `.claude/skills/loops-agents-open-for-business/SKILL.md` | Loops House rules, CLI usage, bounty tracks |

## What is not shown

**No live session key.** The Altana grant failed on mainnet and on
Sepolia with the same relay error (`Invalid auth item nonce`). The
mainnet close ran by the lender EOA — the fallback, proven on
Sepolia. A session-key close is still the design; it is not the
record.

**No Self proof-of-human.** Self was not used at all. A session was
started, but no passport scan was ever done, no Self attestation
exists, and there is no Self agentId on any chain. The current
session binds a fresh key
(`0xD207ECAd8300070a4949Ba4cC8a5f8430E8968F5`), not the ERC-8004
agent key, so a scan of it would attest a different identity from
agentId `10324` — it is DO-NOT-SCAN-YET, and the path is a
linked-mode re-init with Jason's human wallet address. Track 3 (Self
Agent ID) is not enterable as things stand. The faucet agent-key flow
has not been attempted; the mainnet registration it needed now
exists (agentId `10324`).

**No trusted setup.** The verifier's zkey is fixture-only
(single-operator setup). The mainnet run used it at 1 USDT with
Jason's approval, so the risk stayed inside the run size. A real
ceremony comes before any larger financing.

**No Loops filing yet.** The project is not created; the video is
being storyboarded and the Self scan is outstanding. Loops House
closes 2026-12-07 10:00 WAT.

**No rescue function.** The settlement has no withdraw or rescue
path: funds sent to it can leave only through a successful
`close()`. A misconfigured settlement holds its funds.

**The Sepolia run is not a closed loop.** It used a stand-in TNGN
token (no cNGN on Sepolia), a team-generated test recipient, a
preview quote (no Sepolia Textile corridor), and a lender-EOA close.
It rehearses the shape; it is not the loop.

**The fork is dead.** Fork runs are history. A restart loses
deployments and registrations; the recorded fork agentId `10310` is
stale.

**RECIPIENT-DEV is not an independent recipient.** It is a
team-generated test wallet (`0xC933D26230F9D2124b315b037c71d7DC7271EFBF`).
The mainnet payout went to Simeon Jude
(`0x60fca230712c9b6aeedb96245d192198fc41ca9e`), named by Jason as the
independent recipient.

## Licence

MIT. See `LICENSE`. Copyright (c) 2026 etvjay.

## A note on names and history

The project was proposed 2026-12-06 as a reimplementation of
`etvjay/scoped` on Celo: the ENS + ERC-8004 identity, the
ParticleCS/Bloxchain session key, Uniswap v3 Sepolia, and payout in
cNGN. A council deliberation recommended dropping it; Jason overrode
and the build went ahead. Phases 0–5 ran on the fork, the Sepolia
rehearsal landed 2026-12-07 ~06:15 WAT, and the mainnet loop closed
2026-12-07 ~08:46 WAT (close block 84728836). The name is Caspir,
chosen by Jason 2026-12-07 ("we won't use Scoped, we will choose a
different name"); the tagline is "Private documents. Public proof.
Paid in local money."

Internally, the code still carries the earlier names: `scoped-*`
module names, `scoped-celo` directories, and `agent.json` /
`registration` fields. The repo is `etvjay/caspir`, public, default
branch `main` on GitHub; the local branch is `master`. The last full
run of the repo is HEAD `71227c2` (2026-12-07).
