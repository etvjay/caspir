# src/contracts

Solidity contracts for the Scoped-on-Celo build. No UI lives here or anywhere in this repo.

- `InvoiceCloseCelo.sol` — Phase 4 settlement contract (Task 4.1): pays the
  exact cNGN advance and returns excess USDT in the same flow, reverting
  when converted cNGN is below the advance. No Uniswap step — the conversion
  is done by the Altana session key through Textile before `close()`.
- `Deployment.s.sol` — forge deployment script (Anvil fork only).
- `DEPLOYMENT.md` — fork deployment record (address + tx).
- `POOL_PROBE.md` — Task 1 Uniswap pool probe outcome (cited, not re-probed).
