# Altana session — Scoped-on-Celo (Phase 3, Task 3.1)

Code: `src/authority/altana.cjs` — `createWallet(admin)`, `grantSession(wallet, agentKey, permissions)`, `revokeSession(session)`.
Tests: `tests/authority.test.cjs` (4 pass; 5th live-probe test runs only with `ALTANA_LIVE_PROBE=1`).

## Status: DESIGNED-ONLY — no live grant exists

The session is **designed, not granted**. The Altana SDK's CELO config is
hardcoded to the real relay (`https://relay.altana.network`) and public RPC
(`https://celo-rpc.publicnode.com`); there is no Anvil-fork mode (Ruling 13).
A live grant needs funded mainnet execution and cannot land on the fork.
Nothing in this task fakes a grant, a tx hash, or a KeyStore registration.

### Wallet

| Field | Value |
|---|---|
| Wallet address (counterfactual) | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` |
| Admin (fork) | Anvil default test account 0, same address (Porto-style counterfactual account — wallet address = admin signer address, same on every chain) |
| Admin (production) | Lender EOA `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` — **NOT created here; Jason-only, at run time** |
| Session key | Agent key `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (ERC-8004 agentId 10308) |
| KeyStore (Celo) | `0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c` — code present on the fork (8,756 bytes, verified 00:57 WAT) |
| KeyStore registration | **NOT REGISTERED** — no grant executed |

Correction to `wallets/ALTANA.md`: the 23:44 WAT experiment used a mistyped
admin key (`...f4f3ff80` instead of `...f4f2ff80`), so its wallet
`0x7f225583E3bCE24E0DEaA116EcFF1E552Cb74272` is that typo'd key's EOA, not
Anvil account 0. The correct fork admin/wallet is `0xf39F...` above, verified
by `client.createWallet` in this task's probe (admin signer address and wallet
address both `0xf39F...`, 00:56 WAT).

### Live-grant attempt (evidence — BLOCKED)

Attempted 2026-12-07 00:56 WAT (`/tmp/altana_grant_try.cjs`, Anvil account 0
admin, agent key as session signer, 100 USDT cap, 24h expiry). The relay
answered in 3,835 ms and **refused before any transaction**:

> `AltanaError insufficient_funds: Not enough CELO for the registration: needs about 22.755482 CELO, you have 0 CELO. Add CELO on Celo.`

