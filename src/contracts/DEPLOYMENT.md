# InvoiceCloseCelo deployment — Anvil fork

Phase 4, Task 4.1. Local Anvil fork only; no mainnet, no real funds, no real keys.

## Deployment

| Field | Value |
|---|---|
| Contract | `InvoiceCloseCelo` (`src/contracts/InvoiceCloseCelo.sol`) |
| Address | `0x33E45b187da34826aBCEDA1039231Be46f1b05Af` |
| Transaction hash | `0x6d6d1a072946cce909348a5642650bcd99b5c21faa698cb9a7bb16c3ecddcedd` |
| Network | Anvil fork of Celo mainnet, `http://127.0.0.1:8545` |
| Chain ID | 42220 |
| Block | 84695566 |
| Deployer | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` (Anvil default test account 0) |
| Status | 1 (success) |
| Gas used | 910,066 |
| Deployed code | 2,830 bytes (`eth_getCode` non-empty, verified) |
| Deployed | 2026-12-07 ~00:40 WAT |
| Anvil | PID 3367 (fork block 84,691,721 at start; current 84,695,566) |

Command (from repo root):

```bash
export PATH="$HOME/.foundry/bin:$PATH"
forge script src/contracts/Deployment.s.sol:DeployInvoiceCloseCelo \
  --rpc-url http://127.0.0.1:8545 --unlocked \
  --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --broadcast
```

## Config (as deployed, all defaults)

| Field | Value |
|---|---|
| governed (close caller) | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` (Anvil account 1, lender) |
| payout (recipient) | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` (Anvil account 2) |
| lenderSigner | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` |
| verifier | `0x9c65f85425c619A6cB6D29fF8d57ef696323d188` (Phase 1 Groth16Verifier) |
| USDT | `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` |
| cNGN | `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` |
| issuerX / issuerY | fixture test-vector issuer (secret `Buffer.alloc(32, 12)`) |
| business | `7` (fixture) |
| maxInput | `1_000_000_000` (1000 USDT, raw units) |

The payout here is an Anvil test account for fork flow-testing only — NOT
an independent recipient and NOT RECIPIENT-DEV. A counted payout needs the
named, consented, independent recipient (still TBD).

## On-fork verification

- `eth_getCode` at the address: non-empty (2,830 bytes).
- `financed(123)` → `false`, `usedQuote(1)` → `false` (fresh state).
- Full close behaviour is covered by the forge test suite
  (`forge test --match-contract InvoiceCloseCeloTest --ffi --fork-url
  http://127.0.0.1:8545`): exact cNGN advance + USDT excess return,
  revert when converted cNGN < advance, no tag/nonce replay.

## Fixture-only zkey — NOT a trusted setup

The verifier was built from a fixture-only zkey (single-operator setup).
Never use this deployment, or its verifier, for real financing.
