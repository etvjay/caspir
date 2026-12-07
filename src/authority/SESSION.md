# Altana session — Scoped-on-Celo (Phase 3, Task 3.1)

Code: `src/authority/altana.cjs` — `createWallet(adminSigner)`, `grantSession(wallet, agentKey, { advanceUsdt }, { attemptLive, adminSigner })`, `revokeSession(session, adminSigner?)`.
Tests: `tests/authority.test.cjs` (8 pass; the live-probe test runs only with `ALTANA_LIVE_PROBE=1`).

The admin signer is an **explicit parameter** everywhere it is needed —
there is no default admin and no private-key literal in the code. The
caller builds the signer (`signerFromPrivateKey(key)`, exported from
`src/authority/altana.cjs`) and owns the key material. Fork tests use fresh
SDK-generated signers, so each test wallet's admin is the signer passed in.

## Status: DESIGNED-ONLY — no live grant exists

The session is **designed, not granted**. The Altana SDK's CELO config is
hardcoded to the real relay (`https://relay.altana.network`) and public RPC
(`https://celo-rpc.publicnode.com`); there is no Anvil-fork mode (Ruling 13).
A live grant needs funded mainnet execution and cannot land on the fork.
Nothing in this task fakes a grant, a tx hash, or a KeyStore registration.

### Wallet

| Field | Value |
|---|---|
| Wallet address (counterfactual) | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` (recorded probe wallet; see below — each fresh signer gets its own counterfactual address) |
| Admin (fork) | No default admin: the caller passes the admin signer explicitly to `createWallet(adminSigner)`. Fork tests use fresh SDK-generated signers; the wallet address is that signer's address (Porto-style counterfactual account, same address on every chain). |
| Admin (production) | Lender EOA `0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` — **NOT created here; Jason-only, at run time**, passed explicitly as the admin signer (see "To grant live" below) |
| Session key | Agent key `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (ERC-8004 agentId 10310) |
| KeyStore (Celo) | `0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c` — code present on the fork (8,756 bytes, verified 00:57 WAT) |
| KeyStore registration | **NOT REGISTERED** — no grant executed |

Correction to `wallets/ALTANA.md`: the 23:44 WAT experiment used a mistyped
admin key (`...f4f3ff80` instead of `...f4f2ff80`), so its wallet
`0x7f225583E3bCE24E0DEaA116EcFF1E552Cb74272` is that typo'd key's EOA, not
Anvil account 0. The correct wallet for the Anvil account 0 admin is
`0xf39F...`, verified by `client.createWallet` in this task's probe (admin
signer address and wallet address both `0xf39F...`, 00:56 WAT). There is no
default fork admin any more: the code takes the admin signer as an explicit
parameter, and the recorded `0xf39F...` wallet is the probe's, not a default.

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
Celo mainnet, then create the wallet with the lender signer and pass that
same signer explicitly to the live grant — there is no default admin:

```js
const { createWallet, grantSession, signerFromPrivateKey } = require('./src/authority/altana.cjs');
const lenderSigner = await signerFromPrivateKey(lenderPrivateKey); // Jason-only, never committed
const wallet = await createWallet(lenderSigner);
const session = await grantSession(wallet, agentKey, { advanceUsdt }, { attemptLive: true, adminSigner: lenderSigner });
```

A live attempt without `adminSigner` is refused before any relay call.
Revoking a live grant likewise needs the admin signer:
`revokeSession(session, lenderSigner)`. Do not attempt a live grant
unfunded — the relay refuses, and no retry changes that.

## Session design (as granted when live)

| Parameter | Value |
|---|---|
| Spend cap | Exactly the advance amount, per token per day (test: 100 USDT = `100_000_000`, 6 decimals). No open-ended cap. Set from the lender quote at run time. |
| Allowlist (calls only) | Settlement contract `close` (`0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94` — Task 3.2 fix-round-1 build; the Task 3.2 address `0x0c626FC4A447b01554518550e30600136864640B` and the Task 4.1 address `0x33E45b187da34826aBCEDA1039231Be46f1b05Af` are superseded — `0x33E45b…` is DO NOT USE, see `src/contracts/DEPLOYMENT.md` — selector `0x187ec212`) + Textile LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` (to-only) + USDT `transfer`/`approve` (`0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`) ONLY |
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
  exactly the advance, expiry is 24h (`tests/authority.test.cjs`, 8/8).
- The admin signer is an explicit parameter: a non-default admin owns the
  wallet it creates and the session granted for it; `createWallet()` with no
  signer and a live grant attempt with no `adminSigner` are both refused
  before any relay call.
- Allowlist enforcement in our own code paths: `session.canExecute()` admits
  `close()` and refuses a cNGN transfer and an arbitrary transfer;
  `session.execute()` refuses every call while DESIGNED-ONLY rather than
  pretending to send it, and refuses an expired session even on the live
  path (`/expired/`).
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
   Task 3.2 (`src/contracts/BINDING.md`), and `close()` DOES enforce it
   since the Task 3.2 fix round (fail-closed `DelegateUnset`, distinct
   binding errors; negative control passed in Task 5.1, replacement close
   tx `0x54c617eb…`, block 84700678). The session itself is still
   DESIGNED-ONLY — no live grant exists — so do not treat this session as
   a bound close in the live sense. (Corrected 2026-12-07 01:45 WAT per
   final-branch review I-3; the earlier "does not yet enforce" wording was
   stale.)
4. **Live paths untested.** `execute()` under a live grant and the on-chain
   `revokeSession()` leg are implemented but cannot run on the fork (no live
   grant can exist there). They are UNVERIFIED until a funded mainnet grant.
   Both live paths take the admin signer explicitly; a live revoke without it
   is refused before any relay call.
5. **Spend cap is per-day, not per-close.** The SDK's `SpendPermission`
   periods are fixed on the UTC clock, not rolling, and the cap is per token
   per period — a session used across two closes in one day shares one cap.

## Sepolia status: BLOCKED (unfunded, Ruling 12)

Checked 2026-12-07 00:57 WAT via Celo Sepolia Forno
(`https://forno.celo-sepolia.celo-testnet.org`, `eth_getBalance`):

