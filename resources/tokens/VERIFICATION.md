# Token verification — Celo mainnet (read-only)

Verified 2026-12-06 23:44–23:46 WAT on the Anvil fork of Celo mainnet
(127.0.0.1:8545, chain 42220, fork block ~84,695,562). Method: `cast code`
(byte length) + `cast call symbol()` / `decimals()` against the fork RPC.
No state changed; no funds moved.

## Result: all 8 addresses have code; no mismatches

| Token | Address | Code (hex chars) | `symbol()` | `decimals()` | Status |
|---|---|---|---|---|---|
| IDRX | `0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22` | 280 | `IDRX` | 2 | VERIFIED |
| wARS | `0x0DC4F92879B7670e5f4e4e6e3c801D229129D90D` | 280 | `wARS` | 18 | VERIFIED |
| wBRL | `0xD76f5Faf6888e24D9F04Bf92a0c8B921FE4390e0` | 280 | `wBRL` | 18 | VERIFIED |
| wMXN | `0x337E7456B420bD3481e7FA61fA9850343d610d34` | 280 | `wMXN` | 18 | VERIFIED |
| wCOP | `0x8a1D45e102e886510e891d2Ec656a708991e2D76` | 280 | `wCOP` | 18 | VERIFIED |
| USDT | `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` | 3,543 | `USD₮` | 6 | RE-CONFIRMED (matches Phase 0) |
| cNGN | `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` | 3,495 | `cNGN` | 6 | RE-CONFIRMED (matches Phase 0) |
| Textile LimitOrderReactor | `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` | 10,948 | — | — | RE-CONFIRMED (matches Phase 0) |

Cross-checks: addresses match the Loops page token list
(`resources/loops/page.md`) and the x402 skill token table
(https://x402.celo.org/skill.md) exactly. wFIAT 18 decimals confirmed as the
task stated; IDRX is 2 decimals (not 18 — the task did not claim otherwise).

## Notes

- The four wFIAT tokens (wARS/wBRL/wMXN/wCOP) return identical bytecode
  (sha256 `d4333e15afc026d36a10f37775c54d6e3df81a5795380d8fb94fd1908a48179e`
  for all four); IDRX bytecode differs
  (`7cd38440ecf33f7d522c9a2759744ccd37a60051158aa67084c8104d4ee09f37`).
  Identical bytecode + distinct addresses + distinct symbols is consistent
  with the Ripio wFIAT family sharing one implementation (proxy/clone
  pattern). The implementation address behind any proxy was NOT verified —
  same caveat as the Phase 0 registry proxies.
- wPEN `0x4F34c8b3b5FB6D98Da888F0feA543d4d9C9F2eBE` and wCLP
  `0x61D450a098b6a7f69fC4b98CE68198fe59768651` appear only in the x402 skill
  table; they were NOT re-checked on-chain in this pass — UNVERIFIED here,
  recorded from https://x402.celo.org/skill.md.
- USDT symbol on-chain is `USD₮` (with the ₮ glyph); the x402 table's EIP-712
  domain name for USDT is `Tether USD` — the two are different fields; use the
  domain name when signing, per the x402 skill.
- Altana Celo KeyStore `0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c` also returns
  code on the fork (8,756 bytes) — see `wallets/ALTANA.md`.
