# Unslop — Caspir UI (landing + app + docs)

Method: unslop by @heydamir, CC BY 4.0 (skill read-only at
`~/workspace/unslop-skill/skills/unslop/`; applied by hand, no scripts run,
nothing installed or copied). Brand is kept as is: Caspir, tagline "Private
documents. Public proof. Paid in local money.", ghost/abstract mark, dots
motif, Wrackline white/Geist. Every section and order, every feature, every
real number unchanged. No limits/disclaimers copy on any product surface.

## Audit (screenshots: ui/verification/unslop-*-desktop.png, *-mobile.png)

One line each, with where it lives. Verified against the renders, not assumed.

- A1. Shouting labels everywhere: uppercase + tracked micro labels on all
  three surfaces — `.micro`, `.pill`, `.section-head .tag`
  (shared/styles.css), `.pf-label` (landing.css), app `.micro`, `.pill`,
  `.tbl th`, `.tl-by` (app index.css), docs `.side-h`, `.toc h2`,
  `.search-box label`, `.micro`, `.callout-label` (docs.css).
- A2. Status colour leaks into the pill border: app `.pill.ok/.pending/
  .warning/.critical` use 45–50% colour-mix borders; the border should be a
  quiet hairline and the colour should live only in the shaped dot.
- A3. Blue text fails contrast on dark surfaces: app `.pill.pending` is
  `var(--blue)` #0052FF on dark card (~2.9:1); docs `.callout.note
  .callout-label` is the same blue on a dark card (2.69:1). There is no
  `--blue-ink` token; the "-ink" comment claims dark pops already pass, which
  is false for blue.
- A4. Second accent: the RainbowKit "Connect wallet" button is bright blue
  #0E76FD, a blue that exists nowhere in the system, and it is the loudest
  element in the appbar. The system accent is ink; blue is a semantic
  "pending" colour.
- A5. Looping motion on things that are not live: landing `.conn-pulse` teal
  dot travelling the five stage connectors (2.4s infinite); app
  `.pill.ok` breathe, `.pill.pending` pulse-ring, `.pill.critical` blink,
  `.timeline li.current` pulse-ring.
- A6. The hero card is a large near-empty grey surface: 600–760px tall, faint
  ledger lines and four beads, the live panel tucked bottom-right.
- A7. "Celo mainnet · Live" is said three times on the app Home: appbar pill,
  page-head tools pill, and the "Celo mainnet — live" card header pill.
- A8. The app Home recorded-run card sits alone in a two-column grid, so it
  renders half-width for no reason.
- A9. The app backdrop canvas is fixed full-page: beads float at 74% viewport
  height over scrolling content, and its fallback receipts row is hidden
  behind the sidebar. The legs it mirrors are already shown as pills in the
  page; the canvas does no job the words cannot do.
- A10. Blue focus ring around the page title on every route change: Shell
  focuses `h1#page-title` (tabIndex -1) and `[tabindex]:focus-visible`
  outlines it.
- A11. Sidebar foot prints literal paths as prose — "Docs live at ../docs/ ·
  landing at ../landing/". The href itself was never broken live
  (build-publish.py remaps `../landing/` to `../` at publish time); the
  defect is the copy. Fixed to two readable links, "Docs · Landing", keeping
  the source href the publish script expects.
- A12. A failed checklist read renders as critical: red "!" disc plus a
  blinking red pill. An unverified read is a warning, not an error.
- A13. Mobile: the hero live panel fills the 470px hero card (cramped), and
  the fixed "Calm water" button floats over the panel and footer.
- A14. Docs h1 stacks a "Docs" kicker over "What Caspir is"; the kicker
  duplicates the breadcrumb ("Docs / Docs").
- A15. Mobile nav links stay keyboard-focusable while the menu is closed:
  the sidebar is only translated off-canvas, never hidden.
- Not slop (checked, left alone): the landing live pills are already
  sentence-case with a neutral hairline border and a shaped dot + word
  (shared/live.js); the dark footer panel, the dark code blocks and the
  numbered steps are real content, not decoration; the page-in entrance and
  the FAQ/accordion transitions are single, short, and tied to an action.

D7–D10 from the earlier verification rounds are console/network artifacts
(D8 is the `frame-ancestors` meta notice), not visual slop; the three
contrast LOWs named in the background are A3 + A4 above.

## Direction

- Product: a tool that lets a business hand an agent one job — prove one
  fact about a private document, act under one scoped key, get paid in local
  money — without the agent ever seeing the file.
- Character: a ledger, not a dashboard. Quiet, exact, and checkable: every
  number is a read from the chain, every state is a word and a shaped dot,
  nothing shouts.
- World: the recorded run is the room — white paper, hairline rules, one dark
  panel for the close, the ghost mark dissolving into dots. The chain is the
  light source; the page just holds it still.
