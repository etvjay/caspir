# Ripio wFIAT + Ramps + cNGN — digest

Fetched 2026-12-06 23:47–23:48 WAT. All facts cite their source.

## Sources

- https://www.ripio.com/es/wfiat
- https://docs.ripio.com/ramps-api/overview/introduction
- https://cngn.co/
- Ramp link format (from `resources/loops/page.md`, Stablecoin Corridors
  resources): `https://ramp.ripio.com/?country=AR&chain=42220&token=<redacted>&amount=10000&address=0x...`
- x402 asset table (https://x402.celo.org/skill.md) for the wFIAT addresses

## wFIAT (Ripio)

"Una sola integración para crecer en cripto en América Latina. Cuentas
virtuales, stablecoins locales y pagos — todo en una misma capa de
infraestructura." wFIAT = 1:1 local-currency stablecoins: deposit local fiat
(bank transfer, PIX, SPEI) → wFIAT mints 1:1 (funds custodied in regulated
liquid instruments) → operate on-chain (transfer, swap, pay, yield) → burn
the token to receive local fiat in a bank account. Deep liquidity in USDT/USDC
pairs via Ripio. 8 countries (AR, BR, CO, CL, PE, MX, UY, US); 12 years
operating, +28M users reached, +2.5K institutional clients. Compliance: SOC 1
and SOC 2 Type II, CCSS Level III; Argentina VASP (CNV) + PSP (Central Bank);
Brazil awaiting BCB authorisation; Mexico PSAV (SAT); Colombia VASP (UIAF);
USA money-transmitter licence (Florida) + MSB (FinCEN).
— https://www.ripio.com/es/wfiat

Collateral attestations (page, certified by local public accountants):
wBRL 719,448 issued at 31/03/2026, backing R$ 809,597.28 in a Brazilian bank
account; wCOP 104,898,654 issued, backing COP 107,966,549.02; wARS
973,000,960.19 issued, backing ARS 1,036,276,284. First Chainlink price feed
for wFIAT on Ethereum mainnet (BRL/USD, 26 Mar 2026). wFIAT deployed on
Gnosis, Polygon, BSC; Uniswap USDC/wFIAT pairs on Base and WorldChain.
— https://www.ripio.com/es/wfiat

Celo mainnet wFIAT addresses (verified on-chain in `resources/tokens/VERIFICATION.md`):

| Token | Address | Decimals | Symbol check |
|---|---|---|---|
| wARS | `0x0DC4F92879B7670e5f4e4e6e3c801D229129D90D` | 18 | `wARS` |
| wBRL | `0xD76f5Faf6888e24D9F04Bf92a0c8B921FE4390e0` | 18 | `wBRL` |
| wMXN | `0x337E7456B420bD3481e7FA61fA9850343d610d34` | 18 | `wMXN` |
| wCOP | `0x8a1D45e102e886510e891d2Ec656a708991e2D76` | 18 | `wCOP` |
| wPEN | `0x4F34c8b3b5FB6D98Da888F0feA543d4d9C9F2eBE` | 18 | (x402 table only — on-chain symbol NOT re-checked this pass) |
| wCLP | `0x61D450a098b6a7f69fC4b98CE68198fe59768651` | 18 | (x402 table only — on-chain symbol NOT re-checked this pass) |

All four re-checked tokens share identical bytecode (same implementation /
proxy pattern — see tokens verification). IDRX
`0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22` is a separate token: symbol
`IDRX`, **2 decimals**, distinct bytecode.

## Ripio Ramps API

"Ripio Ramps API is a RESTful interface that enables partners to integrate
On-Ramp (fiat to crypto) and Off-Ramp (crypto to fiat) services… customer
management, KYC flows, real-time quotes, and transaction tracking via
OAuth2-authenticated API calls or an embeddable Widget." Two integration
paths: REST API directly (build your own UI) or embeddable Widget; same
underlying service, same countries/payment methods. Covers Argentina, Mexico,
Colombia payment methods (see Countries & payment methods page).
— https://docs.ripio.com/ramps-api/overview/introduction

Ramp link format (Loops page): `https://ramp.ripio.com/?country=AR&chain=42220&token=<redacted>&amount=10000&address=0x...`
— i.e. country + chain 42220 + token + amount + destination address as query
params. Recorded as given in `resources/loops/page.md`; the live ramp page
itself was NOT fetched (UNVERIFIED beyond the Loops page quote).

## cNGN

"cNGN — Compliant Naira Stablecoin. Naira is Onchain. It functions as a
reliable and secure settlement rail with universal access." Build with cNGN:
API/SDK, wallet infrastructure, bridge, minting and burning. App at
app.cngn.co. — https://cngn.co/ (marketing page; thin — no addresses, rates
or API details on the landing page itself).

cNGN on Celo: `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f`, 6 decimals, symbol
`cNGN` (verified on-chain, see tokens verification). Issued by Wrapped CBDC
Ltd with the Africa Stablecoin Consortium (x402 landing page). On Textile FX,
cNGN/USDT is live on Celo (and on BSC + Ethereum); on BSC testnet cNGN is
issued by the cNGN team (6 decimals) against the BNB faucet USDT (18
decimals). — x402 landing page; Textile app FAQ; Textile testnet page.
