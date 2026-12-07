# InvoiceCloseCelo deployment — Anvil fork

Phase 4, Task 4.1. Local Anvil fork only; no mainnet, no real funds, no real keys.

## DO NOT USE — superseded deployments

- **`0x33E45b187da34826aBCEDA1039231Be46f1b05Af` — DO NOT USE.** Task 4.1
  code: no deadline check, no Accept/delegate check, no binding checks
  of any kind. It still has code on the fork, but it is an **unbound
  close** — any test or trace run against it proves nothing about
  per-quote binding. Downstream tasks must use the current bound
  deployment below (`0xA21DDc…`). If you arrived here from an old note
  naming `0x33E45b…`, that note is stale.
- **`0x0c626FC4A447b01554518550e30600136864640B` — SUPERSEDED.** Task 3.2
  binding build, but fail-open: `close()` skipped the `Accept` check
  when no delegate source was configured. Superseded by the fix-round-1
  build (`0xA21DDc…`, fail-closed). Do not use it for the Task 5.1
  negative control.

Current bound deployment: **`0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94`**
(see "Redeployment — Task 3.2 fix round 1" at the end of this file).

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

## Redeployment — current fork (Task 3.2, 2026-12-07 ~01:15 WAT)

The 23:55 WAT Anvil restart (PID 1817) lost the deployment above:
`eth_getCode` at `0x33E45b…` returned `0x` on the current fork (verified
01:13 WAT). Redeployed from the unchanged Task 4.1 contract (no binding
checks yet — those land later in this task, with a further redeploy).

| Field | Value |
|---|---|
| Contract | `InvoiceCloseCelo` (`src/contracts/InvoiceCloseCelo.sol`, Task 4.1 code) |
| Address | `0x33E45b187da34826aBCEDA1039231Be46f1b05Af` (same address as before — deterministic: same deployer, same nonce sequence on the fresh fork) |
| Transaction hash | `0x057a7aac384b36376265854ac9f1a02955121a9b83b26e2540bff8362ea699a3` |
| Network | Anvil fork of Celo mainnet, `http://127.0.0.1:8545` |
| Chain ID | 42220 |
| Block | 84700587 |
| Deployer | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` (Anvil default test account 0) |
| Status | 1 (success) |
| Gas used | 910,066 |
| Deployed code | 2,830 bytes (`eth_getCode` non-empty, verified) |
| Verifier | `0x7Cf4be31f546c04787886358b9486ca3d62B9acf` (Task 3.2 redeploy, see `src/proof/DEPLOYMENT.md`) |
| Agent | agentId `10310`, agent wallet `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (see `src/identity/REGISTRATION.md`) |
| Anvil | PID 1817 (fork block 84,700,585 at first check) |

Command (from repo root; `VERIFIER` override required — the script default
was updated to the new verifier address after this run):

```bash
export PATH="$HOME/.foundry/bin:$PATH"
VERIFIER=0x7Cf4be31f546c04787886358b9486ca3d62B9acf \
forge script src/contracts/Deployment.s.sol:DeployInvoiceCloseCelo \
  --rpc-url http://127.0.0.1:8545 --unlocked \
  --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --broadcast
```

Config unchanged from the table above (governed/payout/lenderSigner =
Anvil accounts 1/2/1, issuer fixture, business 7, maxInput
1,000,000,000). The `close()` here is still the Task 4.1 build: no
deadline check, no Accept/delegate check — do not treat a close on this
deployment as fully bound until the Task 3.2 redeploy.

## Redeployment — Task 3.2 binding build (2026-12-07 ~01:35 WAT)

After the binding checks landed (`04d6100`), the settlement was
redeployed with the new code and the delegate source wired in the same
run. The 01:15 WAT deployment above (Task 4.1 code, unbound) is
superseded — it still has code on the fork, but it is NOT the bound
deployment.