- Moments: the live proof panel settling leg by leg; the recorded run card
  with its close hash and block; the checklist ticking itself from live reads.
  Nothing else moves.
- Signature: four dots (••••), one green = proof that settled. The ledger
  path — a faint line with four beads — drawn once, in the hero, and nowhere
  else.

## Fixes, in the nine passes

1. Spacing: hero card shorter on desktop (clamp 480–620px), taller on mobile
   (560px) so the live panel stops filling it; recorded-run card full width.
2. Colour: new `--blue-ink` token (light #0040C8, dark #7FA8FF) in the three
   token files; pending pill text and docs note label use it; pill borders
   become the neutral hairline; RainbowKit theme set to ink / off-white so
   Connect matches the system's dark buttons.
3. Icons: none added, none removed; the shaped status dots are the icon
   system and are kept. The travelling `.conn-pulse` dots are removed (they
   were motion, not icons).
4. Copy: "Celo mainnet · Live" said once (appbar); sidebar foot becomes two
   real links, "Docs · Landing"; failed checklist reads say "Unverified" as a
   warning, not a critical error.
5. Type: every shouting label goes sentence case — `.micro`, `.pill`,
   `.section-head .tag`, `.pf-label`, `.tbl th`, `.tl-by`, docs
   side/toc/search/callout labels — at 12px, weight 500, no tracking.
6. Layout: app backdrop removed (Shell, Backdrop.tsx, NewDeal setAppLegs
   call); docs kicker dropped on the index page only; mobile sidebar hidden
   (visibility) while closed so its links leave the tab order.
7. Details: focus ring removed from the programmatically focused page title
   (`[tabindex="-1"]:focus`); "Calm water" becomes a normal in-flow button
   on small screens instead of floating over content.
8. Visuals: no new imagery. The hero scene stays — it is the one drawn
   visual, contained in the hero card. The app gets no backdrop: it is a
   tool, and its moments are the recorded run and the live reads.
9. Motion: all infinite loops removed — `.conn-pulse`, pill breathe /
   pulse-ring / blink, timeline pulse-ring. What remains is one short
   entrance per page load and transitions tied to an interaction.

## Verification (after)

- Re-rendered from the rebuilt publish tree (`/tmp/caspir-publish`):
  `unslop-after-{landing,app-home,app-new,app-deals,docs,docs-loop}-desktop.png`,
  mobile landing + app home, and a full-page mobile landing. Checked
  against the audit list: no uppercase labels remain anywhere
  (`text-transform: uppercase` count 0 across landing/shared/docs/app CSS);
  no infinite animation remains (only `page-in` entrance and `pop-in`, both
  single-run); Connect wallet is ink; no blue ring on the page title; no
  backdrop beads; "Celo mainnet · Live" once on Home; recorded-run card full
  width; docs h1 is just "What Caspir is"; "Calm water" sits below the
  footer on mobile instead of floating over content.
- Contrast, computed: `--blue-ink` light #0040C8 on card 7.90:1 / on white
  8.18:1; dark #7FA8FF on float 7.16:1 / on surface 8.04:1 (old blue on dark
  was 2.92:1). Amber disc text 10.07:1.
- `node ui/shared/scripts/check-tokens.mjs ui`: PASS — 52 tokens in sync,
  no colour literals outside token blocks in 23 files.
- `python3 ui/scripts/build-publish.py`: 140 files, link check PASS.
- Secret audit of the publish tree: no `*.key`, `*.pem`, `.env`, or
  `wallets/` files or paths. The lender address in docs/evidence is a public
  address, already published, not key material.
- One correction made during the build: the publish script asserted exactly
  two `../landing/` strings in the app bundle (href + prose). The prose no
  longer prints the path, so the count is now one (the href); the assertion
  in `ui/scripts/build-publish.py` was updated to 1 with a comment. The
  source href stays `../landing/`, which the script remaps to `../` at
  publish time.
- Live reads fail in this VM (no external HTTPS), so the live panel shows
  "Unverified / Read failed" in the screenshots, as in the before shots.
  That is a VM artifact, not a regression.

- The Wrackline system itself (white/Geist, dark pill nav, hairlines, one
  dark footer panel, numbered steps, dark code blocks): it is the brand, not
  slop. The pill/nav radii and the sidebar backdrop blur are the system's
  chrome, kept.
- Blue as the semantic "pending" colour (dots, progress fill, timeline
  current step, callout border): it carries meaning and is used in one role.
  Only the second blue (#0E76FD) and the failing blue text went.
- The hero scene (shared/scene.js) and the live panel: the scene is the one
  visual and the panel is the product. Both stay.
- The mobile-menu focus fix is `visibility`, not removing the menu button's
  focus: keyboard users must still reach the toggle.
