# Hero image — generated scene in the landing hero card

## What changed

The generated hero scene (`ui/landing/assets/hero-scene.png`, 2736×912, renamed
from the media-generation output) is now the hero card's backdrop picture.

- `ui/landing/index.html`: `<img class="hero-photo" src="assets/hero-scene.png">`
  as the first child of `.hero-card`, behind the canvas beads and the live panel.
- `ui/landing/landing.css`: `.hero-photo` fills the card with `object-fit: cover`
  (crops the sides, never stretches or letterboxes). On narrow screens
  (≤860px) it is confined to the 300px scene band on top; the live panel sits
  below it in flow on its own surface. `#hero-scene` got an explicit
  `z-index: 1` so the layering (photo 0, canvas 1, panel 2) is deliberate.
- `ui/scripts/build-publish.py`: `ui/landing/assets/` is copied to publish
  `assets/` (generation sidecar JSONs excluded) and `ui/landing/assets/*`
  maps to `assets/*` in the remapper, so the link check covers the image.

## Placement decision (beads)

The photo's own beads sit at ~47% of the card height, centred on the
document; the live canvas beads sit at 26%, spread across the card. The two
rows are clearly separated, so the photo's beads read as part of the picture
and the canvas beads read as the live overlay — no clash in the screenshots.
The `?scene=0` / Calm water / reduced-motion fallback is unchanged: the drawn
SVG beads stay, over the photo, with the receipts row.

## Verification (headless Chromium, rebuilt publish tree over local HTTP)

- Desktop 1440×900: photo fills the card, document and beads visible, ghost
  dissolve at the right edge, live beads clear of the photo's beads, panel
  bottom-right on its own surface. `hero-image-desktop.png`.
- Mobile 390×844: photo fills the 300px scene band, document fully visible,
  panel below in flow. `hero-image-mobile.png`.
- `?scene=0` desktop: photo + drawn SVG beads + receipts row; card never
  empty white. `hero-image-desktop-scene0.png`.
- `check-tokens` PASS (52 tokens, no colour literals); link check PASS
  (148 files); secret audit clean; no console errors in any probe.
- Live reads show "Unverified / Read failed — retrying" in these screenshots:
  the VM cannot reach Forno (ERR_TUNNEL_CONNECTION_FAILED), the known VM
  artifact, not a regression. Beads stay blue (waiting) until a live read
  settles them green.

## Notes

- The PNG is 1.2 MB. If page weight matters, a WebP re-encode of the same
  image would cut it substantially; not done here — the task named the PNG.
- The mobile panel title wraps to two lines at 300px width; pre-existing,
  not touched.