| Field | Value |
|---|---|
| Contract | `InvoiceCloseCelo` (`src/contracts/InvoiceCloseCelo.sol`, Task 3.2 binding build) |
| Address | `0x0c626FC4A447b01554518550e30600136864640B` |
| Create tx | `0x4b5c7e3fb9c0ef900bde1d5e9570635aa860fb78a35a55a205292cc6d85a7dd8` |
| Create block | 84700588 |
| Create gas used | 1,046,504 |
| Deployed code | 3,461 bytes (`eth_getCode` non-empty, verified) |
| setDelegateSource tx | `0x4a33343dfc2ce6885c08fc731a291011f32f80457d2ac0cad31d8f09e4191fb3` (from governed `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`, block 84700589, status 1, gas 69,840; `DelegateSourceSet` event emitted) |
| Network | Anvil fork of Celo mainnet, `http://127.0.0.1:8545` |
| Chain ID | 42220 |
| Deployer | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` (Anvil default test account 0) |
| Status | 1 (success) |
| Verifier | `0x7Cf4be31f546c04787886358b9486ca3d62B9acf` (unchanged) |
| Delegate source | registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`, agentId `10310` |
| Anvil | PID 1817 |

On-fork verification (cast, 01:35 WAT):

- `currentDelegate()` → `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (the
  registered agent wallet).
- `delegateRegistry()` → `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`;
  `delegateAgentId()` → `10310`.
- `financed(<tag>)` / `usedQuote(<nonce>)` fresh (new deployment).

Command (from repo root):

```bash
export PATH="$HOME/.foundry/bin:$PATH"
AGENT_ID=10310 \
forge script src/contracts/Deployment.s.sol:DeployInvoiceCloseCelo \
  --rpc-url http://127.0.0.1:8545 --unlocked \
  --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --broadcast
```

This is the deployment Task 5.1's negative control must run against.
It is still NOT a fully bound close in the submission sense: the guards
are proven by `test/PerQuoteBinding.t.sol` (6/6), but the recorded
replacement trace is Task 5.1's job.

> **SUPERSEDED by the Task 3.2 fix-round-1 redeploy below
> (`0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94`).** This build is
> fail-open: `close()` skips the `Accept` check when no delegate source
> is configured (review Finding 1, Critical). Do not use it for the
> Task 5.1 negative control; use `0xA21DDc…`.

## Fixture-only zkey — NOT a trusted setup

The verifier was built from a fixture-only zkey (single-operator setup).
Never use this deployment, or its verifier, for real financing.

## Redeployment — Task 3.2 fix round 1 (2026-12-07 ~01:50 WAT)

After the fix-round-1 changes landed (`6b967e1`: fail-closed `close()`,
one-time validated `setDelegateSource`, distinct binding errors), the
settlement was redeployed with the new code and the delegate source wired
in the same run. The 01:35 WAT deployment above (`0x0c626F…`, Task 3.2
binding build) is superseded — it still has code on the fork, but it is
the fail-open build; see the DO-NOT-USE block at the top of this file.

| Field | Value |
|---|---|
| Contract | `InvoiceCloseCelo` (`src/contracts/InvoiceCloseCelo.sol`, Task 3.2 fix-round-1 build) |
| Address | `0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94` |
| Create tx | `0x36fb04520795996311e36566389eb8a5650722e90d5cc14439d92491faf17dc0` |
| Create block | 84700590 |
| Create gas used | 1,089,336 |
| Deployed code | 3,659 bytes (`eth_getCode` non-empty, verified) |
| setDelegateSource tx | `0xdcf61bf56441aa7d038b70e4ac2f336fd3a12fd705ef61e2c1c63f4d63a27e03` (from governed `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`, block 84700591, status 1, gas 72,644; `DelegateSourceSet` event emitted) |
| Network | Anvil fork of Celo mainnet, `http://127.0.0.1:8545` |
| Chain ID | 42220 |
| Deployer | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` (Anvil default test account 0) |
| Status | 1 (success) |
| Verifier | `0x7Cf4be31f546c04787886358b9486ca3d62B9acf` (unchanged) |
| Delegate source | registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`, agentId `10310` |
| Anvil | PID 1817 |

On-fork verification (cast, 01:50 WAT):

