---
title: Evidence
kicker: Reference
description: Every deployment, transaction, and test result behind the mainnet and Sepolia claims — each hash linked to Celoscan, each leg with its status.
---

## Deployments (Celo mainnet, chain 42220)

| Contract / entry | Address | Create / register transaction | Block |
| --- | --- | --- | --- |
| Groth16Verifier (fixture-only zkey) | addr:0x6de72d84A3b6F8E9E053D4B97790613aa0FD4a01 | tx:0x2461a6c759d92d64bbae6b6c3cc7f65abcc0139d4cf8c2765ebff5a74c73b5bd | 84727346 |
| InvoiceCloseCelo settlement | addr:0x8a7255018e7b707a7d49ce052bbc9a5b884f2930 | tx:0xa7ba34da4fb407046d508637aa58e43eae241e95a1b7018a74647f0d694d8da9 (create); tx:0x7059ae593d36ada64b4ebcc4a757154260d7a90c82a6e0e636815c2c41f8d1d5 (setDelegateSource) | 84728573 / 84728575 |
| ERC-8004 registry | addr:0x8004A169FB4a3325136EB29fA0ceB6D2e539a432 | pre-existing | — |
| Real USDT (6 decimals) | addr:0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e | pre-existing | — |
| Real cNGN (6 decimals) | addr:0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f | pre-existing | — |

Settlement configuration as deployed: governed / lender signer is the lender wallet (addr:0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78); payout is Simeon Jude (addr:0x60fca230712c9b6aeedb96245d192198fc41ca9e); verifier is the mainnet verifier above; USDT is real mainnet USDT; cNGN is real cNGN; issuer fixture, business 7, max input 1,000,000,000; delegate source is the registry above with agentId 10324.

**ERC-8004 registration (mainnet agentId 10324):** funding tx:0xa68241c48055772669d8b0b5a3e56ea5301f8d9b114bb66c4f825c44412ad96d (block 84727109, 0.25 CELO to the agent wallet); register tx:0xebb98ecc2510820c5e34b6e5799e9ace616dc535afccbe22722330a121d12cda (block 84727111); setAgentURI tx:0xa3a7cf73039adca0a833c4e7e4ec8ddb87b673c3a932febd47343be3052eda5e (block 84727113); total 0.201226188 CELO in gas. `ownerOf(10324)` and `getAgentWallet(10324)` both read as the agent wallet (addr:0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17), and `tokenURI(10324)` matches the `agent.json` on disk (961 chars). All three transactions carry the operative tag suffix `[celo_b836e07bbac8, celo_b4f5e7ee7c29]`.

**Mainnet verifier bytecode:** deployed bytecode sha256 `7a2bfb66d7ed4fdaf814750695384943b6536dc3ff8f9cd033e1872799d955ca`, identical to the committed build. A fresh proof (face 1,829,328,137 / advance 1,463,462,509, business 7, asset real cNGN) verifies against the live mainnet verifier (`liveOk` true, tampered signals false, 4,970 ms to prove).

## Per-leg status (mainnet)

From `verification/mainnet-verifier.json`, `verification/mainnet-settlement.json`, `verification/mainnet-swap.json`, `verification/mainnet-close.json`, and `verification/altana-mainnet-grant.json`.

| Leg | Status | Evidence |
| --- | --- | --- |
| ERC-8004 registration | **LANDED** | agentId 10324, register block 84727111, setAgentURI block 84727113; `src/identity/.registration-mainnet.json` |
| Groth16 verifier (80% proof) | **LANDED** | addr:0x6de72d84A3b6F8E9E053D4B97790613aa0FD4a01, block 84727346; bytecode sha256 `7a2bfb66…`, identical to the committed build; live `verifyProof` true for the real proof, false for tampered signals; fixture-only zkey — used at the bounded 1 USDT size only |
| Settlement (InvoiceCloseCelo) | **LANDED** | addr:0x8a7255018e7b707a7d49ce052bbc9a5b884f2930, block 84728573; delegate bound to registry + agentId 10324; config = real USDT + real cNGN |
| Per-quote binding | **LANDED** | The mainnet close passed binding with the fresh quote (a successful close implies checks 1–8 all passed, including `WrongQuoteHash`); the denial evidence is the Sepolia binding tests (7/7) — no mainnet denial was needed or attempted |
| Altana session | **FAILED** | Mainnet relay: `Invalid auth item nonce, expected 1, got 0` — deterministic, before any transaction, 0 CELO spent. Session designed-only everywhere; the mainnet close ran under the lender-EOA fallback |
| Textile conversion (USDT→cNGN) | **FILLED** | rfq_o4sbOZkhtQ9hxPu9: 1 USDT → 1,463,719,612 raw cNGN, rate 1463.719612, fee 199 raw; swap tx:0x60d1d6cf13c30b51f680ce1768bb133bd85500ece99340c74e5dd54f341d518f, block 84728191 |
| Recorded payout | **LANDED** (mainnet, independent recipient) | Close tx:0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855 block 84728836, status 1; exactly 1,463,719,612 raw cNGN to Simeon Jude; settlement ends 0 cNGN / 0 USDT; tag + nonce consumed |
| Replacement-agent close | **NOT RUN** (mainnet) | Rotation ran on Sepolia (Job 2) and the fork; on mainnet the delegate is unchanged — agentId 10324 still names the agent wallet |

