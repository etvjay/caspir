#!/usr/bin/env node
// Design-system checks for the product UI (landing, app, docs). Exits 1 if any fails.
// Adapted from the wrackline-design-system skill's script (which checks
// docs/moodboard); the paths below point at ui/ instead.
//
// 1. Token sync: the three token blocks of shared/styles.css must match shared/tokens.css exactly:
//      :root { … }                                  theme-independent (pops, --white, type, motion)
//      :root, :root[data-theme="dark"] { … }        the dark theme
//      :root[data-theme="light"] { … }              the light theme
//    shared/styles.css is owned by the landing agent and does not exist yet: until it
//    lands, the sync check is skipped with a warning and the other checks still run.
// 2. Themes: the dark and the light block define the same token names, and no name is in both a theme block and the
//    theme-independent one (it would be ambiguous which wins).
// 3. No colour literals outside the token blocks: hex, rgb(), rgba(), hsl() and hsla() are banned in
//    ui/**/*.{css,js,mjs,html}, so every colour comes from a token (or color-mix() of tokens). Every file is scanned, except these, which are drawings or official files, not UI styling:
//      - shared/scene.js (the drawn hero backdrop: canvas/WebGL constants, like art.js in the skill)
//      - vendor/ (third-party code at pinned versions: GSAP, Lenis, fonts; see vendor/README.md)
//      - app/ (the published build of ui/app: minified third-party bundles such as RainbowKit and wallet icons; the
//        app's own styles are checked in ui/app/src)
//      - inline <svg> art in HTML, and GLSL template literals (/* glsl */ `...`) in JS
//      - any line carrying a `tokens-allow: <reason>` comment
//    In HTML only style="" attributes and <style> blocks are scanned, so hex codes printed as text (the swatches) pass.
//
//   node ui/shared/scripts/check-tokens.mjs [path/to/ui]
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const canonical = resolve(here, "../tokens.css");
const site = resolve(process.argv[2] ?? resolve(here, "../.."));
const styles = join(site, "shared/styles.css");
const EXEMPT = [/^vendor\//, /^app\//, /(^|\/)scene\.js$/, /(^|\/)node_modules\//];

// ---------------------------------------------------------------- 1. token sync and 2. themes
const BLOCKS = { base: /^:root$/, dark: /^:root\s*,\s*:root\[data-theme="dark"\]$/, light: /^:root\[data-theme="light"\]$/ };
// The token blocks, by selector. Used again below to blank them before the literal scan.
const TOKEN_BLOCK = /(?<=^|\})\s*(:root(?:\s*,\s*:root\[data-theme="dark"\]|\[data-theme="light"\])?)\s*\{([^}]*)\}/g;
function tokens(file) {
  const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const out = { base: new Map(), dark: new Map(), light: new Map() };
  const seen = new Set();
  for (const m of css.matchAll(TOKEN_BLOCK)) {
    const kind = Object.keys(BLOCKS).find((k) => BLOCKS[k].test(m[1].trim()));
    if (!kind) continue;
    if (seen.has(kind)) throw new Error(`${file}: two ${kind} token blocks; keep one of each`);
    seen.add(kind);
    for (const t of m[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[kind].set(t[1], t[2].trim().replace(/\s+/g, " "));
  }
  for (const k of Object.keys(BLOCKS)) if (!seen.has(k)) throw new Error(`${file}: no ${k} token block (${BLOCKS[k].source})`);
  return out;
}
const a = tokens(canonical);
const drift = [], themes = [];
// shared/styles.css is the landing agent's file and does not exist yet.
// Until it lands, skip the sync comparison (warn, do not fail); the
// theme-block checks below still run against tokens.css itself.
let b = null;
if (existsSync(styles)) {
  b = tokens(styles);
  for (const kind of Object.keys(BLOCKS)) {
    const x = a[kind], y = b[kind];
    for (const [k, v] of x) {
      if (!y.has(k)) drift.push(`${kind}: missing in styles.css: ${k}`);
      else if (y.get(k) !== v) drift.push(`${kind}: differs: ${k}  tokens.css=${v}  styles.css=${y.get(k)}`);
    }
    for (const k of y.keys()) if (!x.has(k)) drift.push(`${kind}: not in tokens.css: ${k} (add it there, or remove it)`);
  }
} else {
  console.log(`Note: shared/styles.css does not exist yet (landing agent) — token sync check skipped.`);
}
for (const [one, other] of [["dark", "light"], ["light", "dark"]])
  for (const k of a[one].keys()) if (!a[other].has(k)) themes.push(`${k} is in the ${one} block but not the ${other} block`);
for (const k of a.base.keys()) if (a.dark.has(k) || a.light.has(k)) themes.push(`${k} is both theme-independent and in a theme block`);

// ---------------------------------------------------------------- 2. colour literals
// Stripped regions are blanked to spaces (newlines kept), so match offsets still map to the right line.
const blank = (s) => s.replace(/[^\n]/g, " ");
const strip = (text, re) => text.replace(re, blank);
const HEX = /(?<![\w&#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const FN = /\b(?:rgba?|hsla?)\(/g;

function scan(text, from = 0, to = text.length) {
  const part = text.slice(from, to), hits = [];
  for (const re of [HEX, FN]) for (const m of part.matchAll(re)) hits.push({ at: from + m.index, what: m[0] });
  return hits;
}
function literals(file, raw) {
  let text = raw, hits = [];
  if (file.endsWith(".css")) {
    text = strip(text, /\/\*[\s\S]*?\*\//g);
    text = strip(text, TOKEN_BLOCK);
    hits = scan(text);
  } else if (file.endsWith(".js") || file.endsWith(".mjs")) {
    text = strip(text, /\/\*\s*glsl\s*\*\/\s*`[\s\S]*?`/g);
    text = strip(text, /\/\*[\s\S]*?\*\//g);
    text = strip(text, /(^|[^:\\])\/\/[^\n]*/g);
    hits = scan(text);
  } else if (file.endsWith(".html")) {
    text = strip(text, /<!--[\s\S]*?-->/g);
    text = strip(text, /<svg\b[\s\S]*?<\/svg>/g);
    for (const m of text.matchAll(/\bstyle="([^"]*)"/g)) hits.push(...scan(text, m.index, m.index + m[0].length));
    for (const m of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)) hits.push(...scan(text, m.index, m.index + m[0].length));
  }
  const lines = raw.split("\n");
  return hits
    .map((h) => ({ ...h, line: raw.slice(0, h.at).split("\n").length }))
    .filter((h) => !/tokens-allow:/.test(lines[h.line - 1]))
    .sort((x, y) => x.at - y.at);
}
function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n), rel = relative(site, p).split("\\").join("/");
    if (EXEMPT.some((re) => re.test(rel) || re.test(rel + "/"))) return [];
    return statSync(p).isDirectory() ? walk(p) : /\.(css|m?js|html)$/.test(n) ? [p] : [];
  });
}
const files = walk(site), found = [];
for (const f of files) for (const h of literals(f, readFileSync(f, "utf8"))) found.push(`${relative(site, f)}:${h.line}  ${h.what}`);

// ---------------------------------------------------------------- report
if (drift.length) console.error(`Token drift between tokens.css and styles.css (${drift.length}):\n  ${drift.join("\n  ")}`);
if (themes.length) console.error(`Theme blocks out of step (${themes.length}). Dark and light must define the same names:\n  ${themes.join("\n  ")}`);
if (found.length) console.error(`Colour literals outside the token blocks (${found.length}). Use a token or color-mix() of tokens:\n  ${found.join("\n  ")}`);
if (drift.length || themes.length || found.length) process.exit(1);
const n = a.base.size + a.dark.size;
console.log(`${b ? `Tokens in sync with shared/styles.css: ` : `Token blocks in shared/tokens.css: `}${n} tokens (${a.base.size} theme-independent, ${a.dark.size} in each of dark and light). No colour literals outside the token blocks in ${files.length} files under ${site}.`);