- `currentDelegate()` → `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (the
  registered agent wallet).
- `delegateRegistry()` → `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`;
  `delegateAgentId()` → `10310`.
- `financed(<tag>)` / `usedQuote(<nonce>)` fresh (new deployment).

Command (from repo root; `Deployment.s.sol` now reverts without
`AGENT_ID` — verified by dry run before this broadcast):

```bash
export PATH="$HOME/.foundry/bin:$PATH"
AGENT_ID=10310 \
forge script src/contracts/Deployment.s.sol:DeployInvoiceCloseCelo \
  --rpc-url http://127.0.0.1:8545 --unlocked \
  --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --broadcast
```

This is the deployment Task 5.1's negative control must run against.
It is still NOT a fully bound close in the submission sense: the guards
are proven by `test/PerQuoteBinding.t.sol` (11/11) and
`test/InvoiceCloseCelo.t.sol` (8/8), but the recorded replacement trace
is Task 5.1's job.

## Redeployment — Task 5.1 recorded trace (2026-12-07 ~02:20 WAT)

For the recorded negative control the verifier and settlement were
deployed FRESH (the test self-deploys via forge on every run, so the
addresses below are the latest run's; re-running
`node --test tests/replacement.test.cjs` redeploys again). The bound
deployment `0xA21DDc…` was NOT used: its `config.payout` is Anvil
account 2 (constructor-only, no setter) and it holds leftover 170M
cNGN + 25M USDT from Task 4.2's refusal-test setup funding.

| Field | Value |
|---|---|
| Groth16 verifier (Phase 1, redeployed) | `0x8E45C0936fa1a65bDaD3222bEFeC6a03C83372cE` |
| Verifier create tx | `0xbff8a7f909686b066ff906c074cb818ad316653a46f5f865596a12e452dfac93` |
| Settlement (Phase 4, redeployed) | `0xbee6ffc1e8627f51ccdf0b4399a1e1abc5165f15` |
| Settlement create tx | `0x6afc9f79370a9ac2b2f5d6063a5a69a38989c27e8562b9d6916438886546d683` |
| setDelegateSource tx | `0xa5fcad7179c7b02a2bfee31f90f1996c8b36c94d22dda906b9198f0dae6f0207` |
| config.payout | `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` — RECIPIENT-DEV, TEST/DEV only, never an independent recipient |
| Delegate source | registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`, agentId `10310` |
| Anvil | PID 1817, fork block 84,700,657 at run start |

Recorded trace (full detail in `evidence/replacement.md`): denials (a)
`WrongQuoteHash` tx `0x98ce8cd5863ee19d1dbc7db51daa57fa16a5c8e6c4078c859e8e66fa2d3a8db3`,
(b) `WrongQuoteHash` tx `0xe190912f738e1a0644cc686a6976a4c8807fca46440e04d5c52c86cc455f6b91`,
rotation tx `0x6838e9e9fd3508440267acb44540d4c2380e2ebe9f86a21ac9c6bcf89fe3aa9d`
(agent wallet `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` →
`0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A`, same agentId 10310), denial
(c) `AcceptNotCurrentDelegate` tx
`0x074d6a7d71abd918a7698d7bda7dbb7cd293b201b1ba28ef2f0c43c78d086c18`,
replacement close tx `0x6b920f8ddafaa0b6c1b60653c3863e673f61c127473a468a46fd0f7cdd082511`
(block 84,700,665, tag `celo_6da5a2dee2e2`): exactly 160,000,000 cNGN
to RECIPIENT-DEV (test/dev) + 25,000,000 USDT excess back to the
lender. Delegate restored to the agent wallet after the run (rotate-back
tx `0xa7e4887f68701820c500e7c0dc47e0d8ffc8cd497e860212f23676c6dc21a599`).
Verdict: PASS — the close is now fully bound in the recorded-trace
sense. This does NOT make it a counted payout: RECIPIENT-DEV is
test/dev, the independent recipient is still TBD.

