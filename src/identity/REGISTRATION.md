# ERC-8004 registration — Scoped-on-Celo (Phase 2, Task 2.1)

## Fork registration (LANDED, Anvil fork of Celo mainnet)

- Registry: ERC-8004 Identity Registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` (Celo mainnet deployment, chain 42220)
- Agent wallet / NFT owner: `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (agent signing key, `wallets/agent.key`)
- **agentId: `10308`**
- **Register tx: `0x79ab8576ab39f8f66302de81520441b5d4e6d035a345f27b33593f66b9b463c2`** — status 1 (success), fork block `84695564`
- setAgentURI tx: `0x9f6c7fd097aa41ea45925668d5986f4b746aa43598194f090cbc5b3254b33213` (status success)
- **agentURI:** `data:application/json;base64,eyJkZXNjcmlwdGlvbiI6IkFnZW50IGZvciB0aGUgU2NvcGVkLW9uLUNlbG8gTG9vcHMgZW50cnk6IGludm9pY2UgZmluYW5jaW5nIG9uIENlbG8gbWFpbm5ldCDigJQgR3JvdGgxNiA4MCUgYWR2YW5jZSBwcm9vZiwgbGVuZGVyLXNpZ25lZCBxdW90ZSwgQWx0YW5hLXNjb3BlZCBjbG9zZSwgVGV4dGlsZSBGWCBVU0RULT5jTkdOIHNldHRsZW1lbnQuIElkZW50aXR5IG9ubHk6IG5vIGxpdmUgSFRUUCBzZXJ2aWNlIGV4aXN0cyB5ZXQsIHNvIHRoZSBvbmx5IGVuZHBvaW50IGlzIHRoZSBhZ2VudCB3YWxsZXQuIiwibmFtZSI6IlNjb3BlZCDigJQgQ2VsbyBpbnZvaWNlLWZpbmFuY2luZyBhZ2VudCIsInJlZ2lzdHJhdGlvbnMiOlt7ImNoYWluSWQiOjQyMjIwLCJyZWdpc3RyeSI6IjB4ODAwNEExNjlGQjRhMzMyNTEzNkVCMjlmQTBjZUI2RDJlNTM5YTQzMiIsImFnZW50SWQiOjEwMzA4fV0sInNlcnZpY2VzIjpbeyJhZGRyZXNzIjoiMHhmYWUyMjE3ZUQ5RUU0MmQxMkJhMjdCNzVkNzk2OTA4ZEQ4RmFBQTE3IiwiY2hhaW5JZCI6NDIyMjAsInR5cGUiOiJ3YWxsZXQifV0sInR5cGUiOiJodHRwczovL2VpcHMuZXRoZXJldW0ub3JnL0VJUFMvZWlwLTgwMDQjcmVnaXN0cmF0aW9uLXYxIn0=`
- Verified independently with `cast`: `tokenURI(10308)` returns the agentURI above; `ownerOf(10308)` and `getAgentWallet(10308)` both return `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`.
- Registered 2026-12-07 ~00:27 WAT, Anvil fork PID 3367 (chainId 42220, fork block 84695562 at run time).

## How it was registered

`src/identity/register.cjs` — `registerAgent('http://127.0.0.1:8545')`:

1. The agent key holds 0 CELO on the fork (unfunded on mainnet), so the
   script funds it with 1 ETH from Anvil test account 0 (well-known public
   test key, fork only — no real funds).
2. `register(agentURI)` with `agent.json` as published without
   `registrations` (the agentId is only known once the tx is mined), then
   `agent.json` is updated with the registration and `setAgentURI()` points
   the registry at the updated file. The on-chain URI is verified to equal
   the published file exactly.
3. Idempotent: a recorded registration in gitignored
   `src/identity/.registration.json` whose on-chain URI still matches
   `agent.json` is returned without sending another tx — re-running the
   suite does not mint a new agentId. Delete that file (or restart Anvil
   on a fresh fork) to register again.
4. `registerAgent()` refuses any non-local rpcUrl: fork-first only.
   Mainnet registration needs Jason's explicit approval for that exact tx.

`agent.json` is published as a `data:` URI because there is no public entry
repo yet and therefore no public HTTPS URL to host it at. That is the
recorded reason, per the brief — no public URL was invented. When the entry
repo exists, host `agent.json` there and call `setAgentURI()` to the HTTPS
URL instead. The file's `type` is
`https://eips.ethereum.org/EIPS/eip-8004#registration-v1`, and it lists only
the agent wallet as an endpoint: no live HTTP service exists yet.

## Re-verification on the current fork (Task 3.2, 2026-12-07 ~01:15 WAT)

Correction to the section above: the agentId 10308 registration (PID 3367
fork, block 84695564) is dead — that Anvil is gone. The agentId **10310**
registration, which `agent.json` already carried as an uncommitted drift,
was mined on the CURRENT Anvil fork (PID 1817, started 23:55:37 Dec 6) and
is live there:

