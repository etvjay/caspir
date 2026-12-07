---
title: Quickstart
kicker: Start here
description: Open the app, connect a wallet on Celo Sepolia, and get test CELO. Five minutes, no real money, nothing to install.
---

## Setup checklist

:::steps
1. **Open the app.** [Open the app](app:) in your browser. The app runs on Celo Sepolia; mainnet writes are disabled in this build. The recorded mainnet run was executed by scripts, not by the app — the app is the Sepolia demo, and the mainnet evidence is on Celoscan.
2. **Connect a wallet.** Use any wallet the app offers. The site never holds a key: the app only asks your wallet to sign, and only when you approve a step.
3. **Switch to Celo Sepolia.** The network is Celo Sepolia, chain 11142220. If your wallet is on another network, switch it — the app will prompt you.
4. **Get test CELO.** Test CELO comes from the Celo Sepolia faucet: 1 CELO per request. Paste your wallet address, request, and wait for it to land. You need test CELO for gas; a few requests cover a whole session of trying things out.
5. **Read the recorded run.** You need no tokens at all to check what already ran. [Verify a run](page:guide/verify-a-run) walks through the recorded mainnet run on Celoscan, transaction by transaction — and the Sepolia rehearsal after it.
:::

## What the faucet has actually given out

The recorded faucet claims, from `verification/sepolia-funding.md`: a first claim landed 1 Sepolia CELO in the lender wallet, and a second claim landed 2 Sepolia CELO in the owner wallet, both on 2026-12-07. That was the Sepolia picture before the mainnet flip. Mainnet wallets now hold real funds from the recorded run: the lender funded the registration and deployments in real CELO, and 1 real USDT was converted and paid out. Test CELO is worthless by design — it only pays for gas on the test network.

:::warning
There is no Sepolia USDT faucet. The recorded Sepolia runs used real Sepolia USDT already held by the team wallets. Do not pay anyone for test tokens. And do not send real funds to any address on this site: the mainnet wallets named in the evidence are real wallets that held real CELO, USDT, and cNGN during the recorded run.
:::

## What you can do in the app

- Read the recorded runs — the mainnet close and the Sepolia rehearsal: the contracts, the close, and the payout.
- Follow [the loop](page:guide/the-loop) to understand each step before you try anything.
- Check the [limits](page:reference/limits) before you believe any number: the Sepolia run settles in a stand-in token, not real cNGN, and the closes so far — Sepolia and mainnet alike — were executed by the lender's wallet, not a session key.

## If something looks wrong

- **The app says the network is wrong:** switch your wallet to Celo Sepolia (chain 11142220) and reload.
- **A transaction reverts:** that is the system working. A close that fails any check is refused and nothing moves — see [what happens if close reverts](page:reference/faq#what-happens-if-close-reverts).
- **You cannot find a transaction:** every hash in these docs links to Celoscan — celoscan.io for mainnet, sepolia.celoscan.io for Sepolia. If a link is dead, the transaction is an Anvil-fork transaction (labelled as such) and has no explorer page.
