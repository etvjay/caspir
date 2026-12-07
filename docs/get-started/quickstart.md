---
title: Quickstart
kicker: Start here
description: Open the app, connect a wallet on Celo Sepolia, and get test CELO. Five minutes, no real money, nothing to install.
---

## Setup checklist

:::steps
1. **Open the app.** [Open the app](app:) in your browser. The app runs on Celo Sepolia; mainnet writes are disabled in this build.
2. **Connect a wallet.** Use any wallet the app offers. The site never holds a key: the app only asks your wallet to sign, and only when you approve a step.
3. **Switch to Celo Sepolia.** The network is Celo Sepolia, chain 11142220. If your wallet is on another network, switch it — the app will prompt you.
4. **Get test CELO.** Test CELO comes from the Celo Sepolia faucet: 1 CELO per request. Paste your wallet address, request, and wait for it to land. You need test CELO for gas; a few requests cover a whole session of trying things out.
5. **Read the recorded run.** You need no tokens at all to check what already ran. [Verify a run](page:guide/verify-a-run) walks through the recorded Sepolia run on Celoscan, transaction by transaction.
:::

## What the faucet has actually given out

The recorded faucet claims, from `verification/sepolia-funding.md`: a first claim landed 1 Sepolia CELO in the lender wallet, and a second claim landed 2 Sepolia CELO in the owner wallet, both on 2026-12-07. Mainnet balances were 0 everywhere at the same time. Test CELO is worthless by design — it only pays for gas on the test network.

:::warning
There is no Sepolia USDT faucet. The recorded runs used real Sepolia USDT already held by the team wallets. Do not pay anyone for test tokens, and do not send real funds to any address on this site — the wallets named in the evidence are test wallets, and mainnet holds nothing.
:::

## What you can do in the app

- Read the recorded Sepolia run: the contracts, the close, and the payout.
- Follow [the loop](page:guide/the-loop) to understand each step before you try anything.
- Check the [limits](page:reference/limits) before you believe any number: the Sepolia run settles in a stand-in token, not real cNGN, and the close was executed by the lender's wallet, not a session key.

## If something looks wrong

- **The app says the network is wrong:** switch your wallet to Celo Sepolia (chain 11142220) and reload.
- **A transaction reverts:** that is the system working. A close that fails any check is refused and nothing moves — see [what happens if close reverts](page:reference/faq#what-happens-if-close-reverts).
- **You cannot find a transaction:** every hash in these docs links to Celoscan. If a link is dead, the transaction is an Anvil-fork transaction (labelled as such) and has no explorer page.
