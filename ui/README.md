# UI — landing + app + docs

Twinkle-style, white, NOT bento. Built on the Wrackline design-system
and web-build skills (copied to `~/workspace/custom-skills/
wrackline-design-system/` and `wrackline-web-build/`; originals in
`~/workspace/wrackline-skills/`).

Product name is a single constant: `ui/shared/config.js`
`PRODUCT_NAME` (DECIDED: "Caspir" — Jason 2026-12-07; ghost framing:
the document is invisible, only the proof appears). The repo, files,
and ERC-8021 tag are NOT renamed.

## Surfaces (static, no CDN, no inline script, strict CSP)

| Surface | Source | Serves from |
| --- | --- | --- |
| Landing | `ui/landing/` — static HTML/CSS/ES modules | `ui/landing/index.html` |
| App | `ui/app/` — Vite + React + wagmi/RainbowKit (Sepolia live; mainnet writes DISABLED) | `ui/app/dist/` |
| Docs | `ui/docs/` — Markdown in `content/` built by `build.mjs` | `ui/docs/` |

Cross-surface links are relative (`../app/`, `../docs/`, `../landing/`).

## Shared code (one copy)

| Piece | File | Owned by |
| --- | --- | --- |
| Tokens (canonical, light-first) | `ui/shared/tokens.css` | setup (copy of the skill's) |
| Facts: name, addresses, evidence, limits | `ui/shared/config.js` | setup — ONE source per fact |
| Shared components (nav, pills, footer, buttons) | `ui/shared/styles.css` | landing agent (extends) |
| Shared behaviour (footer, theme, Calm water, status pills, RPC batch) | `ui/shared/shared.js` | landing agent (extends) |
| Theme + Calm water before first paint | `ui/shared/boot.js` | setup |
| Hero backdrop (canvas ledger/proof motif, lazy, static fallback) | `ui/shared/scene.js` | backdrop agent |
| Live Sepolia reads + live panel | `ui/shared/live.js` | backdrop agent |
| Motion: Lenis, GSAP reveals, nav, micro-interactions | `ui/shared/motion.js` | motion agent |
| Vendor (GSAP, Lenis, Geist — pinned, no CDN) | `ui/vendor/` | motion agent |
| Token check (adapted from the skill) | `ui/shared/scripts/check-tokens.mjs` | motion agent (adapt paths to `ui/`) |

## Design rules (from the Wrackline design system)

- White page, ~92% greys, colour only as pops (status dots, pills, big
  numbers on dark). Light theme is the DEFAULT here (Twinkle is white);
  dark via the theme toggle. At most one dark card per view.
- Geist, weight 500 display, tight tracking; two-tone headlines (grey
  first line, ink second). Geist Mono only for hashes/addresses/amounts.
- Status is never colour alone: a pill with a shaped dot + a word.
  Unknown is never healthy; overall status is the worst leg.
- **Motion only advances on an observed fact.** A leg stays
  dashed/pending until its on-chain read-back confirms it.
- **Real data or nothing.** Live Sepolia reads or labelled recorded
  figures with hashes. No fake customer logos, no invented numbers.
- Calm water: respect `prefers-reduced-motion` + in-page toggle;
  information never depends on animation; scene never loads under it.
- The app never signs except through the visitor's wallet; the site
  never holds a key. Mainnet writes DISABLED in this build.

## File ownership (subagents do not cross these lines)

- Landing agent: `ui/landing/*`, `ui/shared/styles.css`, `ui/shared/shared.js`
- Backdrop agent: `ui/shared/scene.js`, `ui/shared/live.js`
- Motion agent: `ui/shared/motion.js`, `ui/vendor/*`, `ui/shared/fonts.css`,
  `ui/shared/scripts/check-tokens.mjs` (adapt), `ui/landing/landing.js` motion wiring only
- App agent: `ui/app/*`
- Docs agent: `ui/docs/*`
- Verification agent (last): screenshots, axe, CSP, keyboard, CLS — reads everything, writes only `ui/verification/`

## Checks before reporting done

- `node ui/shared/scripts/check-tokens.mjs` passes.
- Rendered at 1440×900 and 390×844, with and without `?scene=0`;
  axe 0 violations; no CSP violations; keyboard pass; CLS ≤ 0.05.
- No CDN, no inline script, no address outside `config.js`.
