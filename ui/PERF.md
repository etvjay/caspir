# PERF — latency and layout-shift budgets (landing page)

Budgets are from the design-system skill (`references/motion.md`,
"Performance budgets"), adapted to this build: the hero scene here is
a 2D canvas (`shared/scene.js`, backdrop agent), not three.js, so
there is no 132 KB WebGL bundle in the first load at all.

Status labels are honest: **measured** means measured on this VM on
2026-12-07 from the files as they stand; **estimate** means summed
from measured file sizes, not observed in a browser; **unmeasured**
means no headless browser exists on this VM to observe it — the
verification agent must measure it with the commands in §5.

## 1. Budgets

| Budget | Limit | Status |
| --- | --- | --- |
| JS before the scene | ≤ 120 KB gzip | **Measured 77,667 B gzip — PASS** (83,590 B if scene.js's math is counted, still PASS) |
| Total first load | ≤ 300 KB | **Estimate ~126 KB — PASS** (see §2; browser-observed figure still open) |
| CLS | ≤ 0.05 | **Unmeasured** — reservations in place (§3); no browser on this VM to observe it |
| No long task > 200 ms after first paint | — | **Unmeasured** — see §4 |
| Idle main thread | ≤ 5% | **Unmeasured** |
| Animate only transform / opacity outside canvas | — | **By construction** — motion.js animates clip-path (nav panel, no layout), transform and opacity only; CSS loops are transform/opacity |

## 2. Measured sizes (gzip -9, 2026-12-07)

JS before the scene — the files the landing page loads before the
hero scene starts (GSAP, ScrollTrigger and Lenis are lazy-loaded by
`shared/motion.js` only when motion is allowed; under Calm water none
of them downloads):

| File | Raw | gzip |
| --- | --- | --- |
| `vendor/gsap/gsap.min.js` | 72,214 | 28,012 |
| `vendor/gsap/ScrollTrigger.min.js` | 43,380 | 17,663 |
| `vendor/lenis/lenis.min.js` | 12,790 | 3,637 |
| `shared/motion.js` | 28,110 | 8,694 |
| `shared/shared.js` | 7,584 | 2,817 |
| `shared/boot.js` | 808 | 449 |
| `shared/config.js` | 7,929 | 3,842 |
| `shared/live.js` | 23,717 | 7,428 |
| `landing/landing.js` | 15,852 | 5,125 |
| **Total** | | **77,667** |

`shared/scene.js` (17,025 raw / 5,923 gzip) loads lazily — after the
`load` event, in view, idle — so it is not in the critical path; the
skill's 86 KB figure counted the scene's math, and even with it the
total is 83,590 B, inside the 120 KB budget with ~36 KB headroom.

First-load estimate (landing page, motion allowed, scene on):
HTML 3,850 + CSS 9,556 (`fonts.css` 1,409 + `tokens.css` 1,441 +
`styles.css` 4,336 + `landing.css` 2,370) + JS before the scene
77,667 + scene.js 5,923 + preloaded font
`geist-latin-wght-normal.woff2` 29,400 ≈ **126,396 B**. No images,
no three.js, no other fonts on first load (Mono and latin-ext load on
demand; the preload line itself is still open — see §6). woff2 is
already compressed: do not gzip it (gzip -9 makes the latin file
*larger*, 29,453 B); serve it as-is with `Content-Type: font/woff2`
and `Cache-Control: public, max-age=31536000, immutable`.

## 3. CLS ≤ 0.05 — what reserves the space

- **Hero / scene:** `.hero-card` has a fixed height —
  `clamp(600px, calc(100vh - 220px), 760px)` on desktop, `470px`
  under the mobile breakpoint (`landing/landing.css`). The scene
  canvas, pins and receipts fill that box; nothing below it moves
  when the scene starts, freezes, or never loads.
- **Live panel:** `#live-panel` is absolutely positioned inside the
  hero card (`right: 24px; bottom: 24px; width: min(360px, ...)`),
  and `#live-panel:empty { display: none; }`. It never takes part in
  page layout, so the live read arriving cannot shift anything.
  (Open: when the hero is `.no-scene`, panel and scene are hidden and
  the static `.receipts` row shows instead — same reserved box.)
- **Proof strip:** `#proof-strip-body` is filled synchronously by
  `landing/landing.js` with the labelled recorded fallback before
  `live.js` replaces it with live reads, so the strip has its content
  height from the first paint; the live swap replaces like for like.
  Open: no `min-height` on the strip — if `landing.js` itself fails,
  the strip collapses. Acceptable degradation, but the verification
  agent should confirm the strip's height with JS disabled is the
  only shift, and it happens before first paint.
- **Fonts:** `shared/fonts.css` declares the `Geist Fallback`
  face (local Arial / Liberation Sans, `size-adjust: 102.24%`,
  `ascent-override: 98.3%`, `descent-override: 28.86%`,
  `line-gap-override: 0%`) carried from the skill's Chromium
  measurement; `--sans` is `"Geist", "Geist Fallback", "Inter",
  system-ui`. Widths that must not rewrap use `em`, not `ch`.
  Cross-check 2026-12-07 against the vendored Fontsource 5.3.1 files
  (fontTools): Geist hhea ascent 100.5% / descent 29.5% of its 1000
  upm, line-gap 0 — the carried values sit close to the vendored
  files' own metrics, but the files are a different build from the
  one the skill measured, so the verification agent must re-measure
  CLS with the font files held back 1.5 s (command in §5) and
  re-measure the overrides if CLS regresses.
- **Script-drawn content:** the hero proof line (`#hero-status`,
  `#hero-agent-id`) is inline text inside a line that already has
  copy, so filling it cannot move the line; the scene canvas is
  inside the fixed-height hero card.

## 4. Long tasks and main thread

- No long task over 200 ms after first paint: **unmeasured**. The
  known risk from the skill is the scene's first draw compiling
  shaders on the CPU; this build's scene is 2D canvas, so that
  specific risk does not apply, but the scene start, the first live
  RPC batch and GSAP's first tick are still unobserved. Measure with
  the trace command in §5.
- `initMotion()` lazy-loads GSAP/ScrollTrigger/Lenis after the
  landing module runs; nothing in `motion.js` does layout work at
  load. `gsap.ticker.lagSmoothing(0)` is set so a heavy scene frame
  cannot starve the ticker and make a tween jump to its end.
- Lenis is destroyed the moment Calm water switches on, and recreated
  when it switches off (`onCalmChange` in `motion.js`); loops stop
  through `[data-calm]` and the `prefers-reduced-motion` media query
  in `shared/styles.css`.

## 5. How to measure (verification agent)

No Chromium/Playwright exists on this VM, so none of the below has
been run here. Run on a machine with headless Chromium:

```sh
# Serve the UI statically (from ~/workspace/scoped-celo):
cd ui && python3 -m http.server 8130
# or: npx serve -l 8130

# CLS + long tasks + console errors, desktop and phone:
npx playwright test --project=chromium  # or a one-off script:
node -e "
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  for (const [w, h, name] of [[1440, 900, 'desktop'], [390, 844, 'phone']]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const shifts = [];
    await page.evaluateOnNewDocument(() => {
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls = (window.__cls || 0) + e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('http://localhost:8130/landing/index.html', { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000);
    console.log(name, 'CLS =', await page.evaluate(() => window.__cls || 0));
  }
  await browser.close();
})();"

# CLS with the font files held back 1.5 s (the skill's font test):
# block/route-abort **/vendor/fonts/*.woff2 with a 1500 ms delay, then
# read window.__cls as above. Expect ≤ 0.05; the skill's measured
# range on the moodboard was 0.0001–0.0021.

# Long tasks: in the same session, collect PerformanceObserver
# 'longtask' entries after first paint and assert none exceeds 200 ms
# (note: the skill's moodboard run did NOT meet this on SwiftShader
# — 420 ms scene start — because software GL compiles shaders on the
# main thread; re-measure on a real mid-range phone/GPU).

# Total first load: the Network panel or
#   curl -s -H 'Accept-Encoding: gzip' -o /dev/null -w '%{size_download}\n' \
#     http://localhost:8130/landing/index.html
# summed per asset, or a HAR export; compare with the §2 estimate.
```

## 6. Open items (motion agent)

- **Font preload line not yet in the landing page.** `landing/index.html`
  includes `fonts.css` but no
  `<link rel="preload" href="../vendor/fonts/geist-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>`.
  The line is documented in `vendor/README.md`; the landing agent
  owns `index.html` and must add it (one line, `<head>`).
- **CLS, long tasks, idle thread: unmeasured** (no browser on this
  VM). Commands above; the verification agent owns the measurement.
- **Proof strip has no `min-height`** if `landing.js` fails — see §3.
- **Nav drop-downs are not on this landing page.** The page uses a
  minimal white nav (plain links + burger, owned by `landing.js`);
  `initNav()` therefore returns null there by design — it wires only
  the skill's `.trig` / `.nav-panels` drop-down markup, and activates
  on any surface that uses it. The full drop-down state machine
  (measured timings, keyboard contract) is implemented in
  `shared/motion.js` and ready.
- **Font fallback overrides** are the skill's values carried over,
  cross-checked but not re-measured in a browser — see §3.