> Correction (final-branch review I-1, 2026-12-07 01:45 WAT): the trace
> above is the EARLIER run (the one reviewed at Task 5.1 commit `87eb896`,
> fork block 84,700,657 at run start). The run now in
> `evidence/replacement.md` and pinned in `evidence/LEDGER.md` is a LATER
> REGENERATED run of the same trace (blocks 84700674–84700679; replacement
> close `0x54c617ebc6c21fcc7a54f09f7d583270d3d94ae2590a944528f8647f9cb197dc`,
> block 84700678; denials `0x9a479581…`, `0x1dba9a31…`, `0x94cd48d2…`;
> rotation `0xfca96634…`). Both runs exist on the fork and paid the same
> amounts to the same TEST/DEV recipient; the LEDGER cites the latest run.

## Sepolia deployment — task S1 (2026-12-07 ~05:24 WAT) — BLOCKED

**Status: NOT DEPLOYED.** The settlement deployment on Celo Sepolia
(chain 11142220, RPC `https://celo-sepolia.drpc.org`) reverts in the
constructor, so there is no Sepolia `InvoiceCloseCelo` address, no create
tx, and no `setDelegateSource` tx. No gas was spent on the settlement
attempt: `forge script --broadcast` simulates first and refuses to
broadcast a failing simulation (owner balance unchanged at
0.973649049999979000 CELO across both `forge script` runs below — the
dry run and the `--broadcast` run; the two `--private-keys` flag forms
that failed to parse never reached simulation).

### Root cause (verified, not inferred)

`InvoiceCloseCelo`'s constructor requires code at the USDT and cNGN
addresses:

```solidity
require(
    cfg.verifier.code.length != 0 && cfg.usdt.code.length != 0 && cfg.cngn.code.length != 0
);
```

