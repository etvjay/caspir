# How institutions handle their landing pages and web apps

Research for the Caspir landing + app rebuild. Researched 2026-12-07.
Scope, per Jason's redirect: NOT how institutional invoice-financing
products work — how institutional companies handle their LANDING PAGE AND
WEBSITE (structure, copy patterns) and their WEB APP (what they showcase
and what they never showcase). The original product-research brief was
cancelled before any of it ran; nothing in this file is product research.

Companies studied: Stripe, Mercury, Brex, Ramp, Airwallex, Wise.
Method: live homepage fetches + Parallel fast search + one Parallel deep
research run (Task pro) per company pair, plus public docs and help
centres for the web apps. No logged-in dashboard was accessed.
All sources accessed 2026-12-07 unless dated otherwise.

## 1. Landing-page structure: the shared order

Every site follows the same skeleton, with the same job per section:

1. **Hero** — one short headline (3–9 words), one subhead sentence,
   two CTAs (primary start, secondary demo/tour).
2. **Proof strip under the hero** — a customer count, a logo strip, or a
   live counter. Brex: "Trusted by 35,000+ top companies." Ramp: a live
   ticking counter of payments processed. Airwallex: "Trusted by over
   675,000 businesses." Wise: app-store ratings at the top.
3. **Features, organised by customer workflow** — not by internal
   architecture. One claim-heading + 1–2 sentences + visual per block,
   max ~5 blocks (Brex: five workflow blocks; Wise: three cards).
4. **Scale numbers mid-page** — a stats band. Stripe: "$1.9T in payments
   volume processed in 2025", "99.999% historical uptime". Mercury:
   "450K+ Entrepreneurs love us", "$20B+ Monthly transaction volume".
5. **Named proof late** — one named, role-attributed customer quote with
   a concrete number, or a press headline. Brex: one DoorDash quote.
   Mercury: press ("$1B in annualized revenue and 4+ years profitable").
   Airwallex: testimonial carousel, most quotes ending in a number
   ("saved 80% in unnecessary conversion fees").
6. **Closing CTA** — the hero headline or ask repeated, same two actions.
   Ramp repeats its hero headline ("Time is money. Save both.") with the
   email field. No new offer per section.

### Hero wording (verbatim, live fetch 2026-12-07)

- Stripe: "Financial infrastructure to grow your revenue."
- Brex: "Finance built for speed and control." (A/B variant observed:
  "Spend smarter. Move faster.")
- Ramp: "Time is money. Save both." (Live-crawl variant observed:
  "One platform for all of finance. Agents for every workflow, working 24/7.")
