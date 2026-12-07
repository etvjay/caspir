# Caspir UI verification — 2026-12-07

Headless Chromium (Playwright 159.0.8154.6, installed for this run in
`/tmp/ui-verify` — outside the repo) against `python3 -m http.server 8130`
serving `ui/`. Axe-core WCAG 2.2 AA (`wcag2a/wcag2aa/wcag22aa` tags).
Viewports 1440×900 and 390×844. Raw data: `results.json`,
`results-followup.json` in this directory.

## Verdict

**Not shippable as a demo UI yet — fix the burger and the docs search
first.** Two high-severity functional defects: the landing burger does
nothing on mobile, and docs search from the docs home page navigates to
a 404. Plus one axe failure on every surface, a CSP violation on every
app route, and mobile horizontal overflow in the app. Details below.

**Update 2026-12-07 ~09:00 WAT:** D1–D6 are all fixed and re-tested
(see the two fix-loop sections below); the per-surface table and defect
list above are the first-pass snapshot, now stale where a defect is
marked FIXED. Only LOWs remain open, plus the unexecuted live paths
listed at the end.

## Fix loop — D1–D3 (2026-12-07 ~07:00–07:03 WAT)

All three HIGH defects are fixed, re-tested in headless Chromium
(Playwright, same harness, `python3 -m http.server 8130` serving
`ui/`), and committed separately on top of `b2a26f9`. `check-tokens`
still PASS (51 tokens, no literals). First-load budget still holds:
the changed JS measures landing.js 5.8 KB, motion.js 8.9 KB,
docs.js 3.2 KB (gzip -9) — roughly 1 KB over the pre-fix first-load
total of 180,696 B against the 300 KB budget. D4–D6 remain open
(out of scope for this loop — see "Still open" at the end).

