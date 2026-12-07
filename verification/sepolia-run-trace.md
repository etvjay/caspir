# Recorded Sepolia run — Sepolia task S5 (recorded trace)

Celo Sepolia ONLY (chain 11142220, `https://celo-sepolia.drpc.org`);
Sepolia block 43336145 at run start. No Anvil, no fork, no
mainnet broadcast, no real funds. Verdict: **PASS** — the recorded run
settled on Sepolia: the recipient received exactly the advance in
stand-in TNGN, the settlement ends 0 TNGN / 0 USDT, and the run tag
and nonce are consumed.

## Honest limits (read first)

- **Not a closed loop.** Textile has NO Celo Sepolia corridor
  (mainnet-only), so there is no USDT -> cNGN conversion on Sepolia.
  The close settles in the stand-in TNGN ("Sepolia Test Naira",
  `0x3D9B49d4730eB8882c793d7750187B74eE26fb88`), NOT real cNGN.
- **Not a counted or independent payout.** The payout goes to
  RECIPIENT-DEV (`0xC933D26230F9D2124b315b037c71d7DC7271EFBF`, TEST/DEV only). The independent
  recipient is still TBD.
- **Not a session-key close.** The close was executed by the lender
  EOA (documented fallback). The Altana session is BLOCKED (S3/S4
  deterministic relay nonce refusal), so no session key exists.
- **Fixture-only verifier.** The Groth16 verifier
  (`0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486`) is built from a fixture-only zkey
  (single-operator setup), not a trusted setup — never use it for real
  financing.
- What this run proves on Sepolia is the per-quote binding (S2/S4)
  plus the exact-advance payout mechanics.

## Deployment under test (live Sepolia)

| Field | Value |
|---|---|
| Settlement (`InvoiceCloseCelo`) | `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` (tasks S1/S1b) |
| Groth16 verifier | `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` (fixture-only zkey) |
| Delegate source | registry `0x8004A818BFB912233c491871b3d84c89A494BD9e`, agentId `1252` (NOT the orphan 1253) |
| currentDelegate() before | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (the agent wallet) |
| currentDelegate() after | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (the agent wallet — unchanged) |
| config.payout | `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` — RECIPIENT-DEV, **TEST/DEV only, never an independent recipient** |
| config.cngn | `0x3D9B49d4730eB8882c793d7750187B74eE26fb88` — "Sepolia Test Naira" / TNGN stand-in, **Sepolia ONLY, NOT cNGN, NOT a real stablecoin** |
| config.usdt | `0xd077A400968890Eacc75cdc901F0356c943e4fDb` — real Sepolia USDT |
| Lender (governed funder, close sender) | `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` |

## Run economics (1 USDT run size)

| Field | Value |
|---|---|
| amountIn | `1,000,000` raw (1 USDT, 6 decimals) |
| face | `1,829,328,137` raw — the smallest integer face whose 80% covers the advance (0.8 x 1,829,328,137 = 1,463,462,509.6) |
| advance | `1,463,462,509` raw TNGN (exactly 1,463.46 units) |
| business | `7` |
| asset | uint160(TNGN stand-in) |
| nonce (fresh) | `1796620133634` (not an S2/S4 nonce) |
| tag (fresh) | `3653462144775029696539141870670799995472323142835448910185303990296268158485` |
| quote digest | `0x4a0f5359b9493d5e3cf1ae29eeff306d03fb8c013763952a6fedf83b4c43ae2a` |
| Proof generation | `7120` ms; local + live Sepolia verifier: `true` |

## Pre-flight (read-only, before any tx)

- Chain `11142220`; settlement TNGN before `0`; settlement USDT before `0`.
- Lender TNGN before `100000000000` raw (100,000 TNGN, the minted supply).
- Recipient TNGN before `0` raw.
- Fresh tag/nonce unconsumed before the run (`financed` / `usedQuote` false).

## Per-leg table

| Leg | Tx | Block | Gas used | Cost | Outcome |
|---|---|---|---|---|---|
| Proof | off-chain (generated fresh for these economics; verified against the live Sepolia verifier before use, 7120 ms) | — | — | 0 | verifies on live verifier |
| Quote + Accept | off-chain EIP-712 (lender-signed Quote, agent Accept by the current delegate; quote digest `0x4a0f5359b9493d5e3cf1ae29eeff306d03fb8c013763952a6fedf83b4c43ae2a`) | — | — | 0 | signed by lender + agent wallet |
| Funding | `0x32da1af9e93f81cd2452b19cd207582ec52fd5c5b3b2c0fff4a000bbfe93fdce` | 43336157 | 51627 | 0.00258140 CELO | lender -> settlement, exactly `1,463,462,509` raw TNGN |
| Close (lender EOA fallback) | `0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701` | 43336158 | 413973 | 0.02069906 CELO | status `success` — settled |
| Payout | (in the close tx) | 43336158 | — | — | recipient +exactly `1,463,462,509` raw TNGN; settlement 0 TNGN / 0 USDT after |

## Post-run verification (independent read calls)

| Check | Value |
|---|---|
| Recipient TNGN after | `1463462509` raw (before `0`; delta exactly `1,463,462,509`) |
| Settlement TNGN after | `0` |
| Settlement USDT after | `0` (excess leg returned 0 — the settlement held 0 USDT) |
| Lender TNGN after | `98536537491` raw (before minus exactly the advance) |
| financed(tag) after | `true` |
| usedQuote(nonce) after | `true` |
| currentDelegate() after | `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (agent wallet — unchanged) |

## Spend

Total spend for this run: **0.02328047 CELO** (23280465600000000 wei) — under the brief's ~0.1 CELO stop. (Funding + close, lender EOA; no agent tx in this task.)

## Verdict

**PASS.** The recorded Sepolia run settled: proof verified on the
live Sepolia verifier, lender-signed quote + agent Accept, settlement
funded with exactly the advance, close() executed by the lender EOA
(documented Altana fallback) and succeeded, recipient
RECIPIENT-DEV (TEST/DEV only) received exactly 1,463,462,509 raw
stand-in TNGN, the settlement ends 0 TNGN / 0 USDT, and the run tag
and nonce are consumed. This is not a closed loop, not a Textile
conversion, not real cNGN, and not a counted/independent payout —
see the honest-limits section above.
