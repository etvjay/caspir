# Loops FAQ — extracted answers

Source: `resources/loops/page.md` (Loops House page,
https://www.loops.house/agents-open-for-business, saved 2026-12-06 22:09 WAT).
Each answer below is quoted/paraphrased from that page; the page is the
authority. Registration/submission close: **Mon 7 Dec 09:00 GMT (10:00 WAT)**;
winners announced Fri 11 Dec. Prize pool $5,000.

## Rules

"(1) Celo mainnet only; testnet references in your repo are fine. (2) Every
entry registers its agent on ERC-8004; Self Agent ID is recommended. (3)
Public GitHub repo at registration that still resolves at judging. (4)
Attribution tag in every transaction you want counted; x402 sellers also
register their PayTo address. (5) Code is written during the hackathon, from
20 Nov. (6) Enter as many tracks as you want; a project can win in up to two
tracks, with one placement per track. (7) Sponsored gas is not a builder
contribution."

Also: "Paying for services on buy (usebuy.ai) is optional, and paid calls on
buy from your agent count in your favour as real use." "Follow @Celo and
@CeloDevs on X."

## How winners are decided

"(1) Stablecoin Corridors and Altana Smart Agentic Wallets: quality of
execution, a clear value proposition, initial traction with tagged onchain
activity, and a named user with a real job done, 25% each. (2) Agent Vault
and Self Agent ID: quality of the integration (30%), innovation and value
proposition (30%), a named user and a real job done (25%), and real use (15%).
(3) Each track has its own requirements; a project that misses one is not
scored in that track. (4) Celo DevRel shortlists from onchain data and the
Loops judge's reading of your repo. (5) Textile and Celo Core Co. judge
Stablecoin Corridors, Self judges the Agent Vault and Self Agent ID tracks,
and Altana judges the Altana track."

## What counts as an independent user?

"A wallet outside your team and not funded by you or your main funder. New
and existing Celo users both count. An agent wallet with its own ERC-8004
identity, registered by a different team, also counts when it pays you.
Liquidity pools, routers, Textile makers and exchange wallets do not count.
Arbitrage and self-trading score zero. We review activity before judging, so
real use gets the credit."

## What is buy, and do I need it?

"buy (usebuy.ai) is Celo Core Co.'s agent service marketplace: compute,
blockchain, data, and browser access, paid per request in stablecoins from
one wallet. It is optional, but paid calls from your agent to services on buy
count in your favour as real use in every track. Install with npm install -g
@celo/buy (Node 22+). Docs: usebuy.ai/docs."

## What is ERC-8004, and why do I need it?

"ERC-8004 is the agent identity registry. Your agent gets an onchain ID
showing it exists and who owns it, so others can check it before transacting.
It takes a few minutes and is required in every track. Guide:
docs.celo.org/build-on-celo/build-with-ai/8004. Explore registered agents on
8004scan (8004scan.io)."

## Do I need a Self Agent ID?

"It is required in the Self Agent ID track and recommended everywhere else.
It links your agent to a real, unique person with passport proof, without
sharing who that person is. Check that your document is supported:
docs.self.xyz/docs/self-enterprise/reference/supported-countries."

## What is an attribution tag, and where does it go?

"A short ERC-8021 code your app appends to the calldata of every transaction
it sends. It is how we know a transaction came from you. Setup guide and
code: github.com/celo-org/attribution-tags. It goes in the code that builds
and sends transactions (usually your frontend or agent backend), not in your
smart contract. It cannot be added later, so set it up before your first
transaction. For Textile FX, request quotes with your wallet (no API key
needed) and append your tag to transactions.swap.data before you send it; if
you use a Textile API key, leave includeAttribution off so your tag is the
only one. x402 payments do not carry tags yet: register your PayTo address at
sign-up instead."

## What is Celo's native x402 facilitator?

"x402 is an open standard that turns HTTP 402 into a payment step: the server
answers with a price, the client signs a stablecoin authorisation, and the
request is retried with payment attached. Celo's hosted facilitator at
x402.celo.org settles 10 stablecoins: three dollar stablecoins (USDC, USD₮,
USA₮) and seven local currencies (wARS, wBRL, wMXN, wCOP, wPEN, wCLP, cNGN);
each service chooses which of these it accepts. Sellers connect a wallet at
x402.celo.org to get an API key. New accounts get up to 100 free settlement
credits on mainnet (may require a GitHub sign-in) and 1,000 on testnet; after
that, each settlement costs gas at cost plus 0.3% of the amount settled, paid
from a prepaid balance. Integration guide: x402.celo.org/skill.md."

## Can I enter more than one track?

"Yes. One project can enter all four tracks if it meets each track's
requirements. A project can win in up to two tracks, with one placement per
track. In the Altana track, the same project can win a use-case prize and earn
review XP, with one review per team."

## Do I need to spend real money on Agent Vault checkouts?

"Not on a card. Signing in to a regular website through Agent Vault meets the
track requirement, so a card checkout is optional. A checkout on a real
website is a real purchase, so if you do one, keep it low value. Agent Vault
fills forms with mock tokens, so your agent never sees the real card or
password. The x402 payment the track asks for can be a small per-request
payment in stablecoins."

## How are prizes paid?

"Prizes are set in USD and paid in CELO at the USD equivalent to the payout
wallet you register. Altana XP is credited by Altana directly to the Altana
wallet each winner built with (the address registered on the Keystore), not to
a separate payout wallet. It shows on xp.altana.network with no claim step."

## What is Altana XP?

"An onchain-verified score for building and interacting with Altana agent
wallets. Builders earn it from real wallet activity, and it sets their level
on the public leaderboard at xp.altana.network. In this hackathon, the Altana
track's use-case prizes and selected product reviews (5,000 XP each, up to
10, one per team) also earn XP. Terms: xp.altana.network/rules."