## Deployments (Celo Sepolia, chain 11142220)

| Contract / entry | Address | Create / register transaction | Block |
| --- | --- | --- | --- |
| Groth16Verifier (fixture-only zkey) | addr:0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486 | tx:0x63cff26fa7e9ca92030db04ed679474bcd8a66ce5353c3cf961ac94d02e8e063 | 43333399 |
| Sepolia Test Naira (TNGN stand-in, 6 decimals, 100,000 minted to lender) | addr:0x3D9B49d4730eB8882c793d7750187B74eE26fb88 | tx:0x61fb8b68d0a0e0ca7fecb84cec994049aca9745d8fd93e49123cd97b285f60db (create); tx:0xa12ea7cac15142e51c9fafb5039410f45a4e8b2cd8c607d84ee7bdb5ce78314c (mint) | 43333908 |
| InvoiceCloseCelo settlement | addr:0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C | tx:0xe6dc69217ec0b465dc76131f150ed9e69773ae4364749718eae9f53caa9498af (create); tx:0xc5b13fe5fe9c6db3462ad79df66897eb20094682daeaf52229a104d1cee7090e (setDelegateSource) | 43333939 / 43333940 |
| ERC-8004 registry ("AgentIdentity") | addr:0x8004A818BFB912233c491871b3d84c89A494BD9e | pre-existing | — |
| Real Sepolia USDT (6 decimals) | addr:0xd077A400968890Eacc75cdc901F0356c943e4fDb | pre-existing | — |

Settlement configuration as deployed: governed / lender signer is the lender wallet (addr:0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78); payout is the test recipient (addr:0xC933D26230F9D2124b315b037c71d7DC7271EFBF); verifier is the Sepolia verifier above; USDT is real Sepolia USDT; cNGN is the TNGN stand-in; issuer fixture, business 7, max input 1,000,000,000; delegate source is the registry above with agentId 1252.

**ERC-8004 registration (Sepolia agentId 1252):** register tx:0xef06faff0c3b9d4669ac58d6889685159ad6ab08263ac9314859a49aebeb0db4 (block 43332109); setAgentURI tx:0xa7cfc30f6eb16f02c5a8d6f84035e22b58772bb703568b4cbc50a117b642885b (block 43332111); total 0.04882 CELO. `ownerOf(1252)` and `getAgentWallet(1252)` both read as the agent wallet (addr:0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17), and `tokenURI(1252)` matches the `agent.json` on disk (973 chars).

:::warning
Orphan agentId 1253 is NOT the run's agentId. A clean-checkout comparison unintentionally minted a duplicate agentId 1253. Nothing points at it — no delegate source, no settlement, no test — and it is left alone. Every claim names 1252 explicitly, never 1253.
:::

## Per-leg status (Sepolia)

From `verification/sepolia-run.md` §4, plus the Job 2 additions in `verification/testnet-coverage.md` §6.

