# Agent Vault — digest

Fetched 2026-12-06 23:47–23:48 WAT. All facts cite their source.

## Sources

- https://docs.agentvault.io/ (What is Agent Vault)
- https://docs.agentvault.io/get-started/quickstart
- https://docs.agentvault.io/agents/overview (Connect your agent — the
  integration chooser; a distinct page literally named
  "choose-an-integration" was NOT found — the chooser content lives here.
  Recorded as UNVERIFIED path, content verified via this page + search.)
- https://agentvault.io/
- https://app.agentvault.io/dashboard/wallet (sign-in page only — see below)
- Search result: `https://docs.agentvault.io/llms.txt` (index; not fetched in full)

## What it is

"Agent Vault lets an AI agent check out and sign in on your behalf. Your real
card number and passwords are kept in a vault and typed into the site only at
the moment of a fill. The agent is handed only placeholders, never the real
values, with one narrow read-back exception for text a site echoes back onto
the page." — https://docs.agentvault.io/

Model: you add card, addresses and logins in the dashboard → agent receives
mock tokens (e.g. `av_card_1_number_u7x2k`, meaningless anywhere else) → agent
drives a browser inside the Agent Vault proxy, fills checkout/sign-in fields
with tokens → at each fill the proxy checks your rules, swaps the token for
the real value, types it into the merchant's page. "A stolen token only works
inside the proxy, for the account that owns it." A card with no agent card has
no spending caps or merchant rules, only the plan's payment quota.
— https://docs.agentvault.io/

"It is not a payment processor (it moves no money…), not a way around bot
detection (CAPTCHAs, 3-D Secure and one-time codes are handed to you, never
solved), not an everyday password manager, not a way to hide your card from
the merchant." Maker: SocialConnect Labs, Inc., dba Self Labs (the company
behind Self); questions to team@self.xyz. — https://docs.agentvault.io/

## Wallet setup (prep only — no account created)

**No Agent Vault account has been created for this build, and no real
credentials have been entered anywhere.** The wallet role in
`wallets/README.md` is prep-only. What setup would involve, per the docs:

1. Sign up at https://app.agentvault.io/ (email + password; the dashboard
   wallet page at https://app.agentvault.io/dashboard/wallet currently shows
   only a sign-in form — login-gated, no content beyond sign-in was fetchable).
2. Add a payment card in the dashboard; adding the first card creates the
   **Default agent card** with starter limits: per transaction $75, per week
   $200, per rolling 30 days $500, per day $100 (Plus and Enterprise only).
   — https://docs.agentvault.io/get-started/quickstart
3. Connect an agent (~2 min, no API key to copy for the hosted MCP path):
   Meta Muse, Grok Bot, OpenClaw, Claude Code, Hermes, Claude Desktop,
   Antigravity or Codex; any MCP client supporting streamable HTTP + OAuth can
   connect. — https://docs.agentvault.io/agents/overview (via search result)
   The quickstart's local-MCP path uses an API key: keys start with `av_`,
   are shown once, can be limited to specific cards/logins; a key that tries
   another account's tokens 3 times in 5 minutes is revoked automatically.
   (Core concepts page, via search result.)
4. Run a practice checkout (~5 min); a real checkout can pause for purchase
   approval or live security-code entry. — quickstart.

## Agent cards (spending rules)

"An **agent card** holds [spending] rules on top of your own card. It has no
card number of its own." Controls: per-transaction / daily / weekly / monthly
caps, merchant allowlists, kill switch (revoke any time, effective
immediately; proxy sessions end after 15 minutes idle).
— https://docs.agentvault.io/ and https://agentvault.io/

## Pricing (from the marketing page, 2026-12-06)

- Free $0/mo: 1 agent card, 5 payments/month, unlimited credentials.
- Plus $19/mo (locked lifetime pricing, first 1,000 sign-ups; "FREE FOR 3
  MONTHS" noted): 5 agent cards, 100 payments/month, daily spend limits,
  webhook notifications.
- Enterprise: contact for pricing; unlimited agent cards/payments,
  merchant allowlists, priority support.
- Kill switch on every plan. "No card required · 5 payments a month on the
  free plan." — https://agentvault.io/

## Loops relevance (Agent Vault track)

Track: "Agents that sign in, check out, and pay on regular websites with
Agent Vault, without seeing the card or password, and pay onchain with x402."
1st $700, 2nd $300. Judging: integration quality 30%, innovation/value 30%,
named user + real job done 25%, real use 15%. Self judges.
— `resources/loops/page.md`.
Per the Loops FAQ: "Not on a card. Signing in to a regular website through
Agent Vault meets the track requirement, so a card checkout is optional. A
checkout on a real website is a real purchase, so if you do one, keep it low
value. … The x402 payment the track asks for can be a small per-request
payment in stablecoins." — `resources/loops/page.md`.
Note: the scoped concept has no checkout leg; the plan deliberately excludes
the Agent Vault track (scope). This digest is prep/context only.

## buy integration note

"If your agent should never hold a key at all, Agent Vault keeps the wallet
for you and pays buy routes on the agent's behalf: the agent calls Agent
Vault's `pay_request` tool with the URL, body, `maxAmount` and token, and each
payment goes through the spending limits you set on its agent card. It pays
routes on `gateway.usebuy.ai` and the VM routes on `usebuy.ai`, in USDC, USD₮
or USA₮ on Celo mainnet." — https://usebuy.ai/docs
