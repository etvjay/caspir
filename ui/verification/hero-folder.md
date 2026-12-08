# Hero folder — record

Date: 2026-12-08 ~09:35 WAT. Jason: "place this inside the card instead. Remove any overlay".

## What changed

- The hero card now shows Jason's folder image (manila folder, paperclip,
  blank label, teal tab) clean, with nothing overlaid on it. No canvas
  beads, no SVG beads, no panel on top of the picture.
- The live panel sits below the image in flow on all viewports (desktop
  too, not just mobile), then the receipts row below that, all inside
  the card.
- The scene mount is removed from `ui/landing/landing.js` (no more
  `loadScene()`, no `wl:calm` listener). The "Calm water" pill is gone
  from the landing: with no scene and no looping motion left there, it
  did nothing. `ui/shared/shared.js` still exports `calmToggle()` for
  other pages; untouched.
- The generated `hero-scene.png` is deleted from `ui/landing/assets/`.
- The folder is served as `ui/landing/assets/hero-folder.webp`
  (1600x1600, quality 88): 152,924 bytes, down from 1,990,091 bytes as
  PNG. The lossless source PNG is kept on disk, untracked, as the
  master; `build-publish.py` now excludes `media-generation-*.png`
  from the publish tree alongside the `*.json` sidecars.
- No hero copy, section order, or live-panel data changed.

## Measurements (desktop 1440, from the probe screenshots)

- Folder displayed at 440px wide (square, so 440px tall), centred,
  never stretched or cropped.
- Card total height ~965px (image 440 + live panel ~380 + receipts
  ~90 + padding). That is tall: the old overlay card was 480–620px.
  The height is the honest consequence of a square image at a readable
  size plus the panel and receipts in flow; it was not shrunk into a
  crop, per the brief.
- Mobile 390px: folder ~342px wide, panel below in flow, receipts
  pills stacked below. No horizontal overflow.

## Notes

- The image's own background is pure white; the card surface is light
  grey (`--surface`), so the picture reads as a white photo-block on
  the card. Deliberate-looking, not a defect.
- `ui/shared/scene.js` now has no importer (landing was the only one;
  motion.js and shared.d.ts only mention it in comments). It is still
  copied into the publish tree verbatim via `ui/shared/`. Left in
  place; deleting shared code was out of scope.
- Mobile panel title wraps to two lines at 300px width; pre-existing,
  left untouched.
- The live panel reads "Unverified / Read failed — retrying" in the VM
  screenshots: this VM cannot reach Forno (ERR_TUNNEL_CONNECTION_FAILED).
  Known artifact; a real browser settles the legs from live reads.

## Verification

- `build-publish.py`: 148 files, link check PASS. Publish `assets/`
  holds only `hero-folder.webp`.
- `check-tokens` (ui/shared/scripts/check-tokens.mjs): PASS, 52 tokens.
- `node --check ui/landing/landing.js`: OK.
- Headless Chromium over local HTTP, desktop 1440 + mobile 390:
  folder clean at top, panel below in flow, receipts below that, no
  overlay, no beads, no Calm water pill. Console clean apart from the
  Forno tunnel failures.
- Secret audit of the publish tree: clean.
- Screenshots: `hero-folder-desktop.png`, `hero-folder-desktop-full.png`,
  `hero-folder-mobile.png`, `hero-folder-mobile-full.png` (this folder).
- Live (curl, after Pages deploy): `/`, `landing.css`,
  `assets/hero-folder.webp` (200, 152,924 bytes), `/app/`, `/docs/`
  all 200; live index references `assets/hero-folder.webp` (1 mention,
  0 mentions of `hero-scene`); the old `assets/hero-scene.png` is 404.

## Ship

- Master `1ab3e1e` ("feat(ui): hero card shows Jason's folder image, no
  overlay — live panel and receipts below in flow"), `origin/main` +
  `origin/master`; gh-pages `7518a19`. (The master commit was amended
  once before push to fill in these hashes; its pre-amend hash was
  `ce513c4`, which the gh-pages commit message still cites.)
