# test

Forge (Foundry) tests. No UI lives here or anywhere in this repo.

- `InvoiceCloseCelo.t.sol` — Phase 4, Task 4.1 fork tests (3 tests).
  Run from the repo root against the Anvil fork of Celo mainnet
  (chain 42220), which carries the real USDT/cNGN token contracts:
  `forge test --match-contract InvoiceCloseCeloTest --ffi --fork-url http://127.0.0.1:8545`
  `--ffi` is required: each test generates a fresh real Groth16 proof via
  `gen-proof.cjs`, because the proof binds the EIP-712 quote digest, which
  depends on the deployed contract address. The fork URL is required:
  without it the USDT/cNGN contracts do not exist.
- `gen-proof.cjs` — node helper used by the test via `vm.ffi`: generates a
  real Groth16 proof for given (face, business, asset, advance, quote) and
  prints the ABI-encoded proof as hex text.