- Agent key `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`: `0x0` (0 CELO)
- Anvil account 0 `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`: `0x0` (0 CELO)

No Sepolia grant was attempted at that time. (Superseded by the S3
attempt below — a Sepolia grant HAS now been attempted, with a funded
quote, and was refused on the relay's auth-item nonce, not on funds.)

## Sepolia attempt — task S3 (2026-12-07 ~06:07 WAT): BLOCKED on relay auth-item nonce

First Sepolia grant attempt. Code: `src/authority/altana-sepolia.cjs`
(Sepolia-only twin of `altana.cjs` — `CELO_SEPOLIA`, testnet relay,
Sepolia settlement/USDT/TNGN, NO Textile reactor in the allowlist).
Tests: `tests/sepolia-altana.test.cjs` (3/3 pass). Trace:
`verification/sepolia-altana.md`. Celo Sepolia ONLY, testnet relay ONLY.

Config verified from the installed SDK source
(`node_modules/@altananetwork/sdk/dist/config.js`): `CELO_SEPOLIA`
chainId `11142220`, KeyStore
`0xCC3df52B6aD826781AAD86EcEB1459ed0b1Ae3F6`, KeyStoreController
`0x54eAb49d805336DB8591BAAF9ac630D0A58Ad2cD`, public RPC
`https://forno.celo-sepolia.celo-testnet.org`, relay
`https://testnet-relay.altana.network` (`TESTNET_RELAY_URL`).
KeyStore code verified on Sepolia before any write: 8,756 bytes
(`cast code`, drpc Sepolia). Wallet = lender address
`0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78` (counterfactual, = admin).

Relay fee quote FIRST (`client.quoteGrantSession` — nothing signed or
sent), `complete: true`, and SUFFICIENT — this was NOT an
insufficient_funds refusal:

| Leg | Fee | Value / needed | Balances |
|---|---|---|---|
| account, chain 11142220, payer lender | 1,042,302 raw USDC (1.042302 USDC, Sepolia USDC `0x01C5C0122039549AD1493B8220cABEdD739BC44E`) | 0.455109640049648322 CELO | USDC 20 held vs 1.042302 needed (sufficient); CELO 3.952632025301927356 held vs 0.455109640049648322 needed (sufficient) |

Grant attempted (admin = lender signer, session signer = agent key,
cap exactly the advance `1,463,462,509` raw TNGN/day, allowlist
settlement `close()` + Sepolia USDT `transfer` + TNGN `transfer`,
expiry 24h) and REFUSED by the testnet relay before any transaction:

> `AltanaError unknown: Invalid auth item nonce, expected 6, got 0. Try again; the debug log has the whole failure.`

Retried identically once in-test: the IDENTICAL error returned, so
the refusal is deterministic, not transient. Recorded as the BLOCKED
outcome.

Diagnosis (from SDK source + on-chain reads, not from the relay's
wording alone): the lender EOA's nonce on Celo Sepolia is **6** (from
the S1/S2 txs; still 6 after the failed attempts — no tx was sent),
while the relay prepared the EIP-7702 authorization with nonce **0**.
The lender's nonce on Celo mainnet is 0 (read-only check), matching
the prepared nonce — the relay appears to have read the admin EOA's
nonce on the wrong chain. The SDK exposes no nonce override for
`grantSession` (no `nonce` in `GrantSessionOptions`), and its
built-in `retryInvalidNonce` only matches `/InvalidNonce/i`, which
`Invalid auth item nonce` does not match — so no automatic retry
fired. The SDK's own `errors.js` notes this exact variant is "the
EOA's nonce having moved on, which is a different cause with a
different answer."

Result: **no KeyStore registration, no session key, no funds moved, 0
CELO spent** (lender/agent balances and nonces verified unchanged
after the attempts; settlement TNGN still 0). The session stays
**DESIGNED-ONLY on Sepolia as on mainnet**. The session-key close leg
(brief req 4) does not apply — there is no live session to close
with. No workaround was attempted (no mainnet relay, no fund-moving,
no contract change, no different admin key — the admin is fixed as
the lender key by the brief). Unblocking needs a relay/SDK-side fix
for the auth-item nonce (or an Altana-side answer for an admin EOA
whose Sepolia nonce is nonzero); that is outside this task and
outside the brief's allowed moves.

## Fork note (Anvil restart)

The Anvil fork died with a service restart during this task (PID 3367 gone)
and was restarted 00:57 WAT as PID 1817 (`anvil --fork-url
https://forno.celo.org --chain-id 42220 --host 127.0.0.1 --port 8545`),
block `0x50c6da4` (84,696,484). A fresh fork does **not** retain local
deployments: `InvoiceCloseCelo` at `0x33E45b...` has no code on the restarted
fork (3 bytes, `0x`), while the mainnet KeyStore still has code (8,756
bytes). Task 4.2 must redeploy the settlement contract on this fork before
any close test. This task's tests do not depend on the fork contract
(they assert the design and the `close` selector constant), so they are
unaffected.