### D1 — FIXED (commit `f496aab`)
`ui/shared/motion.js`: `initMotion()` now returns the nav handle
(`{ nav, destroy() }`); `destroy()` unchanged, drop-down nav path
untouched. `ui/landing/landing.js`: `motionNav` is true only when
`handle.nav` is non-null, so `installBurgerFallback()` now runs for
the plain nav. The fallback gained a double-install guard, focus to
the first menu link on open, Tab past the last link closes the menu,
Shift+Tab from the first link closes and returns focus to the burger,
Escape closes and returns focus (kept), link click closes (kept);
open/close is a synchronous class + `hidden` toggle, so it works
instantly under Calm water. Re-test: 31/31 checks PASS
(`fix-d1.json`) — mobile 390×844 real click/Enter/Space toggle,
`aria-expanded` true, `#nav-mobile` 223px, Tab walks all 4 links,
Escape returns focus, 0 focused elements hidden under the nav;
desktop 1440×900 unchanged; Calm water instant. Screenshot:
`fix-d1-burger-open-mobile.png` (open menu — replaces the old
closed-state evidence). Follow-up, not a failure: after clicking an
in-page anchor link (#product / #how) focus stays on the now-hidden
link; external links navigate away so it only matters for the two
anchors.

### D2 — FIXED (commit `f57c7d2`)
`ui/docs/docs.js:223`, one line: `openResult()` now builds
`url = docRoot + item.entry.url` instead of
`docRoot + "content/" + item.entry.url`. `data-root` and the search
index URLs were both already content-relative, so the old formula
doubled `content/` from the docs home only; no `build.mjs` change was
needed. Docs rebuilt (`node ui/docs/build.mjs`: 8 pages, search-index
unchanged in shape; generated pages byte-identical, they load
`docs.js` by `<script src>`). Re-test: 5/5 PASS (`fix-d2.json`) —
docs home + Enter on "WrongQuoteHash" lands on
`/docs/content/guide/the-loop.html` (200, H1 "Guide / The loop"),
same by click, same from the nested page, quickstart result lands on
`get-started/quickstart.html`, heading-anchor result lands with
`#replacing-the-agent` in view; no URL contains `/content/content/`.
Screenshot: `fix-d2-search-result.png`.

### D3 — FIXED (commit `09f252e`)
`ui/app/vite.config.ts:28`: `style-src 'self'` →
`style-src 'self' 'sha256-digGk6H6raFg2+m4OcOSDWeN38nmFsnOhvmQFGrkZAo='`.
The hash was verified, not taken on faith: the pre-fix app's live
`securitypolicyviolation` event plus the injected `<style>` element's
textContent (2,309 chars, RainbowKit `[data-rk]{...}`) hashed in Node
to exactly the reported hash; the browser's console error named it
independently. Two consecutive `npm run build`s are byte-identical
(`dist/index.html`, bundle `index-CFjdT6bX.js`), so the hash is stable
across builds. `ui/app/index.html:9`: static title
`Scoped-on-Celo — …` → `Caspir — Prove it without showing it`
(matches the runtime title). Re-test: all 4 routes × desktop
1440×900 + mobile 390×844 — 0 `securitypolicyviolation` events, 0
CSP console errors, Connect wallet widget + "MAINNET WRITES DISABLED"
pill present everywhere (`fix-d3.json`); pre-JS title confirmed with
JS disabled. Screenshot: `fix-d3-app-home-desktop.png`. Note:
`ui/app/dist/` is gitignored, so the rebuilt dist exists on disk
(it is what was re-tested) but is not in the commit — the fix itself
is in source and committed. The one remaining CSP console message per
route is the D8 `frame-ancestors`-in-`<meta>` warning, not a
violation; out of scope here.

## Fix loop — D4–D6 (2026-12-07 ~07:30–09:00 WAT)

All three MEDIUM defects are fixed, re-tested in headless Chromium
(Playwright 159.0.8154.6, `python3 -m http.server 8130` serving
`ui/`), and committed separately: D4 `01bd6ad`, D6 `b590c4e`,
D5 `1a3a111` (full SHAs in the commit log; each commit contains only
its own fix files plus its `fix-d*.json` and screenshot). D1–D3 were
re-checked in the same run and are still green (31/31, 5/5, 0 CSP
violations — no regressions). `check-tokens` still PASS (51 tokens).
Budgets still hold: JS before scene 80,786 B gzip (budget 120 KB),
first load ≈184,172 B gzip (budget 300 KB). No CDN and no inline
script were added by any of the three fix commits (diffs grepped).
Three new LOW contrast findings surfaced from the D5 axe runs (see
"Still open"). Rig note: a VM restart mid-run wiped `/tmp/ui-verify`
(the original rig); the rig was rebuilt at `~/workspace/ui-verify`
(same Playwright/Chromium versions) and the interrupted D5 run was
re-done as `recheck-d5b.mjs`; the app dist and docs were rebuilt
before testing (`npm run build` in `ui/app`, `node ui/docs/build.mjs`;
dist is gitignored, not committed). Re-check raw data:
`recheck-d1.json` … `recheck-d4.json` in this directory (working-tree
files, not committed), `~/workspace/ui-verify/recheck-d5-axe.json`
and `recheck-d6.json`.

### D4 — FIXED (commit `01bd6ad`)
`ui/app/src/components/Shell.tsx` + `ui/app/src/index.css`: the
appbar now wraps at small widths (mobile appbar height 69px → 101px,
pill drops to a second row). Re-test: 100/100 checks PASS
(`fix-d4.json` — 5 routes × desktop/mobile × scene on/off;
`scrollWidth` == viewport on all 20; pill + Connect wallet visible
everywhere; 0 CSP violations). Independent re-run of the same script:
100/100 PASS (`recheck-d4.json`). Note, not a failure: the deals
table still extends past the viewport internally (`TABLE.tbl` right
edge 537px at 390px, in both `fix-d4.json` and the re-run) — but it
sits inside a `.table-wrap` with `overflow-x: auto` (clientW 310,
scrollW 372) and document `scrollWidth` stays 390, so it is a
contained horizontal scroller, not a page overflow. Screenshot:
`fix-d4-app-home-mobile.png`.

### D5 — FIXED (commit `1a3a111`)
`--ink3` light `#8A8A8A` → `#666666`, dark `#7C7C7C` → `#9A9A9A`,
in all three token files (`ui/shared/tokens.css`,
`ui/shared/styles.css`, `ui/app/src/tokens.css` — 2 lines each, token
only, no usage edits). Re-test: landing 0 colour-contrast violations
on all 8 checks (light+dark × desktop/mobile × scene on/off); docs
light 0 on all 4; app `.g` now `rgb(102, 102, 102)` light /
`rgb(154, 154, 154)` dark on all 12 checks, 0 D5 nodes; the rebuilt
app dist CSS contains `#666666` and `#9A9A9A`. Independent
confirmation: landing+docs axe re-run, 16 checks, 0 D5 nodes
(`recheck-d5-axe.json`); app axe re-run with a mounted-H1 assertion,
12 checks, 0 D5 nodes. The only remaining contrast nodes are the
three new LOWs below. Caveat, recorded by the fix agent and
confirmed here: its first app run used `/app/index.html` (the Vite
source entry, which never mounts under a static server) and was
discarded; the reported app numbers are from the corrected
`/app/dist/index.html` run. Screenshot: `fix-d5-contrast.png`.

### D6 — FIXED (commit `b590c4e`)
`ui/landing/index.html` now renders the RECORDED pill and the
`#hero-zk` headline statically; `ui/landing/landing.js` rewrites both
with identical content, so the fills are layout no-ops. Re-test
(`fix-d6.json`, 5 loads × 4 combos): mobile max 0.0204, desktop max
0.0053, `?scene=0` max 0.0047/0.0053 — all ≤ 0.05. Independent
re-run (3 loads × 4 combos): mobile `[0.0204, 0.0075, 0.0204]`,
mobile `?scene=0` `[0.0047, 0.0047, 0.0177]`, desktop max 0.0053 in
both variants — all PASS. Geometry matches `fix-d6.json` exactly:
`.hero-proof` 62px mobile / 31px desktop, filled and with JS
disabled; hero title top 201.73 / 194.59; pill markup identical.
Two expectation notes, not failures: the agent id in the live panel
is now 10324 (the mainnet registration landed after D6; `fix-d6.json`
says 1252), and the recheck script's headline check initially pointed
at the H1 instead of `#hero-zk` — `#hero-zk` is confirmed present
with "Prove it without showing it.". Also: `fix-d6.json`'s four "no
page errors" `pass: false` entries are mislabelled console-error
checks (the D8 `frame-ancestors` warning + the RPC tunnel artifact);
no `pageerror` was recorded in either run. Screenshot:
`fix-d6-landing-mobile.png`.

### D1–D3 re-checks (same run, no regressions)
- **D1:** 31/31 PASS (`recheck-d1.json`) — toggle, `aria-expanded`,
  focus walk, Escape, Calm water, desktop unchanged.
- **D2:** 5/5 PASS (`recheck-d2.json`) — home + Enter lands on
  the-loop, click, nested page, quickstart, heading anchor, no
  `/content/content/`.
- **D3:** 0 `securitypolicyviolation` events and 0 CSP console errors
  on all 4 app routes × 1440×900 + 390×844 (`recheck-d3.json`);
  pre-JS static title "Caspir — Prove it without showing it".
  Home-desktop console errors were 9 this run vs 17 in `fix-d3.json`
  (fewer RPC tunnel failures; the count varies run to run) — the only
  non-RPC error remains the D8 `frame-ancestors` warning.

### Budgets and tokens (this loop)
- **JS before scene (gzip -9, PERF.md §2 file list):** 80,786 B
  against the 120 KB budget — PASS (was 77,667 B in PERF.md; +3,119 B
  is the mainnet refresh to `landing.js`/`config.js` and the D1
  `motion.js` change, not the D4–D6 fixes). With `scene.js`: 86,700 B.
- **First load (landing, scene on):** ≈184,172 B gzip (sum of gzip -9
  of the files the browser requested, woff2 as-is) against the 300 KB
  budget — PASS (was 180,696 B; same +3.5 KB growth). Raw transfer
  over the ungzipped test server was 370,998 B.
- **check-tokens:** PASS — "Tokens in sync with shared/styles.css:
  51 tokens. No colour literals outside the token blocks in 23 files."

## Still open after this loop

D4–D6 are fixed. Remaining, all LOW unless noted:
- D7 (app + docs do not load Geist), D8 (`frame-ancestors` in a
  `<meta>` CSP is ignored), D9 (proof strip full-bleed), D10 ("Contracts
  reachable" copy contradicts its own status) — unchanged, not
  attempted.
- **New LOW — RainbowKit Connect button `.iekbcc9`:** white `#FFFFFF`
  on `#0E76FD`, 4.17:1, needs 4.5:1, 15px bold, on every app route,
  both themes, both viewports. Confirmed by my own axe run (12/12 app
  checks). RainbowKit's own blue, not a Wrackline token — needs a
  theme/override change, out of D5's scope.
- **New LOW — Docs dark `.callout.note .callout-label`:** `--blue`
  `#0052FF` on `#242425`, 2.69:1, needs 4.5:1, 11px, on every docs page
  in dark theme (light passes). Confirmed by my own axe run (4/4
  docs-dark checks).
- **New LOW — App #/home dark `.pill.pending` ("0 of 6 done"):**
  `#0052FF` on `#1D1D20`, 2.92:1, needs 4.5:1, 11.5px. Found in this
  recheck, not in `fix-d5.json` (which reported app-dark total 1 node;
  my run shows 2 on #/home dark). Persistent at t+4/12/25s in this
  environment, where the live reads never resolve so the pill never
  leaves pending — state-dependent. Present in light too, but axe does
  not flag it there (lighter pill background).
- Minor follow-ups from the D1–D3 loop, still open: after clicking an
  in-page anchor link (#product / #how) focus stays on the now-hidden
  link; `ui/app/dist/assets/motion-*.js` contains a stale minified
  copy of motion.js (frozen build artifact, not a live caller).
- The app DOM proof path (click → prove in a real browser) and a live
  end-to-end deal from the app are still unexecuted. Live Sepolia reads
  remain unmeasurable from this VM's headless Chromium (egress-proxy
  CONNECT failure — environment artifact, same as before); the
  Unverified fallback is what was verified.

## Per-surface results

| Surface | Console errors | Page errors | Failed requests | CSP violations | Axe violations | CLS | Overflow @390px |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Landing desktop | 4* | 0 | 3* | 0 | 1 (6 nodes) | 0.032 PASS | no |
| Landing mobile | 4* | 0 | 3* | 0 | 1 (6 nodes) | **0.089 FAIL (flaky, see §CLS)** | no |
| Landing `?scene=0` desktop | 4* | 0 | 3* | 0 | 0 | 0.001 | no |
| Landing `?scene=0` mobile | 4* | 0 | 3* | 0 | 0 | 0.003 | no |
| Landing, fonts held 1.5 s | 4* | 0 | 3* | 0 | 1 (6 nodes) | 0.001 | no |
| App #/home desktop | 18*† | 0 | 16* | 1† | 1 (1 node) | 0.0003 | no |
| App #/deals/new desktop | 2† | 0 | 0 | 1† | 1 (1 node) | 0.0002 | no |
| App #/verify desktop | 2† | 0 | 0 | 1† | 1 (1 node) | 0.0002 | no |
| App #/help desktop | 2† | 0 | 0 | 1† | 1 (1 node) | 0.0000 | no |
| App #/home mobile | 18*† | 0 | 16* | 1† | 1 (1 node) | 0.002 | **YES — 423px wide** |
| App #/deals/new mobile | 2† | 0 | 0 | 1† | 1 (1 node) | 0.001 | **YES — 423px wide** |
| Docs index desktop | 0 | 0 | 0 | 0 | 0 | 0.000 | no |
| Docs the-loop desktop | 0 | 0 | 0 | 0 | 0 | 0.000 | no |
| Docs index mobile | 0 | 0 | 0 | 0 | 1 (1 node) | 0.000 | no |

\* All `ERR_TUNNEL_CONNECTION_FAILED` requests are to
`celo-sepolia.drpc.org` (landing + app) and `forno.celo.org` (app
only). **This is an environment artifact, not a site defect:** `curl`
from the same VM reaches `celo-sepolia.drpc.org` (HTTP 200,
`eth_blockNumber`, 0.86 s) and `forno.celo.org` (405) fine — the
headless Chromium's CONNECT through this VM's egress proxy fails.
Live Sepolia reads could therefore **not** be verified in this
environment. What *was* verified is the honest fallback: every leg
shows **Unverified** with "Read failed — retrying" / "Sepolia RPC did
not answer", never OK. Re-verify live reads from a network where the
browser can reach the RPC.

† One of the console errors on every app route is the CSP
`style-src` violation (§D3), plus a `frame-ancestors`-in-`<meta>`
warning (§D8). The other 16 on #/home are the RPC tunnel failures.

Long tasks after first paint: none over 200 ms anywhere (max observed
132 ms, landing mobile). No `pageerror` on any page.

## What passed

- **Landing `?scene=0`**: no canvas, `scene.js` never requested,
  static receipts row visible (3 receipts), no pins stacked anywhere
  (0 pins). Calm-water/reduced-motion path equivalent by code.
- **Scene on**: canvas mounts, receipts row hidden, live panel visible.
- **Proof strip**: renders live (Agent 1252, Verifier, Settlement,
  Close, Funding + "Recorded — not a mainnet claim") — it is built by
  `live.js`, not by the `#proof-facts` fallback `landing.js` removes.
- **Fonts (landing only)**: Geist and Geist Mono actually loaded
  (`document.fonts`: Geist 100–900 loaded, Geist Mono loaded).
  Font-delay CLS 0.001 — the fallback overrides hold.
- **Landing keyboard (desktop)**: Tab walk reaches skip link, brand,
  nav links, theme toggle, CTAs; FAQ toggles with Enter
  (`aria-expanded` false → true, answer visible); no focused element
  under the nav (0 of 8 sampled stops). Skip link slides in on focus
  (`styles.css:78-84`, `top: -48px` → `:focus top: 12px`).
- **App keyboard**: Tab reaches Connect wallet and all six new-deal
  form fields (`#f-amount`, `#f-face`, `#f-advance`, `#f-business`,
  `#f-invoice`, `#f-recipient`) then "Generate the proof…".
- **App routes**: #/home, #/deals/new, #/verify, #/help all render
  with correct H1s; Connect wallet widget present; "MAINNET WRITES
  DISABLED" pill visible on every route. No wallet connected, nothing
  signed, no transaction sent.
- **Docs search**: `/` opens the dialog, input focused, typing
  "WrongQuoteHash" returns 2 results (The loop, Proofs and quotes)
  with correct snippets. Escape closes the dialog. Sidebar (21 links)
  and prev/next work: the-loop NEXT → proofs-and-quotes, sidebar →
  quickstart. (But see §D2: opening a result from the docs home 404s.)
- **Docs**: 0 console errors, 0 failed requests, 0 CSP violations,
  CLS 0.000 on every page checked.
- **check-tokens**: PASS — `node ui/shared/scripts/check-tokens.mjs`:
  "Tokens in sync with shared/styles.css: 51 tokens. No colour
  literals outside the token blocks in 23 files."
- **First load (landing, gzip -9)**: 180,696 B total — inside the
  300 KB budget (PERF.md's ~126 KB estimate counted only the latin
  font; mono 23 KB + italic 31 KB also load on first paint).
  Raw transfer over the ungzipped test server was ~350 KB.
- **CSP metas recorded**:
  - Landing: `default-src 'self'; script-src 'self'; style-src 'self';
    img-src 'self' data:; font-src 'self'; connect-src 'self'
    https://celo-sepolia.drpc.org; object-src 'none'; base-uri 'self';
    form-action 'none'; frame-ancestors 'none';
    upgrade-insecure-requests`
  - App: same shape plus `https://forno.celo.org`, minus
    `form-action` / `upgrade-insecure-requests`.
  - Docs: `default-src 'self'; script-src 'self'; style-src 'self';
    img-src 'self' data:; font-src 'self'; connect-src 'self';
    object-src 'none'; base-uri 'none'; form-action 'none'`
    (no `frame-ancestors` — correct for a meta tag).

## Defects

### D1 — HIGH — Landing burger does nothing on mobile
`ui/landing/landing.js:411-421` + `ui/shared/motion.js:393-404`.
`motion.js` `initNav()` returns `null` for the plain landing nav (no
`.trig` / `.nav-panels`) — by design, "owned by the page script".
But `landing.js` sets `motionNav = true` whenever `initMotion()`
succeeds, regardless of whether `initNav()` wired anything, so
`installBurgerFallback()` (landing.js:301-321) never runs. Result: the
burger has **no click handler at all**. Verified in the browser four
ways — real click, programmatic `.click()`, keyboard Enter, keyboard
Space — `aria-expanded` stays `"false"`, `#nav-mobile` stays
`hidden`. The mobile nav is unusable; the only mobile way into
Docs/App is the hero CTAs. Fix: gate `motionNav` on `initNav()`'s
return, or always install the fallback when `initNav()` returns null.

### D2 — HIGH — Docs search result opens a 404 from the docs home page
`ui/docs/docs.js:220-224` + `ui/docs/build.mjs:551`.
`openResult()` builds `url = docRoot + "content/" + entry.url`.
`data-root` is emitted content-relative (`build.mjs:551`), so on
`content/index.html` it is `""` and the URL becomes
`content/guide/the-loop.html`, resolved against
`/docs/content/` → `/docs/content/content/guide/the-loop.html`
→ **404** (python http.server "Error response"). Verified live:
pressing Enter on the "WrongQuoteHash" result landed on that doubled
URL. From nested pages (`data-root="../"`, e.g. `guide/the-loop.html`)
the same formula accidentally resolves correctly, so search only
breaks from the docs home — the most common entry point. Also note
the task brief said the docs home is `ui/docs/index.html`; it is
actually `ui/docs/content/index.html` (no `ui/docs/index.html`
exists). Fix: resolve `entry.url` against the docs root, not by
string-concatenating `"content/"` onto a content-relative root.

### D3 — HIGH — App violates its own CSP on every route
`ui/app/dist/index.html:6` (CSP meta, `style-src 'self'`) vs
`ui/app/dist/assets/index-CFjdT6bX.js:8`. The bundle injects an inline
`<style>` at runtime (RainbowKit): one `securitypolicyviolation`
event per page load (`style-src-elem :: inline`), one console error
per route, on desktop and mobile. The page still renders (the style
is blocked, not the app), but the "strict CSP, no violations" claim
fails on the app's every route. Fix: add the reported hash
(`sha256-digGk6H6raFg2+m4OcOSDWeN38nmFsnOhvmQFGrkZAo=`) to
`style-src`, or stop the library injecting inline styles.
(Static `dist/index.html` title is still "Scoped-on-Celo — …";
the runtime title is correctly "Caspir — …" — stale pre-JS title only.)

### D4 — MEDIUM — App horizontal overflow at 390px (33px)
`ui/app/src/components/Shell.tsx:100-121` + `ui/app/src/index.css:103-111`.
`scrollWidth` 423 vs viewport 390 on #/home and #/deals/new mobile.
The overflowing element is RainbowKit's Connect wallet button wrapper
(`div.iekbcc0`, right edge 423px) inside `.appbar`: the appbar is a
non-wrapping flex row (menu button + "MAINNET WRITES DISABLED" pill +
spacer + theme button + wallet button) whose children cannot shrink
enough at 390px. Visible in `app-home-mobile.png`: the Connect wallet
button is cut off at the right edge. Fix: let the appbar wrap or
shrink (e.g. hide/collapse the pill text or the wallet label at
small widths).

### D5 — MEDIUM — Axe colour-contrast failures on all three surfaces
WCAG 2.2 AA, `color-contrast`, serious, `--ink3: #8A8A8A`
(`ui/shared/tokens.css:36`):
- **Landing** (6 nodes, desktop + mobile, scene on only): the live
  panel's `.live-leg-note` ("Read failed — retrying", 12px):
  3.45:1, needs 4.5:1. Source: `ui/shared/live.js:380-382`
  (`note.style.color = "var(--ink3)"`). Same `--ink3` is used for
  the recorded label (live.js:400) and freshness line (live.js:430).
- **App** (1 node, every route): `<span class="g">Home</span>` etc.,
  the grey first line of the two-tone H1, 34px: 2.83:1, needs 3:1.
  Source: `ui/app/src/components/Shell.tsx:146`.
- **Docs mobile** (1 node; desktop passes): `<span class="g">Docs</span>`,
  21.08px normal weight: 3.13:1, needs 4.5:1 (not "large" text at
  this size/weight). Source: `ui/docs/build.mjs:530`. Desktop passes
  only because the same text is ≥24px there (3:1 threshold).
Fix: darken `--ink3` on light (or use `--ink2` `#5C5C5C` for these
small/grey texts). Note the design-system rule says `--ink3` is for
large text only — the live-leg notes violate that rule directly.

### D6 — MEDIUM — Landing mobile CLS is flaky and fails ~40% of loads
Budget ≤ 0.05. Desktop is stable at 0.031–0.032 (PASS). Mobile over
5 repeat loads: `[0.0061, 0.0061, 0.0888, 0.0888, 0.0061]` — 2 of 5
**fail at 0.089**. The shift is a single ~0.086 entry at ~300 ms
moving H1, hero-sub, hero-CTAs and hero-frame: `.hero-proof`
(`ui/landing/landing.css:9-13`, no reserved height) grows from empty
to 62px when `landing.js:80-82` fills `#hero-status` ("RECORDED"
pill) and the agent id after the module executes. If the module runs
before first paint there is no shift; if paint wins the race, the
whole hero jumps. Same mechanism explains the desktop 0.031 (same
pixel shift, larger viewport). The font-delay run (CLS 0.001) rules
fonts out. Fix: reserve the height (`min-height` on `.hero-proof`)
or render the pill server-side in the HTML.

### D7 — LOW — App + docs do not load Geist at all
`document.fonts` is empty on every app and docs page; the app bundle
CSS and `ui/docs/docs.css` contain **zero** `@font-face` rules, and
the docs pages link only `tokens.css` + `docs.css` (no `fonts.css`).
`--sans` still names Geist first, so both surfaces render in the
Inter/system-ui fallback (canvas test on docs: "Geist" measures
identically to monospace fallback). The design rule is "one sans
family: Geist". Landing is fine (Geist + Geist Mono genuinely
loaded). Fix: load `shared/fonts.css` (or bundle the faces) on app
and docs. (My first-pass `document.fonts.check('16px Geist')`
returned true here — that API returns true when no face matches and
the text falls back, so it cannot be trusted as a load check.)

### D8 — LOW — `frame-ancestors` in a `<meta>` CSP is ignored
Landing (`ui/landing/index.html:10`) and app (`ui/app/dist/index.html:6`)
both log "The Content Security Policy directive 'frame-ancestors' is
ignored when delivered via a `<meta>` element" on every load. It is a
warning, not a violation event, but it means the intended
framing protection is not in effect unless a real header is sent.
Docs (no `frame-ancestors` in its meta) does not log it. Fix: drop it
from the meta and send it as an HTTP header, or drop it.

### D9 — LOW — Proof strip is full-bleed, outside the page column
`ui/shared/live.js:593-598` (`buildStrip` appends `.proof-strip-inner`
to `SECTION#proof-strip`) instead of inside `.wrap`. Measured:
strip left edge 0px vs `.wrap` left edge 100px at 1440px (at 390px
both are 0, so it only shows on desktop). Visible in
`landing-desktop-scene0.png`: the strip row starts at the viewport
edge while every other section is inset. Fix: append the strip inside
`#proof-strip .wrap` (or give `.proof-strip-inner` the wrap's
margins).

### D10 — LOW — App "Contracts reachable" copy contradicts its own status
`ui/app/src/pages/Home.tsx:111-115`: `done`/`failed` are live-driven,
but `sub` is a static string — "Verifier … and settlement … both
return code." — shown even when the read failed and the pill reads
UNVERIFIED (visible in `app-home-mobile.png`). The sibling steps
make their subs conditional on the read; this one should too.

## Not measured / caveats

- **Live Sepolia reads**: unmeasurable from this VM's headless
  Chromium (egress-proxy CONNECT failure, see above). The honest
  Unverified path is verified; the live-value path is not. The
  "Sepolia RPC did not answer" freshness line and the 30 s retry
  loop behaved as designed.
- **Reduced-motion / Calm water live toggle**: not exercised in the
  browser beyond `?scene=0` (equivalent static path). The toggle
  button is present and focusable.
- **Long-task / idle-thread budgets**: no long task > 200 ms was
  observed after first paint (max 132 ms); idle-thread % was not
  instrumented.
- **Keyboard walk completeness**: the desktop Tab walk was sampled
  (8 stops before a duplicate-key stop); the full page was not
  walked stop-by-stop. Burger keyboard behaviour could not be
  tested beyond Enter/Space because the menu never opens (D1).
- **First-load total** is gzip -9 of the files the browser requested
  (180,696 B); no gzip-capable server was available for a
  wire-measured figure.

## Screenshots (in this directory)

- `landing-desktop.png`, `landing-mobile.png` (full-page)
- `landing-desktop-scene0.png`, `landing-mobile-scene0.png`
- `landing-mobile-burger-open.png` (menu never opened — shows the
  closed state; evidence for D1)
- `landing-desktop-fontdelay.png` (fonts held 1.5 s)
- `app-home-desktop.png`, `app-deals-new-desktop.png`,
  `app-home-mobile.png`, `app-deals-new-mobile.png`
- `docs-index-desktop.png`, `docs-the-loop-desktop.png`,
  `docs-index-mobile.png`, `docs-search-wrongquotehash.png`

## check-tokens

`node ui/shared/scripts/check-tokens.mjs` — **PASS** (51 tokens in
sync, no colour literals outside token blocks in 23 files).
