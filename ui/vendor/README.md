# Vendor — third-party code, pinned, no CDN

Every page loads third-party code, styles and fonts from here, same
origin. Nothing is fetched from a CDN or a font host at runtime. Each
file below is the upstream npm file, byte for byte; only the GSAP
licence note (`gsap/LICENSE.txt`) is written by us, because the gsap
package ships no LICENSE file — it states its licence in
`package.json` instead.

To update a library: `npm pack <pkg>@<exact version>`, copy the file
and its licence, update the table below, re-render the landing page at
desktop and phone widths. Rename a file when its version changes if the
site serves `vendor/**` with `Cache-Control: immutable` (see
`references/pages.md`, "Security headers and CSP"). Never add a
`<script src="https://…">`: the CSP blocks it.

`check-tokens.mjs` skips `vendor/`.

## Libraries

| Library | Version | Licence | File | sha384 |
| --- | --- | --- | --- | --- |
| GSAP | 3.12.5 | GSAP Standard "no charge" licence ([terms](https://gsap.com/standard-license)) | `gsap/gsap.min.js` | `g4NTh/Iv5PPU4xPyhEWqPcwtNXOvdaDI8LLnyYfyNZOjKJeYQyjzQ9X5275eBjpt` |
| GSAP ScrollTrigger | 3.12.5 | GSAP Standard "no charge" licence | `gsap/ScrollTrigger.min.js` | `Z3REaz79l2IaAZqJsSABtTbhjgOUYyV3p90XNnAPCSHg3EMTz1fouunq9WZRtj3d` |
| Lenis | 1.1.14 | MIT | `lenis/lenis.min.js` | `O55L/6rhHr9CFvrxqv5luxOCcmVaBmETbZbJDP+Do8T0pztTACsFBD/IXCNkj7D` |
| Geist (variable) | 5.3.1 (`@fontsource-variable/geist`) | SIL OFL 1.1 | `fonts/geist-latin-wght-normal.woff2` | `tOfKDG7slrKYWpwldbm4WtA1FznOX7wj5pBF8ay9j7fVmyOqKahOgmnsaPH/35Rh` |
| Geist (variable) | 5.3.1 | SIL OFL 1.1 | `fonts/geist-latin-ext-wght-normal.woff2` | `SbY0HmKyF7Y5RtP5s7Hx15oXLhMwA4T6j2458o3MNGE6PQQJOwUVJps3G7Sd/hs` |
| Geist italic (variable) | 5.3.1 | SIL OFL 1.1 | `fonts/geist-latin-wght-italic.woff2` | `Z3J/9vs+h2tNhNuBU/cQImsbVSzgGGpGW5JheViho8RNn2LuZHIn+cfYSyqr1dYX` |
| Geist italic (variable) | 5.3.1 | SIL OFL 1.1 | `fonts/geist-latin-ext-wght-italic.woff2` | `ofF1yWb4nW/BjngaHFeNXya9lupjHdIrYIWDGPfmo5iQv2KRmj18ij0+EZgk+GsQ` |
| Geist Mono (variable) | 5.3.1 (`@fontsource-variable/geist-mono`) | SIL OFL 1.1 | `fonts/geist-mono-latin-wght-normal.woff2` | `RVJo9B5Jc+P3Ui7wi5DRbBmgJIXrBsLbQY3LzTpIDB4qGB2vU9eFtN0B0zWEu/JL` |
| Geist Mono (variable) | 5.3.1 | SIL OFL 1.1 | `fonts/geist-mono-latin-ext-wght-normal.woff2` | `jD+2tV8PS0ZpEIfiAhBqoCBwVMpmiMHRKP4tlQ4zx8YgACGy5A+J+UQlKh0a+z65` |

Licence texts: `gsap/LICENSE.txt` (licence statement, see above),
`lenis/LICENSE` (MIT), `fonts/OFL.txt` (SIL OFL 1.1, shared by Geist
and Geist Mono — both packages ship the same text).

## How the files are used

- `gsap.min.js` and `ScrollTrigger.min.js` are UMD builds
  (`window.gsap`). `shared/motion.js` lazy-loads them only when motion
  is allowed (never under Calm water / reduced motion) and only on
  pages that call `initMotion()` / `initReveals()` / `initNav()`.
- `lenis.min.js` is a UMD build (`window.Lenis`). `motion.js` loads it
  only for the landing page, never for docs or app pages with forms.
- The fonts are variable, weight axis 100–900, latin and latin-ext
  subsets only (no cyrillic, vietnamese or greek: the site's copy is
  latin). Normal style for both families; italic for Geist only — the
  footer tagline is italic, code is never italic. `@font-face` lives in
  `shared/fonts.css`. Only `geist-latin-wght-normal.woff2` is
  preloaded, from the landing page:

  ```html
  <link rel="preload" href="../vendor/fonts/geist-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  ```

  (Path is relative to `ui/landing/index.html`; adjust `../` per page
  depth. Mono and latin-ext load on demand.)

## Sizes (gzip -9, measured 2026-12-07)

| File | Raw | gzip |
| --- | --- | --- |
| `gsap/gsap.min.js` | 72,214 | 28,012 |
| `gsap/ScrollTrigger.min.js` | 43,380 | 17,663 |
| `lenis/lenis.min.js` | 12,790 | 3,637 |
| `fonts/geist-latin-wght-normal.woff2` | 29,400 | 29,472 (woff2 is already compressed) |
| All six woff2 files | 121,330 | — (served as-is) |

GSAP + ScrollTrigger + Lenis together are 49,312 bytes gzip — inside
the 120 KB "JS before the scene" budget in `../PERF.md`.