- **agentId: `10310`** (unchanged — no re-registration was needed)
- **Register tx: `0x8c09b151352052a275d952fffa65cc267e0e2a1ec78aa924ff2b89b9b16182c4`** — status 1, fork block `84700584`, from `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`
- setAgentURI tx: `0x27f7fa1929366f2a9c40864c603a188b31368903924009aa49f72f2019861adb` — status 1, fork block `84700585`
- Verified with `cast` on the current fork (01:15 WAT): `ownerOf(10310)`
  and `getAgentWallet(10310)` both return
  `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`; `registerAgent()` returns
  the recorded state without sending a tx (on-chain URI matches the
  published `agent.json` exactly).
- The "PID 1815" in `src/authority/SESSION.md` appears to be a mis-record;
  the live Anvil process is PID 1817.

`agent.json` (agentId 10310) is therefore the current fork's registration
record, not drift, and is committed as part of the Task 3.2 redeploy
record. If this Anvil restarts, re-register on the new fork per Ruling 15
— the agentId will change and `agent.json` must be regenerated, never
hand-edited.

## Celo Sepolia — LANDED (2026-12-07 ~05:05 WAT)

- Registry: ERC-8004 Identity Registry
  `0x8004A818BFB912233c491871b3d84c89A494BD9e` (Celo Sepolia, chain
  11142220). Resolved before any tx: `eth_getCode` returns code AND
  `name()` returns `"AgentIdentity"` (symbol `"AGENT"`). The other
  candidate, `0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379`, returns
  `name()` `"Self Agent ID"` — it is the SelfAgentRegistry, NOT the
  ERC-8004 registry. Full evidence in
  `verification/sepolia-registration.md`.
- Agent wallet / NFT owner:
  `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17` (agent signing key,
  `wallets/agent.key`)
- **agentId: `1252`**
- **Register tx: `0xef06faff0c3b9d4669ac58d6889685159ad6ab08263ac9314859a49aebeb0db4`**
  — status 1 (success), Sepolia block `43332109`, gas used 661,558,
  effective gas price 50,001,000,000 wei, L1 fee 0. Cost 0.03308 CELO.
- setAgentURI tx:
  `0xa7cfc30f6eb16f02c5a8d6f84035e22b58772bb703568b4cbc50a117b642885b`
  — status 1, block `43332111`, gas used 314,861, L1 fee 0. Cost
  0.01574 CELO.
- **Total spent: 0.04882 CELO. Agent balance: 1 → 0.951178073581 CELO.**
  Sepolia base fee is pinned at 50 gwei (`0xba43b7400`); the L1 data fee
  is 0 on Celo Sepolia (GasPriceOracle `getL1Fee` = 0, both receipts
  `l1Fee: 0`).
- Verified independently with `cast`: `tokenURI(1252)` returns the
  `data:` URI of `agent.json` on disk exactly; `ownerOf(1252)` and
  `getAgentWallet(1252)` both return
  `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`.
- Exit criterion (3) (same flow green on Sepolia) is MET by this task.
  `agent.json` carries both registrations (fork 10310, Sepolia 1252).
- **Fork entry now stale (Ruling 15):** Anvil PID 1817 died during the
  GREEN run (~05:05 WAT, `ECONNREFUSED 127.0.0.1:8545`); it was NOT
  restarted — re-registering on a fresh fork would rewrite `agent.json`
  and stale the verified Sepolia URI. The fork test re-registers on a
  fresh fork; Sepolia must then be re-pointed with one `setAgentURI`
  (~0.016 CELO, affordable from 0.951 CELO) before its entry is current
  again.

## Celo Sepolia faucet agent-key flow — still BLOCKED (Ruling 12)

- The faucet agent-key flow needs a MAINNET ERC-8004 registration with
  our wallet set; our fork registration is not on real mainnet, and the
  Sepolia registration does not satisfy it either. Not attempted. Never
  sign for agentId 2: the agentId-2 challenge tested 00:17 WAT returned
  agentWallet `0x1be93C700dDC596D701E8F2106B8F9166C625Adb`, NOT our agent
  key.
- Sepolia funding came from Jason's faucet claims instead: 1 Sepolia
  CELO to the agent (transfer `0x503c36cb…`, 2026-12-07 ~04:52 WAT;
  see `verification/sepolia-funding.md`).

## Self Agent ID — session started, QR handoff recorded (passport scan is Jason-only)

- Session: `self-agent register init --mode wallet-free --network mainnet --ttl-minutes 1440`
- Session file (gitignored, contains the session agent private key):
  `.self/session-handoff.json`
