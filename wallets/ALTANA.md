# Altana Smart Agentic Wallet — Scoped-on-Celo

SDK: `@altananetwork/sdk` **1.2.0** (already in workspace `node_modules`).
Docs digest: `resources/altana/DIGEST.md`.

## Fork experiment (done 2026-12-06 23:44 WAT)

- **Method:** `createClient({ chains: [CELO], defaultChainId: 42220,
  agentIdentity: false, appCode: "scoped_celo" })` then
  `client.createWallet({ signer })` with the signer = **Anvil test account 0**
  (`0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`, well-known throwaway key —
  never a real key). Script: `/tmp/altana_try.js`.
- **Result:** `createWallet` SUCCEEDED. Wallet address
  `0x7f225583E3bCE24E0DEaA116EcFF1E552Cb74272` (= the admin signer address;
  counterfactual smart account, Porto-style — same address on every chain).
- **On-chain effect:** none. Registration is counterfactual with the Altana
  relay (`https://relay.altana.network`); no transaction, no funds spent.
- **Caveat:** the SDK's `CELO` network config is hardcoded to the real relay
  and public RPC (`https://celo-rpc.publicnode.com`) — there is no localhost /
  Anvil-fork mode. So "first on the fork" here means: registration proven
  against the live relay with a throwaway key; the KeyStore write and session
  grant can only execute on real Celo (funded), not on the fork. The Altana
  KeyStore itself is verified present on mainnet: `0x83b30935f36d6ccf9B1ec3b5E47F2866b97cd27c`
  returns code on the fork (8,756 bytes, `cast code`, 2026-12-06 23:44 WAT).
- **KeyStore registration:** NOT YET — per the SDK, registration happens on the
  first `execute()` call per chain, batched with the user's intent. No execute
  was attempted (it would spend real CELO).

## Production wallet (NOT YET CREATED — at run time)

- **Admin:** lender key (`0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78`).
- **Session key:** agent key (`0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`).
- **Funding:** fund the wallet address from the lender before the first
  on-chain action (registration fee is paid in CELO).

## Session design (DESIGNED, NOT REGISTERED)

To be granted via `client.grantSession` at run time, after the wallet is funded:

| Parameter | Value |
|---|---|
| Session key | Agent key `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` |
| Spend cap | Exactly the advance amount (set at run time from the lender quote; no open-ended cap) |
| Allowlist (calls only) | `close` (Scoped close), Textile LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`, USDT transfer (`0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`) only |
| Expiry | 24h from grant (before Loops close Mon 7 Dec 10:00 WAT) |
| Revocation | `client.revokeSession` / KeyStore revoke available; revoke after close |

Session KeyStore registration status: **NOT REGISTERED** (no grant executed).