- Airwallex: "The intelligent financial platform for global businesses"
- Wise: "The fast way to send money abroad."
- Mercury: "Radically different banking." (second-hand, Oct 2026 captures;
  not surfaced by this task's own live fetch)

### Problem framing: two registers

- **Stripe / Brex / Airwallex — implied.** No explicit problem section.
  Pain is implied inside solution copy ("eliminate manual work",
  "Control spend before it happens") or by one clause of contrast
  ("a faster, more cost-effective, and borderless alternative to
  traditional banking"). The page leads with capability.
- **Mercury / Ramp — explicit, then flipped in the same breath.**
  Mercury: "Banking's been a headache. Now, it's a head start." Ramp,
  mid-page: "Systems that never spoke" — a picture of five disconnected
  systems to reimburse one flight. Pain is a concrete chore ("chasing
  receipts", "manually coding"), never an abstraction, and each pain is
  answered by a feature story immediately.
- **Wise — anxiety, answered with figures.** Speed ("77% of transfers
  arrive in under 20 seconds"), certainty ("An exchange rate that won't
  change"), support. No "banks are broken" narrative.
- Lesson for a new category: Ramp's explicit picture is the better
  model — a new-category page must explain the mechanism, repeatedly —
  but keep it to one section, not a lament.

### Features presentation

- Mercury-style imperative headlines + one mechanism sentence each:
  "Create cards in a couple of clicks", "Watch bills pay themselves",
  "Get paid without a patchwork of tools", "Reconcile receipts without
  the runaround."
- Brex: one bold claim heading + 2-sentence paragraph + product
  screenshot per workflow block.
- Wise: three cards, short heading (3–5 words), one sentence, visual.
- Cap a section at 3–4 items. No feature laundry lists, no spec tables.

### Tech stack / developer section

- **Brex, Ramp, Airwallex, Wise, Mercury: none on the landing body.**
  No code, no API walkthrough, no architecture diagram. Developer
  material lives on a separate site (developer.brex.com) or in nav only
  (Airwallex "Developers" → docs; Wise docs.wise.com; Mercury API/MCP
  in nav only). Airwallex names Platform APIs as one of five product
  categories and links out — the stack is *named*, not *taught*.
- **Stripe is the exception:** one section near the bottom, "Reliable,
  extensible infrastructure for every stack." — scale numbers
  (500M+ API requests per day) + three integration paths by technical
  appetite ("Don't code?" / pre-integrated platform / build your own).
  No code on the page.
- Caspir's tech section is therefore a deliberate deviation from five
  of the six references, justified because the proof mechanism IS
  Caspir's product — and it should follow Stripe's shape (named
  components + scale numbers + paths, no code), kept compact.

### Social proof pattern

Layered, in this order: count under the hero → scale numbers mid-page
→ named, numbered proof late. Claims are either a stat, a named
customer, or a press headline — never bare adjectives. Proof sits next
to the claim it supports (stat footnote under the stats; report link
under the growth claim; quote beside the AI section), not collected in
one "trust" ghetto. Logos alone are treated as the weakest proof.

### What no landing does (structural discipline)

- **No disclaimers or limits section anywhere on the landing.**
  Compliance is footer fine print only (Stripe: "Stripe is not a bank.
  Checking accounts are provided exclusively by Fifth Third Bank,
  National Association, Member FDIC." — footer). Mercury puts its
  "not an FDIC-insured bank" line at the bottom of the hero and full
  disclaimers at the very bottom. Nothing about limits, coverage, or
  legal status appears in any feature section.
- **No pricing tables in the main flow** (pricing is a nav link; Wise
  shows a quote for *your* transfer, not a price list).
- **No FAQ section** on any of the six homepages.
- **No documentation dumps.** Docs, SDKs and MCP servers are linked
  out, not shown.
- **No "how it works" diagram** on Stripe's or Mercury's homepage.
  Process is implied by feature stories or product panels.
- **One CTA per section; the same two actions repeated** at every
  boundary. No new offer per section.
- Anti-patterns to avoid: Ramp's length/repetition (~15 screens, same
  agent point made several ways) and weight (~12.8 MB); four asks
  before the headline is read.

### Phrasing

Plain, confident, specific. Headlines 3–9 words; subheads one
sentence, ~15–20 words; feature lines one sentence each. No paragraph
longer than two sentences anywhere in the extracted live copy.
Imperative verbs ("Create", "Watch", "Get", "Stop", "Run"); numbers
instead of adjectives ("135+", "$1.9T", "99.999%", "450K+", "1 in 3",
"$20B+"); time promises ("in a couple of clicks", "in seconds",
"Apply online in 10 minutes"); the word "your" doing the personalising.

## 2. Web apps: what they showcase, what they never showcase

Sources: public docs and help centres (Stripe Docs "Web Dashboard",
"Test mode and use cases", "Product release phases"; Mercury Support
balances / Task Feed / approvals / payment limits; Brex Support "How the
Home page works", "Early access features"; Ramp Help Centre
"Introduction to Homepage"; Airwallex Help Centre revamped experience /
Borderless Cash balances; Wise Help Centre verification / account
layout). No logged-in dashboard was accessed.

### The one-line pattern

Every dashboard studied is an **operational overview with nearby
actions**, not a marketing pitch: the first screen answers "how much
money, what needs doing, what just happened" and puts the working
actions one click away. Nothing on the main screens is a disclaimer, a
doc dump, or a "coming soon" placeholder.

### What the home screen shows first

- **Mercury:** a single number — the "Mercury balance" (available /
  pending / Treasury / IO credit, broken down). Then a **Task Feed**:
  account setup and verification, approvals, ACH authorizations.
  Time-sensitive tasks flagged; completed tasks auto-disappear.
- **Stripe Home:** charts about business performance + important
  notifications surfaced inline (unresolved disputes, identity
  verifications). Customisable widgets. Sidebar: Balances →
  Transactions → Customers → Product catalog.
- **Brex Home:** credit limit and account balance, rewards points,
  recent activity and card expenses at a glance. **Shortcuts** are the
  working actions: send money, add funds, pay a bill, issue a card,
  invite a user. Company metrics with drill-down (spend-in-policy %,
  expenses missing documentation, average time to compliance).
- **Ramp Homepage** (replaced Inbox): Task Feed (approvals, missing
  items, draft submissions), Spending Insights, Navigation Links,
  Notifications/FYIs. Right sidebar: physical cards, accessible funds,
  pending objects. Sections collapsible, collapse persists.
- **Airwallex:** organisation view — balances, transfers, cards,
  conversions, payees, activity, payment links, centrally. Account
  buttons open Add funds / Transfer / Convert.
- **Wise:** currencies and accounts organised on Home; a **Send**
  action; transfers tracked under Transactions.

### What never appears on main screens

- No "limits" or "disclaimers" *section* on any home/dashboard screen.
- No "not wired" / "coming soon" / placeholder notes for unbuilt features.
- No documentation dumps in the main flow — docs live in docs sites and
  help centres, linked from settings or support.
- No legal text in the main flow. Mercury's "we are a fintech, not an
  FDIC-insured bank" disclosure is on a separate legal page
  (mercury.com/legal/disclosures/business-banking), not in the app.

### Correction: "never show limits" is not the accurate universal rule

The evidence supports a *context* rule, not a prohibition:

- **Brex shows its credit limit on the Home page** — as an operational
  number (available balance, autopay date), presented as a balance, not
  as a "limits" section.
- **Mercury shows limits at the point of action**: a user attempting a
  payment above a limit sees an alert and can request a temporary
  increase; approval rules include per-person daily send limits.
- Where limits / compliance / legal live instead: settings pages
  (account, business, PCI compliance, documents), product-specific
  settings, help-centre articles, legal pages. Stripe puts account
  health, legal entity, payouts, PCI compliance and documents under
  **Business settings**; team roles under **Team and security**.

For Caspir this distinction is recorded, not applied as a loophole:
Jason's rule stands as a Caspir product decision — no limits section on
any product surface; limits live in the repo docs and evidence only.
Operational numbers that are also limits (a cap, a deadline) may appear
only where they are the working number of a live flow or at the point
of action, never as a standalone panel.

### Incomplete, beta, unreleased features

- **Gated and labelled in Settings — absent from the main flow until
  enabled.** Stripe: "Get early access to new beta features" in
  Dashboard settings; Workbench under Beta features. Brex: Settings >
  Early access features — each feature with name, description, toggle;
  monthly cadence; mostly reversible; the as-is caveat sits in the help
  article and Terms of Service, not in the product UI. Airwallex labels
  its new web-app experience "(Beta phase)" in help-centre articles.
- **Unreleased features do not appear at all.** No evidence of
  "coming soon" placeholders in the main flows. (UNVERIFIED as a
  universal claim: the sources establish gating/labelling for beta, not
  the absence of placeholders everywhere.)
- Stripe release phases: Private preview → Frontier → Public preview →
  General availability, each with stated completeness expectations.

### Test / sandbox mode

An **environment switch + top banner**, never a disclaimer paragraph.
Stripe: sandboxes simulate creating real objects without moving real
money; switch via the account picker ("Switch to sandbox"); up to five
sandboxes per account; "The banner at the top of the Dashboard
indicates that you're in a sandbox." Airwallex: the sandbox sign-up
page states "This is the sandbox environment" (post-login banner
UNVERIFIED — only the sign-up label was sourced).

### Status / verification

Inline, with an action — a banner or a task, never a list of caveats.
Stripe: red banner with a review action for outstanding verification.
Wise: two banner types — neutral grey (pending, no action) vs red
(failed, "Update information" button). Mercury/Ramp: verification as
tasks in the Task Feed, disappearing when done. Brex: compliance as a
metric with drill-down.

### Landing ≠ app

| Lives on the marketing site | Lives in the app |
|---|---|
| Value proposition, audience segments, trust bar, product-tour screenshots, pricing/plan claims, "Open account" / "Get started" CTA | Your balances, your tasks, your activity, your pending items, your metrics |
| Legal pages, disclosures, terms | Settings (account, team, product, compliance), early-access/beta toggles |
| Product announcements / release notes | FYI notifications and in-product updates (dismissible) |
| Help-centre articles and docs | Links out to docs/help/support — the docs themselves are not in the app |

The landing sells (problem, solution, features, proof, CTA); the app
works (balances, tasks, activity, actions). Nothing from the landing's
pitch structure belongs in the app, and the app's operational numbers
do not belong on the landing.

## 3. What this means for Caspir

- **Hero:** one short capability headline — Jason's tagline already
  fits ("Private documents. Public proof. Paid in local money.") — with
  a one-sentence subhead and two CTAs (primary = open the app,
  secondary = read the docs / see the recorded run). The recorded-run
  receipts row under the hero is the analogue of Ramp's live counter /
  Brex's trust bar: proof on screen one.
- **Problem:** Mercury's register fits Caspir — one explicit pain
  headline, flipped in the same breath. Keep it to one section.
- **Solution:** the statement + the five-stage loop. Process is shown
  as stages, not a diagram dump.
- **Features:** cap at 4, Mercury-style imperative headlines + one
  mechanism sentence each (prove / scope / settle / check).
- **Tech stack:** Stripe's pattern — one compact section near the
  bottom, named components + one line each, no code on the page.
  Deliberate deviation from five of the six references, because the
  proof mechanism is the product.
- **Recorded run as proof:** where their testimonial/safety sections
  sit — the settled mainnet close as a checkable receipt (close hash +
  block + exact amount + recipient), presented like a case study with
  explorer links, not a raw log dump. Caspir's figures come from the
  workspace evidence pack, never from this file.
- **CTA:** same two actions repeated at nav, hero, after proof, and
  closing. No new offer per section.
- **What NOT to include:** no limits/disclaimers section, no FAQ
  (none of the six sites has one on the landing; Caspir keeps a short
  one only reframed to working answers), no pricing table, no docs dump
  on the landing. Fine print lives under the specific claim or in the
  footer only.
- **App:** home leads with the live state (sealed objects / settled
  amounts / pending actions), not an explanation of the product. Every
  button does something real; no button leads to an unwired flow.
  Unbuilt features are absent, not labelled. Test/rehearsal state is a
  badge, not a paragraph. Verification/proof status is a status chip
  with a "view proof" action. Docs and legal live outside the app.

## Sources

All accessed 2026-12-07.

### Landing pages

1. Stripe homepage (live fetch) — https://stripe.com — hero, section
   order, stats, quotes, developer section, footer footnote. Crawled
   2026-12-07 09:16 UTC.
2. Mercury homepage (live fetch) — https://mercury.com — problem
   section, feature stories, stats band, security section, press,
   closing cards. Crawled 2026-12-07 09:16 UTC. Hero headline/subhead/
   CTAs second-hand (sources 9–10).
3. Brex homepage (live fetch) — https://www.brex.com — crawled
   2026-12-07 09:16 UTC. Hero, trust bar, feature blocks, stats,
   DoorDash quote, closing CTA.
4. Ramp homepage (live fetch) — https://www.ramp.com — crawled
   2026-12-07 09:16 UTC (thin render; order corroborated by sources
   11–12). Hero variant, interactive tool, "Systems that never spoke",
   Stack section, quotes, "We've got the receipts.", closing signup.
5. Airwallex homepage (US, live fetch) — https://www.airwallex.com/ —
   partial render; full order rests on the deep-research snapshot
   (source 13). Global page: https://www.airwallex.com/global
6. Wise homepage (US, live fetch) — https://wise.com/ — hero, quote
   widget, reassurance strip, feature cards, safety section, business
   section. Pricing-comparison and testimonial band positions rest on
   sources 14–15, not the live fetch.
7. Parallel deep research run trun_f27c397c1c6f4ac5b5581cc7d08ff68b
   (Stripe + Mercury, Task pro, app.py) — full section inventories,
   hero CTAs, problem framing, omissions. 2026-12-07.
8. Parallel deep research run trun_f27c397c1c6f4ac5b8a044b6d40d5e67
   (Brex + Ramp, Task pro, app.py) — section inventories, developer/
   FAQ/pricing omissions, Brex metrics dated March 2025. 2026-12-07.
9. iter0, "Stripe homepage, decoded" (published 2026-10-17, capture
   2026-10-02) — https://iter0.com/blog/stripe-homepage-decoded
10. iter0, "Mercury homepage, decoded" (published 2026-10-17, capture
    2026-10-02) — https://iter0.com/blog/mercury-homepage-decoded
11. Ploy, "25 Best Homepage Examples to Inspire Your Website in 2026" —
    https://ploy.ai/blog/homepage-examples — Mercury hero (Oct 2026
    captures).
12. Moda, "SaaS Landing Page Examples: 6 Full Teardowns (2026)" —
    https://moda.app/blog/saas-landing-page — Ramp teardown.
13. Studio Huncho, "Ramp Website Review: What the Homepage Gets Right
    (2026)", published 2026-11-23 —
    https://studiohuncho.com/blog/ramp-website-review — measured
    22 Nov 2026: live counter, ~15 screens / 17 mobile, ~12.8 MB,
    85,000 companies / 3.2x growth claim.
14. Parallel deep research run trun_f27c397c1c6f4ac585a53942d9d61f23
    (Airwallex + Wise, Task pro, app.py) — full section orders,
    hero CTAs, omissions. 2026-12-07.
15. unfairly.ai, Wise brand-guidelines band-by-band breakdown —
    https://www.unfairly.ai/brand-guidelines/wise
16. Casey Hill, "A Deep Dive Analysis of Wise's Website" (Substack) —
    https://dowhatworks.substack.com/p/a-deep-dive-analysis-of-wises-website
17. SUUR, "14 SaaS Website Designs: Positioning, Product and Proof" —
    https://suur.io/best/saas-website-designs — Stripe hero + logos
    (capture July 2026).
18. Parallel fast search, 2026-12-07 — Brex hero variant + trust-bar
    count; Ramp AP headline; Stripe/Mercury hero and section queries.

### Web apps

19. Stripe Docs — "Web Dashboard" — https://stripe.com/docs/dashboard
    (also https://docs.stripe.com/dashboard/basics)
20. Stripe Docs — "Test mode and use cases" —
    https://docs.stripe.com/test-mode
21. Stripe Docs — "Manage sandboxes" —
    https://docs.stripe.com/sandboxes/dashboard/manage
22. Stripe Docs — "Product release phases" —
    https://docs.stripe.com/release-phases
23. Stripe Support — "Dashboard home page charts for business insights"
    — https://support.stripe.com/questions/dashboard-home-page-charts-for-business-insights
24. Stripe Support — verification requirements —
    https://support.stripe.com/questions/what-do-i-need-to-do-to-verify-my-stripe-account
25. Mercury Support — "Understanding your Mercury balances" —
    https://support.mercury.com/hc/en-us/articles/28767842120852-Understanding-your-Mercury-balances
26. Mercury Support — "Managing tasks in your Task Feed" —
    https://support.mercury.com/hc/en-us/articles/28769957843732-Managing-tasks-in-your-Task-Feed
27. Mercury Support — "Navigating approvals" —
    https://support.mercury.com/hc/en-us/articles/28776049990548-Navigating-approvals
28. Mercury Support — "Requesting higher payment limits" —
    https://support.mercury.com/hc/en-us/articles/30468006950164-Requesting-higher-payment-limits
29. Mercury Support — "Sending money overview" —
    https://support.mercury.com/hc/en-us/articles/28772488555668-Sending-money-overview
30. Mercury Legal — "Business banking disclosures" —
    https://mercury.com/legal/disclosures/business-banking
31. Brex Support — "How the Home page works" —
    https://www.brex.com/support/home-page
32. Brex Support — "Early access features on Brex" —
    https://www.brex.com/support/brex-early-access-features
33. Brex Support — "Brex dashboard and app" —
    https://www.brex.com/support/brex-dashboard-and-app
34. Brex Developer Docs — MCP (Beta-labelled feature) —
    https://developer.brex.com/docs/mcp
35. Ramp Help Centre — "Introduction to Homepage" —
    https://support.ramp.com/introduction-to-homepage
36. Ramp Help Centre — "Real-time reporting" —
    https://support.ramp.com/real-time-reporting
37. Ramp Community — "New on Ramp — March edition 2025" (2025-03-20) —
    https://community.ramp.com/t/new-on-ramp-march-edition-2025/759
38. Airwallex Help Centre — "Revamped Airwallex experience" —
    https://help.airwallex.com/hc/en-gb/articles/17103767057551-Revamped-Airwallex-experience-one-place-to-run-your-whole-business
39. Airwallex Help Centre — "Understanding your Borderless cash account
    balances" —
    https://help.airwallex.com/hc/en-gb/articles/4402493305881-Understanding-your-Borderless-cash-account-balances
40. Airwallex Help Centre — "What is a Borderless Cash account" —
    https://help.airwallex.com/hc/en-gb/articles/18002439143823-What-is-a-Borderless-Cash-account
41. Airwallex — sandbox sign-up —
    https://www.sandbox.airwallex.com/global/signup
42. Wise Help Centre — "How does Wise verify my identity?" —
    https://wise.com/help/articles/2949801/how-does-wise-verify-my-identity
43. Wise Help Centre — account layout —
    https://wise.com/help/articles/645Ve1Ah1Psi0srHGfKYmm/your-wise-account-has-a-new-look
44. Wise Help Centre — "How can I send money from my Wise account?" —
    https://wise.com/help/articles/2596987/how-can-i-send-money-from-my-wise-account
45. Wise — Business landing page — https://wise.com/us/business/
46. Parallel fast search + deep research run
    trun_f27c397c1c6f4ac599962de56924f5f6 (Task pro, app.py) —
    cross-company web-app synthesis. 2026-12-07.

### UNVERIFIED / second-hand items

- Stripe hero CTA labels ("Get started", Google signup): reported by
  deep run 7; not visible in the live-text fetch.
- Mercury hero headline ("Radically different banking"), support line
  ("Apply online in 10 minutes"), CTA labels ("Open account",
  "Launch demo"): reported by deep run 7 and source 11 (Oct 2026
  captures); not visible in the live-text fetch.
- Stripe feature heading "Stop fraud without stopping growth" and
  Mercury quote (Linear founder Karri Saarinen, "built on software"):
  reported by deep run 7; not in the live-text extraction.
- Brex hero headline: two variants observed ("Finance built for speed
  and control." live 2026-12-07; "Spend smarter. Move faster." in
  search/deep-research snapshots). Treated as A/B test.
- Ramp hero headline: two variants observed ("Time is money. Save
  both." Nov 2026 reviews + deep research; "One platform for all of
  finance. Agents for every workflow, working 24/7." live crawl
  2026-12-07). Treated as rotation/A-B test.
- Brex trust-bar count: 35,000+ (live) vs 30,000+ (older snapshot).
  Ramp customer count: 85,000 (Nov–Dec 2026) vs 70,000 (Moda, earlier).
- Brex customer-story selector (DoorDash/SeatGeek/Lemonade) and "Read
  the case study": deep research only; the live crawl showed only the
  DoorDash quote block.
- Ramp "example savings figure" and the exact subhead "Cards, expenses,
  bill payments, and banking* – in the blink of AI.": deep research /
  Moda; the thin live crawl did not render them.
- Airwallex full section order rests on the deep-research snapshot;
  live fetches rendered only part of the page body. Wise pricing-
  comparison and testimonial band positions are UNVERIFIED from the
  live fetch.
- Web apps: no logged-in dashboard was accessed; layouts vary by role,
  plan, country, and account. "No coming-soon placeholders anywhere"
  is UNVERIFIED as a universal claim. Airwallex's post-login sandbox
  banner is UNVERIFIED. The sources do not justify hiding legally
  required disclosures — the supported rule is context, not prohibition.
- All figures quoted are the sites' own claims as displayed on
  2026-12-07, not independently verified. Regional variants may differ.
