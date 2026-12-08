# Hero card backdrop fix — 2026-12-08

Jason, looking at the live site: "the hero card, there's no backdrop in it?
Just plain white?"

## Diagnosis (headless Chromium, rebuilt publish tree, load gate waited out)

The scene was mounting. It was not a mount failure:

- `scene.js` mounted: canvas 1162x600 desktop / 324x560 mobile, opacity 1,
  frame class `hero-frame scene-on`. Calm water off, `prefers-reduced-motion`
  off, Save-Data off, no import or console errors (only the known VM
  Forno `ERR_TUNNEL_CONNECTION_FAILED` — the VM cannot reach Celo RPC).
- The beads were being painted (blue pixels, alpha 148-206 at the bead
  centres). The ledger lines were drawn at alpha 0.05-0.09 — pixel
  samples read alpha 0-5, invisible at a glance.

Why the card still read as plain white:

1. **The beads sat at 74% of the card height — directly under the live
   panel.** On mobile the panel is 452px tall in a 560px card (81% of
   it, full width): all four beads were behind the opaque panel.
   On desktop the panel (373px, bottom right) hid the payout bead and
   the other three sat below the fold at 1440x900.
2. **The ledger lines were too faint** (alpha 0.05-0.09) to register.
3. **The beads were small** (5px core) and easy to miss even where visible.
4. **The scene-off fallback was a gradient plus Sepolia pills** — and the
   landing page short-circuited `scene.js` entirely when the scene was
   off, so the fallback never drew anything but the receipts row on a
   plain card.

The live panel itself was not cut off: bottom-anchored inside the card
on both viewports. It was only too tall to share the card with the scene
on a phone.

## Fix

`ui/shared/scene.js`, `ui/landing/landing.js`, `ui/landing/landing.css`
(3 files, no copy / section-order / live-panel-data changes):

- **Bead path moved up: 0.74 -> 0.26 of the card height** (curve
  amplitude 0.05 -> 0.03), so every bead clears the panel on desktop
  (panel top sits at ~0.34) and sits inside the scene band on phones.
- **Backdrop made visible at a glance:** ledger lines 0.05/0.09 ->
  0.10/0.16, bead path 0.14 -> 0.22, bead core 5px -> 7px (ring 8.5 ->
  11, glow 13 -> 16), resting core alpha 0.55 -> 0.8. Same calm
  character: no glows, no gradients, no motion loops (the slow 16s
  ambient shimmer is unchanged, and still freezes under Calm water).
- **Mobile card stacks (<= 860px, the width scene.js already uses for
  its mobile bead positions):** scene band 300px on top, live panel
  below it in flow. The overlay stays on desktop.
- **Static fallback is now drawn, not a gradient:** when the scene is
  not allowed (`?scene=0`, Calm water, reduced motion, Save-Data, no
  canvas), the card shows the same backdrop as a static SVG — seven
  ledger lines, the bead path and the four blue beads, from the same
  geometry the canvas uses (percentages, no viewBox, so radii stay
  circular). The Sepolia receipts row is gone; the landing page's own
  receipts row (Celo mainnet) is the fallback content. `landing.js`
  no longer short-circuits the scene import when the scene is off, so
  `scene.js` owns the gates and the fallback in one place.
- `.no-scene` now hides only the canvas and the live panel, so the
  static SVG stays visible.

## Verification (rebuilt publish tree, CDP probe, desktop + mobile)

- Desktop: beads at card-y 158-173, blue pixels alpha 207-238, all four
  clear of the panel. Mobile: beads at scene-y 78-87, all clear; card
  stacks (300px scene band + panel in flow).
- `?scene=0` desktop + mobile: static SVG present (12 circles, 7 lines,
  1 polyline), receipts shown, panel hidden — the card is never empty
  white.
- `check-tokens`: PASS (52 tokens, no colour literals). Link check:
  PASS (147 files). Secret audit of the changed files: clean.
- Screenshots: `hero-backdrop-desktop.png`, `hero-backdrop-mobile.png`,
  `hero-backdrop-desktop-scene0.png`, `hero-backdrop-mobile-scene0.png`
  in this folder.
- Live reads still need a real browser to confirm: the VM cannot reach
  Forno, so the panel reads "Unverified / Read failed — retrying" in
  these screenshots, as before. The beads stay blue (waiting) until a
  live read settles them green.

## Ship

Master `fix(ui): hero card backdrop — beads visible, mobile stack, drawn static fallback`, pushed to `origin/main` and `origin/master`; gh-pages pushed; live verified with curl (200s on `/`, `/app/`, `/docs/`, `landing.css`, `shared/scene.js`).