The script hardcodes the MAINNET token addresses
(USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`,
cNGN `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f`), and on Sepolia both
return `eth_getCode` = `0x` (verified live 2026-12-07 ~05:23 WAT).
The deployment therefore reverts before any state is created. This is
NOT the limitation the brief assumed: the brief said deployment would
succeed and only `close()` settlement would be blocked at the ERC-20
transfer step. In fact the constructor blocks the deployment itself —
there is no Sepolia settlement to test binding against (tasks S2/S5 are
blocked on this until a decision is made).

Exact revert, from the `forge script` trace (dry run and `--broadcast`
run, identical):

```
[132876] → new <unknown>@0x3D9B49d4730eB8882c793d7750187B74eE26fb88
  └─ ← [Revert] call to non-contract address 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e
└─ ← [Revert] EvmError: Revert
Error: script failed: EvmError: Revert
```

### Intended config (never deployed — recorded so the retry is exact)

| Field | Value |
|---|---|
| governed (close caller) | `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` (lender) |
| payout (recipient) | `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` — RECIPIENT-DEV, TEST/DEV only, never an independent recipient |
| lenderSigner | `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` (lender) |
| verifier | `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` (Sepolia verifier, task S1 — see `src/proof/DEPLOYMENT.md`) |
| USDT | `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` (mainnet address — **no code on Sepolia**; the blocking address) |
| cNGN | `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` (mainnet address — **no code on Sepolia**) |
| issuerX / issuerY | fixture test-vector issuer (secret `Buffer.alloc(32, 12)`), as in `Deployment.s.sol` |
| business | `7` (fixture) |
| maxInput | `1_000_000_000` (1000 USDT, raw units) |
| delegate source (intended) | registry `0x8004A818BFB912233c491871b3d84c89A494BD9e`, agentId `1252` |
| deployer (intended) | `0x32DBeA56742A41fBAE70252DCd46847720086c69` (owner) |

### Commands attempted (from repo root; keys read at run time, never printed)

```bash
export PATH="$HOME/.foundry/bin:$PATH"
VERIFIER=0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486 \
GOVERNED=0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78 \
PAYOUT=0xC933D26230F9D2124b315b037c71d7DC7271EFBF \
LENDER_SIGNER=0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78 \
DELEGATE_REGISTRY=0x8004A818BFB912233c491871b3d84c89A494BD9e \
AGENT_ID=1252 \
forge script src/contracts/Deployment.s.sol:DeployInvoiceCloseCelo \
  --rpc-url https://celo-sepolia.drpc.org --broadcast \
  --private-keys "$(cat wallets/owner.key)" --private-keys "$(cat wallets/lender.key)" \
  --sender 0x32DBeA56742A41fBAE70252DCd46847720086c69
```

Notes: a dry run without `--broadcast` (owner key only) reverted
identically first. Two `--private-keys` flag forms were tried before the
working one: a single comma-separated value failed with
`Failed to decode private key`, and two space-separated values failed
with `encode length mismatch: expected 0 types, got 1` (forge 1.10.1);
repeated `--private-keys` flags parse correctly. This flag issue is
moot for the outcome — the deployment reverts in simulation before any
broadcast, so the second (lender) signer is never reached.

### What was NOT done (per brief constraints)

- No USDT/cNGN env overrides were added and no test/fake token was
  deployed (parent instruction).
- `src/contracts/InvoiceCloseCelo.sol` was NOT changed.
- No `close()` was attempted or presented as settled on Sepolia — there
  is no settlement contract to call.

### Decision needed (for the coordinator / Jason)

One of these must be chosen before tasks S2/S5 can run on Sepolia:

1. Deploy minimal ERC-20 stand-ins for USDT/cNGN on Sepolia and deploy
   the settlement against them (breaks "same artifact/config as the
   fork"; the constructor check then passes, but `close()` settles in
   stand-in tokens, not real USDT/cNGN — binding checks still fully
   testable, settlement still not real).
2. Change the constructor to drop the `usdt`/`cngn` code-length check
   (or make it Sepolia-conditional) and redeploy the same script —
   a contract change, needs review; binding checks unaffected.
3. Accept no Sepolia settlement and run S2/S5 binding checks against
   the fork deployment only (fork is dead — Anvil PID 1817 died
   ~05:05 WAT — so this needs a fork restart, which task S1 was told
   not to do).

No Sepolia settlement address exists, so `SEPOLIA_SETTLEMENT_ADDRESS`
is unset and the settlement test in `tests/sepolia-deploy.test.cjs`
fails (1 fail) until one of the above lands.

## Sepolia deployment — task S1b (2026-12-07 ~05:37–05:47 WAT) — DEPLOYED

**Status: DEPLOYED.** The settlement retry under coordinator Ruling 19:
real Sepolia USDT for the USDT leg, a clearly-labelled stand-in ERC-20
("Sepolia Test Naira" / TNGN) for the cNGN leg, and USDT/CNGN env
overrides in `Deployment.s.sol` (mainnet defaults preserved).
`src/contracts/InvoiceCloseCelo.sol` was NOT changed — the settlement
contract is byte-identical to the fork build (deployed code 3,659 bytes,
same as the fork fix-round-1 deployment).

**Deviation (Ruling 19), stated in full:** a Sepolia `close()` settles
in stand-in TNGN, NOT real cNGN — there is no cNGN on Sepolia. Textile
is NOT RUNNABLE on Sepolia (no Celo Sepolia corridor), so the
Textile/Altana conversion step cannot run here either; the S5 Sepolia
run can only test binding + payout mechanics with pre-funded stand-in
TNGN. Nothing here is a real stablecoin, real financing, or a counted
payout: the recipient is RECIPIENT-DEV (TEST/DEV only), the independent
recipient is still TBD.

### Stand-in token — "Sepolia Test Naira" (TNGN)

| Field | Value |
|---|---|
| Contract | `SepoliaTestNaira` (`src/contracts/SepoliaTestNaira.sol`) — minimal self-contained ERC-20, owner-only mint |
| Address | `0x3D9B49d4730eB8882c793d7750187B74eE26fb88` |
| Create tx | `0x61fb8b68d0a0e0ca7fecb84cec994049aca9745d8fd93e49123cd97b285f60db` |
| Create block | 43333908 |
| Create status / gas | 1 (success) / 441,309 |
| Mint tx | `0xa12ea7cac15142e51c9fafb5039410f45a4e8b2cd8c607d84ee7bdb5ce78314c` (100,000 TNGN to the lender, same block 43333908, status 1, gas 68,332) |
| Network | Celo Sepolia, `https://celo-sepolia.drpc.org` |
| Chain ID | 11142220 |
| Deployer / owner | `0x32DBeA56742A41fBAE70252DCd46847720086c69` (owner) |
| Effective gas price | 50.000000001 gwei (both txs) |
| Cost | 0.02548205 Sepolia CELO total (create 0.02206545 + mint 0.0034166; owner 0.97364905 → 0.94816700 CELO) |
| Deployed code | ~1,796 bytes (`eth_getCode` non-empty, verified) |
| Deployed | 2026-12-07 ~05:37 WAT |

Note: the stand-in address `0x3D9B49…` is the same address the S1
simulation predicted for the settlement CREATE — coincidence, not a
collision: it is the next CREATE address for the owner after the S1
verifier deployment (the S1 settlement attempts reverted in simulation
and consumed no nonce), and the token deployment consumed that nonce
first.

Command (from repo root; key read at run time from `wallets/owner.key`, never printed):

```bash
export PATH="$HOME/.foundry/bin:$PATH"
forge script src/contracts/DeploySepoliaTestNaira.s.sol:DeploySepoliaTestNaira \
  --rpc-url https://celo-sepolia.drpc.org --broadcast \
  --private-keys "$(cat wallets/owner.key)" \
  --sender 0x32DBeA56742A41fBAE70252DCd46847720086c69
```

On-chain verification (cast, 2026-12-07 ~05:37 WAT):

- `eth_getCode` at the address: non-empty.
- `name()` → `"Sepolia Test Naira"`; `symbol()` → `"TNGN"`;
  `decimals()` → `6`.
- `totalSupply()` → `100,000,000,000` raw (100,000 TNGN).
- `balanceOf(0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78)` (lender) →
  `100,000,000,000` raw.
- `owner()` → `0x32DBeA56742A41fBAE70252DCd46847720086c69`.

### Settlement — `InvoiceCloseCelo` on Sepolia

| Field | Value |
|---|---|
| Contract | `InvoiceCloseCelo` (`src/contracts/InvoiceCloseCelo.sol`, unchanged — byte-identical to the fork build) |
| Address | `0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C` |
| Create tx | `0xe6dc69217ec0b465dc76131f150ed9e69773ae4364749718eae9f53caa9498af` |
| Create block | 43333939 |
| Create status / gas | 1 (success) / 1,089,336 (exactly the fork figure) |
| setDelegateSource tx | `0xc5b13fe5fe9c6db3462ad79df66897eb20094682daeaf52229a104d1cee7090e` (from governed lender `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78`, block 43333940, status 1, gas 72,644; `DelegateSourceSet` event emitted) |
| Network | Celo Sepolia, `https://celo-sepolia.drpc.org` |
| Chain ID | 11142220 |
| Deployer | `0x32DBeA56742A41fBAE70252DCd46847720086c69` (owner) |
| Effective gas price | 50.000000001 gwei (both txs) |
| Cost | 0.05809900 Sepolia CELO total (create 0.05446680 + setDelegateSource 0.00363220; owner 0.94816700 → 0.89370020 CELO, lender 4.0 → 3.99636780 CELO) |
| Deployed code | 3,659 bytes (`eth_getCode` non-empty, verified) |
| Verifier | `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` (Sepolia verifier, task S1 — see `src/proof/DEPLOYMENT.md`) |
| Delegate source | registry `0x8004A818BFB912233c491871b3d84c89A494BD9e`, agentId `1252` |
| Deployed | 2026-12-07 ~05:42 WAT |

Command (from repo root; keys read at run time, never printed):

```bash
export PATH="$HOME/.foundry/bin:$PATH"
VERIFIER=0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486 \
GOVERNED=0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78 \
PAYOUT=0xC933D26230F9D2124b315b037c71d7DC7271EFBF \
LENDER_SIGNER=0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78 \
DELEGATE_REGISTRY=0x8004A818BFB912233c491871b3d84c89A494BD9e \
AGENT_ID=1252 \
USDT=0xd077A400968890Eacc75cdc901F0356c943e4fDb \
CNGN=0x3D9B49d4730eB8882c793d7750187B74eE26fb88 \
forge script src/contracts/Deployment.s.sol:DeployInvoiceCloseCelo \
  --rpc-url https://celo-sepolia.drpc.org --broadcast \
  --private-keys "$(cat wallets/owner.key)" --private-keys "$(cat wallets/lender.key)" \
  --sender 0x32DBeA56742A41fBAE70252DCd46847720086c69
```

### Config (as deployed on Sepolia)

| Field | Value |
|---|---|
| governed (close caller) | `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` (lender) |
| payout (recipient) | `0xC933D26230F9D2124b315b037c71d7DC7271EFBF` — RECIPIENT-DEV, TEST/DEV only, never an independent recipient |
| lenderSigner | `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` (lender) |
| verifier | `0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486` (Sepolia verifier, task S1) |
| USDT | `0xd077A400968890Eacc75cdc901F0356c943e4fDb` — REAL Sepolia USDT (`name()` "Tether USD", `decimals()` 6; on-chain `symbol()` is `"USD₮"`, not `"USDT"` as the brief stated — cosmetic only, the address is the verified Sepolia USDT) |
| cNGN (stand-in) | `0x3D9B49d4730eB8882c793d7750187B74eE26fb88` — "Sepolia Test Naira" / TNGN stand-in, Sepolia ONLY, NOT cNGN, NOT a real stablecoin |
| issuerX / issuerY | fixture test-vector issuer (secret `Buffer.alloc(32, 12)`), as in `Deployment.s.sol` |
| business | `7` (fixture) |
| maxInput | `1_000_000_000` (1000 USDT, raw units) |

The `usdt`/`cngn` config values are stored in the contract's private
`config` struct (no public accessors exist); they were verified by
reading storage slots 4 (`usdt`) and 5 (`cngn`) directly
(`cast storage`), and are asserted the same way in
`tests/sepolia-deploy.test.cjs`.

### On-chain verification (cast, independent reads against drpc Sepolia)

- `eth_getCode` at the settlement: non-empty, 3,659 bytes.
- `currentDelegate()` → `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (the
  Sepolia agent wallet).
- `delegateRegistry()` → `0x8004A818BFB912233c491871b3d84c89A494BD9e`;
  `delegateAgentId()` → `1252`.
- `financed(20261207001)` / `usedQuote(20261207001)` → `false` (fresh state).
- Config storage slots: governed / payout / lenderSigner / verifier /
  usdt / cngn all match the table above.
- `tests/sepolia-deploy.test.cjs` passes 4/4 live with
  `SEPOLIA_VERIFIER_ADDRESS`, `SEPOLIA_SETTLEMENT_ADDRESS`, and
  `SEPOLIA_TNGN_ADDRESS` set (see the S1b report).

### Fixture-only zkey warning (Sepolia)

The verifier was built from a fixture-only zkey (single-operator setup),
not a trusted setup. Never use this deployment, or its verifier, for
real financing. The Sepolia close settles in stand-in TNGN, NOT real
cNGN; Textile is NOT RUNNABLE on Sepolia.

### Task S1b spend

Total 0.08358105 Sepolia CELO (stand-in token 0.02548205 + settlement
0.05809900), well under the brief's ~0.5 CELO stop. No mainnet anything,
no real funds. Balances after: owner 0.89370020, agent 0.95117807
(unchanged), lender 3.99636780 Sepolia CELO.

## Deferred minors — Task 4.1 settlement contract (recorded 2026-12-07 01:45 WAT, final-branch review F-8)

These Task 4.1 review minors were previously recorded only in gitignored
review/ledger files; they are tracked here so they are not lost:

- **Minor 7 — tag/nonce-before-payout ordering.** Tag and nonce are consumed
  before external calls (see `InvoiceCloseCelo.sol`); the ordering relative
  to the payout itself was flagged for review and left as-is.
- **Minor 8 — cNGN remainder pooled across closes.** Any cNGN left in the
  contract after a close is pooled across closes rather than returned per
  close; no per-close remainder accounting exists.
- **Minor 9 — `Financed` event logs no USDT excess.** The event records the
  tag, quote, recipient, and advance, but not the USDT excess returned to
  the lender.
- **Minor 10 — `ffi=true` trust surface.** The Foundry config enables
  `ffi`; the test harness trusts the local scripts it shells out to.