- **Session ID: `2f240d101fa4faf5465fa9495ab55172`**
- Stage (verified with `register status`): `handoff_opened`
- Created: `2026-12-06T23:24:08Z`; expires: `2026-12-07T23:24:08Z` (24 h TTL)
- Registry: SelfAgentRegistry `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` (Celo mainnet, chain 42220)
- Session agent address: `0xD207ECAd8300070a4949Ba4cC8a5f8430E8968F5`; agentId: `null` (not yet scanned)
- Scan URL (open it to show the QR code, then scan with the Self app):
  `https://agent-api.self.xyz/cli/register?payload=eyJ2ZXJzaW9uIjoxLCJvcGVyYXRpb24iOiJyZWdpc3RlciIsIm1vZGUiOiJ3YWxsZXQtZnJlZSIsImNoYWluSWQiOjQyMjIwLCJyZWdpc3RyeUFkZHJlc3MiOiIweGFDM0RGOUFCZjgwZDBGNWMwMjBDMDZCMDRDY2VkMjc3NjMzNTU5NDQiLCJlbmRwb2ludFR5cGUiOiJjZWxvIiwiYXBwTmFtZSI6IlNlbGYgQWdlbnQgSUQiLCJzY29wZSI6InNlbGYtYWdlbnQtaWQiLCJodW1hbklkZW50aWZpZXIiOiIweEQyMDdFQ0FkODMwMDA3MGE0OTQ5QmE0Y0M4YTVmODQzMEU4OTY4RjUiLCJkaXNjbG9zdXJlcyI6eyJtaW5pbXVtQWdlIjowLCJvZmFjIjpmYWxzZSwibmF0aW9uYWxpdHkiOmZhbHNlLCJuYW1lIjpmYWxzZSwiZGF0ZV9vZl9iaXJ0aCI6ZmFsc2UsImdlbmRlciI6ZmFsc2UsImlzc3Vpbmdfc3RhdGUiOmZhbHNlfSwidXNlckRlZmluZWREYXRhIjoiVzBkMjA3ZWNhZDgzMDAwNzBhNDk0OWJhNGNjOGE1Zjg0MzBlODk2OGY1MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDY5MjBiMzIwMzE2MWFlOGM4OWQxMGU0ZDIxMzM4ZTYwNDQyMjYxY2Q2ZmRjN2M0ODRmMzgxMDA4M2Q4ZDFmNWMzZGRlMGQ3OGU0ZDM1MDgwMzUxNzJkNGIyYjY3MGQyNWZkMmEyZjNmMzc4YzFiOWY5YzBlN2EwY2M3MDE0Mzk4MWMiLCJleHBpcmVzQXQiOjE3OTY2ODU4NDgwNzR9`
- What Jason does: open the URL, scan the QR with the Self app, complete
  the real-passport proof (mainnet accepts real passports/IDs only). Then
  run `self-agent register wait --session .self/session-handoff.json` to
  detect on-chain completion, and `register export` for the key.
- Caveats (read before treating this as the agent's Self identity):
  - The Self CLI **always generates a fresh agent key** (verified in
    `@selfxyz/agent-sdk` 0.3.1 `dist/cli.js`, `commandInit`: both `linked`
    and `wallet-free` modes call `Wallet.createRandom()`; there is no flag
    to bind the session to an existing key). The Self-registered agent will
    therefore be `0xD207ECAd8300070a4949Ba4cC8a5f8430E8968F5`, NOT the
    ERC-8004 agent key `0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17`
    (agentId 10310 above). The two identities are distinct unless Jason
    re-inits in `linked` mode with his human wallet address (which was not
    available to this task) and the team aligns the keys afterwards.
  - `wallet-free` was chosen because `linked` mode requires
    `--human-address` (Jason's human wallet), which this task does not have.
  - An earlier 30-minute-TTL session (`287bda2da6083bccf7c6181cce2d14ba`,
    agent `0xeade462Dd2de148eCfc8601B45BC085390Ce419C`, created
    2026-12-06T23:21:51Z) was superseded by the 24 h session above; it
    expires 2026-12-06T23:51:51Z and was never scanned.
  - The passport proof itself is Jason-only and is NOT required for this
    phase to close; the task is complete when the session is started and
    the handoff is recorded, which is done here.

## Observations / UNVERIFIED

- `totalSupply()` on the fork's Identity Registry reverts (`execution
  reverted, data: "0x"`), while `name()` returns `"AgentIdentity"`,
  `getVersion()` returns `"2.0.0"`, and `register()`/`tokenURI()`/
  `ownerOf()`/`getAgentWallet()` all work. Cause UNVERIFIED (proxy /
  implementation quirk on the forked state); it does not block
  registration, and nothing in this task depends on `totalSupply()`.
- The 24 h session TTL is what the CLI accepted and recorded in the
  session file; whether the Self Hub honours a 1440-minute session is
  UNVERIFIED — if the scan fails as expired, re-init with the default
  30-minute TTL immediately before Jason scans.

## Reproduce

```bash
node --test tests/identity.test.cjs   # Sepolia 2/2 pass; fork 2/2 pass only while Anvil is live (dead since 2026-12-07 ~05:05 WAT)
npm test                              # full suite (fork legs need a live Anvil)
```

> Note: `npm test` is no longer side-effect-free on Sepolia — any fork
> re-registration rewrites `agent.json`, and the next full-suite run then
> sends a Sepolia `setAgentURI` (~0.016 CELO) via the re-point path in
> `registerAgent()` before the Sepolia entry is current again.