No transaction was sent, no funds moved. (An identical failure with the
mistyped admin key at 00:52 WAT: 22.732702 CELO.) The relay's
`wallet_prepareCalls` request confirms the SDK encoded exactly the designed
permissions: close selector `0x187ec212` to the settlement contract, reactor
rule as selector `0x32323232` (the SDK's wildcard for a to-only rule), USDT
`transfer` `0xa9059cbb` and `approve` `0x095ea7b3`, spend cap `limit 0x5f5e100`
(= 100,000,000) `period day` on USDT — plus a relay fee-token call to
`0xaf140d0416a994aebb3fa6212b16ce6700f09751`.

To grant live (Jason-only, at run time): fund the wallet with ~23 CELO on
Celo mainnet, then `grantSession(wallet, agentKey, { advanceUsdt }, { attemptLive: true })`
with the lender key as admin. Do not attempt it unfunded — the relay refuses,
and no retry changes that.

## Session design (as granted when live)

| Parameter | Value |
|---|---|
| Spend cap | Exactly the advance amount, per token per day (test: 100 USDT = `100_000_000`, 6 decimals). No open-ended cap. Set from the lender quote at run time. |
| Allowlist (calls only) | Settlement contract `close` (`0x33E45b187da34826aBCEDA1039231Be46f1b05Af`, selector `0x187ec212`) + Textile LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` (to-only) + USDT `transfer`/`approve` (`0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`) ONLY |
| Expiry | 24h from grant |
| Revocation | One step (`revokeSession`); see below |

Funding-model note (`src/contracts/FUNDING_MODEL.md`): the session key must
forward **only unspent USDT** to the settlement contract together with the
converted cNGN — the spent portion never enters the contract, so the
contract's whole-balance USDT refund is the excess only. The spend cap (exact
advance) bounds the total USDT the session can move per day, which is
consistent with that forwarding; it does not enforce it — Task 4.2's
full-flow test is the gate for the forwarding itself.

## What the fork CAN prove (tested)

- The design as pure logic: allowlist is exactly the four rules above, cap is
  exactly the advance, expiry is 24h (`tests/authority.test.cjs`, 4/4).
- Allowlist enforcement in our own code paths: `session.canExecute()` admits
  `close()` and refuses a cNGN transfer and an arbitrary transfer;
  `session.execute()` refuses every call while DESIGNED-ONLY rather than
  pretending to send it.
- Revocation in one local step: `revokeSession()` marks the session revoked,
  after which `canExecute()` is false and `execute()` rejects with `revoked`;
  revoking twice is safe/idempotent. No tx hash is fabricated — with no live
  grant there is nothing on-chain to revoke, so `transactionHash` is `null`
  and `liveRevoked` is `false`.

## Limitations — read before trusting this session

1. **USDT transfer recipient is not constrained.** A `CallPermission` carries
   only `{to, signature}` — no argument constraint. USDT `transfer` is in the
   allowlist because the close needs it to forward unspent USDT, so a session
   key could transfer USDT to *any* recipient; only the spend cap (exactly
   the advance) bounds that. The cap, not the allowlist, is the protection
   there. (Tested: `canExecute` admits a USDT transfer to self.)
2. **Reactor rule is to-only.** The exact Textile LimitOrderReactor swap
   entrypoint is Task 4.2's to determine; until then the rule allowlists the
   reactor contract with any method (SDK encodes it as selector `0x32323232`).
   Do not narrow it without evidence.
3. **An allowlist cannot express per-quote binding.** It bounds WHERE the
   session can call, never WHICH quote it may close — a session key could
   call `close()` with a wrong quote, an expired quote, or an Accept from a
   rotated-out agent, and the allowlist would admit it. That binding is
   Task 3.2 (`src/contracts/BINDING.md`), and `close()` itself does not yet
   enforce it (see `InvoiceCloseCelo.sol` header). Do not treat this session
   as a bound close.
4. **Live paths untested.** `execute()` under a live grant and the on-chain
   `revokeSession()` leg are implemented but cannot run on the fork (no live
   grant can exist there). They are UNVERIFIED until a funded mainnet grant.
5. **Spend cap is per-day, not per-close.** The SDK's `SpendPermission`
   periods are fixed on the UTC clock, not rolling, and the cap is per token
   per period — a session used across two closes in one day shares one cap.

## Sepolia status: BLOCKED (unfunded, Ruling 12)

Checked 2026-12-07 00:57 WAT via Celo Sepolia Forno
(`https://forno.celo-sepolia.celo-testnet.org`, `eth_getBalance`):

- Agent key `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`: `0x0` (0 CELO)
- Anvil account 0 `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`: `0x0` (0 CELO)

No Sepolia grant was attempted. Do not attempt unfunded Sepolia txs.

## Fork note (Anvil restart)

The Anvil fork died with a service restart during this task (PID 3367 gone)
and was restarted 00:57 WAT as PID 1815 (`anvil --fork-url
https://forno.celo.org --chain-id 42220 --host 127.0.0.1 --port 8545`),
block `0x50c6da4` (84,696,484). A fresh fork does **not** retain local
deployments: `InvoiceCloseCelo` at `0x33E45b...` has no code on the restarted
fork (3 bytes, `0x`), while the mainnet KeyStore still has code (8,756
bytes). Task 4.2 must redeploy the settlement contract on this fork before
any close test. This task's tests do not depend on the fork contract
(they assert the design and the `close` selector constant), so they are
unaffected.