## Is there a faucet for CELO and USD₮?

"Yes. Two faucets on Celo mainnet for builders in this hackathon, open until
7 Dec. Open the faucet page, enter its code and claim. CELO faucet:
app.faucetdrops.io/faucet/celo-agentic-hackathons-celo-3585, code PM2M4C, 0.25
CELO per claim, for deploys and transactions. USD₮ faucet:
app.faucetdrops.io/faucet/celo-agentic-hackathons-usdt-c654, code QXO4ND (the
third character is the letter O), 0.10 USD₮ per claim, for test x402 payments
and calls on buy; first come, first served. Both links are also under
Resources."

## Where do I get stablecoins to build with?

"For a first amount to test with, claim USD₮ from the hackathon faucet (see
the faucet question above). Then start with Celopedia (celopedia.celo.org),
the library for building on Celo, which covers the stablecoins on Celo and
where to get them. Ripio's wFIAT tokens are live on Celo mainnet, with on-
and off-ramps at ramp.ripio.com. cNGN is at cngn.co. Textile FX converts USD₮
to and from cNGN, IDRX and wFIAT."

## Other answers on the page

- New users: "No [disqualification]. New users are welcome. Tell us in your
  submission who they are and how you reached them."
- Sponsored gas: "Yes [they still count]. We count signers and authorisers,
  not only gas payers. Gas your relayer pays does not count as your
  contribution, so describe this architecture in your submission."
- Framework: "No. Any framework works. What matters is what happens onchain
  and whether a real person uses it."
- Registering late: "Yes. Register, add your attribution tag, and register
  your PayTo address before sending anything you want counted."
- Something looks wrong: "We raise it with you privately, and you have 48
  hours to reply before anything is said publicly. Nobody is disqualified by
  a dashboard. Tell us in your submission where your users and volume came
  from."
- After the hackathon: winners and projects with real users get co-marketing,
  mentorship, ecosystem introductions; Self features winning teams on X and
  blog; track record counts for Prezenti Grants (Frontier pool $45,000, grants
  up to $15,000, applications open at frontier.prezenti.xyz until 29 Dec).

## Track requirements (from the page's track sections)

- **Stablecoin Corridors** (1st $1,000, 2nd $600, 3rd $400): "At least one
  tagged Textile FX conversion on Celo mainnet in a listed corridor, used in
  the product flow. Payments in a local stablecoin reach a recipient outside
  the team. ERC-8004 identity. Arbitrage, self-trading, and acting as a
  Textile maker do not count."
- **Agent Vault** (1st $700, 2nd $300): agents sign in, check out and pay on
  regular websites with Agent Vault without seeing the card/password, and pay
  onchain with x402.
- **Self Agent ID** (1st $700, 2nd $300): services where Self Agent ID decides
  which agents get served, paid, or limited, with payments through x402.
  Itemised Track 3 requirements (registration, agentId, info endpoint, x402
  payment hash, verifier check, demo, X post) are recorded in
  `resources/self/DIGEST.md` as stated-in-brief, UNVERIFIED against the live
  track page — the saved Loops page states only the summary above.
- **Altana Smart Agentic Wallets** (1st $750 + 25,000 XP, 2nd $250 + 10,000
  XP): agents acting from a non-custodial Altana smart agentic wallet under a
  session key a person grants (spend cap, allowlist, expiry, enforced onchain,
  revocable in one transaction). "Agents that pay their own way over x402
  inside that cap are in scope."