| Leg | Status | Evidence |
| --- | --- | --- |
| ERC-8004 registration | **LANDED** | agentId 1252, register block 43332109, setAgentURI block 43332111; `verification/sepolia-registration.md` |
| Groth16 verifier (80% proof) | **LANDED** | addr:0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486, block 43333399; live `verifyProof` true for the real proof, false for tampered signals; fixture-only zkey — never for real financing |
| Settlement (InvoiceCloseCelo) | **LANDED** | addr:0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C, block 43333939; delegate bound to registry + agentId 1252; config = real Sepolia USDT + TNGN stand-in |
| Per-quote binding | **LANDED** | Binding tests 7/7, re-run 7/7; denials revert for binding reasons with real transaction hashes; correct-close probe passes binding, reverts only at the empty payout |
| Altana session | **BLOCKED** | Sepolia relay: `Invalid auth item nonce, expected 6, got 0` — deterministic, before any transaction, not a funding refusal (the quote says the wallet can pay). Session designed-only everywhere; the mainnet grant failed the same way — see the mainnet table |
| Textile conversion (USDT→cNGN) | **BLOCKED** | No Celo Sepolia corridor — firm quote + swap not runnable on Sepolia (mainnet-only). Only indicative previews verified (latest: 1 USDT → 1,463.462509 cNGN, fee 0.000199 USDT). The conversion itself ran on mainnet — see the mainnet table |
| Recorded payout | **LANDED** (stand-in, test/dev only) | Close tx:0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701 block 43336158, status 1; exactly 1,463,462,509 raw TNGN to the test recipient; settlement ends 0 TNGN / 0 USDT; tag + nonce consumed. Not real cNGN, not a counted/independent payout. |
| Replacement-agent close | **LANDED** (Sepolia, Job 2) | Close tx:0xa6014ef065aa306ea65ad4cf59545c326f0135065c9452a2937cbfdb1eafc2a7 block 43339517; rotation, old-agent denial, and rotate-back in the same run |
| Expired-quote denial | **LANDED** (Sepolia, Job 2) | tx:0x25e49394b8b767531593dd3a17b031b292250ad9e17a3a68f8fd3d2fab1b144f block 43339529, `QuoteExpired`; fresh tag/nonce unconsumed |
| Governed-caller denial | **LANDED** (Sepolia, Job 2) | tx:0x8f473c597b50514330d378607c5c20ff5f53b6844b44805ba8d06224f9ff2d0f block 43339531, `Denied`, sent from the agent key |

## Tests (Sepolia)

| Suite | Result | What it proves |
| --- | --- | --- |
| Identity (Sepolia) | 2/2 pass | `ownerOf(1252)` / `getAgentWallet(1252)` = agent wallet; `tokenURI(1252)` matches disk |
| Proof (Sepolia) | 1/1 pass | Fresh Groth16 proof (face 200,000,000 / advance 160,000,000, 80%) verifies against the live Sepolia verifier; tampered signals fail; read-only, 0 spent |
| Authority — per-quote binding | 7/7 pass (re-run 7/7) | Denials for advance above the bound, fresh nonce, and rotated-out agent; correct-close probe passes binding |
| Authority — Altana session | 3/3 pass (records the blocked outcome) | Grant refused deterministically before any transaction |
| Payout (deployment) | 4/4 pass | Verifier code + live proof check; settlement code, delegate bound to agent 1252; TNGN name/symbol/decimals + 100,000 minted to lender |
| Recorded run | 5/5 pass | The settled run in [verify a run](page:guide/verify-a-run) |
| Full `npm test` | 53 pass / 16 fail / 1 skip (70 tests) — not green | All 16 failures are fork-dead (dead Anvil, connection refused); no regression verified against pre-Sepolia code |

## The fork record

The Anvil fork of Celo mainnet is where the loop first ran end to end, before Sepolia. The fork is dead (Anvil PID 1817 died 2026-12-07 ~05:05 WAT), so fork claims cannot be re-verified live; they are stale-but-recorded. The replacement close on the fork paid exactly 160,000,000 cNGN against a 200,000,000 face, with 25,000,000 USDT excess returned: tx:0x54c617ebc6c21fcc7a54f09f7d583270d3d94ae2590a944528f8647f9cb197dc, block 84700678 (Anvil-fork transaction — no explorer link). The tag probe on the fork, tx:0x0f19c49c015d17add223eea9395f96373a832d18d3261deaf07c86f19d33fc1c, block 84700605, decodes to the provisional tag `celo_6da5a2dee2e2` — superseded for credit purposes by the operative suffix `[celo_b836e07bbac8 (assigned), celo_b4f5e7ee7c29 (repo-derived)]`; the fork probe still decodes to the old tag because it predates the flip.

## Spend

Total Sepolia job spend is approximately 0.40 CELO of testnet funds (0.30987 CELO through the recorded run, plus the Job 2 and binding re-runs). Mainnet spend is real money: approximately 0.71 CELO of gas across the flip — registration 0.201226188, verifier 0.101878659, settlement 0.219128592 + setDelegateSource 0.01476948, swap 0.062228595, funding 0.016806816, close 0.090812805 — plus the 1 USDT that was converted and paid out (the taker held 1,204,550 raw USDT, spent 1,000,000, and kept 204,550 raw unspent). The 0.25 CELO registration funding was a transfer to the agent wallet, not spend: 0.053449537 CELO remains in the agent wallet.
