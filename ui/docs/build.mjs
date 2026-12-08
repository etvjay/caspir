// Docs build for Caspir.
//
//   node ui/docs/build.mjs          (run from the repo root)
//
// Reads Markdown in ui/docs/content/ and writes, next to each source
// file, the HTML page (content/<slug>.html). The source .md file IS the
// Markdown twin (linked from each page as "View as Markdown"). Also
// writes ui/docs/search-index.json and ui/docs/llms.txt.
//
// Deterministic: no clock, no network, sorted output. Run it twice and
// the tree does not change. Generated HTML carries a marker comment;
// the build deletes only stale .html files in content/ that carry it.
//
// Markdown extensions (minimal):
//   page:<slug>[#anchor]   internal link; the build FAILS on a missing
//                          page or anchor. Also works as a link target:
//                          [text](page:guide/the-loop#checks)
//   app: / landing:        link targets for the app and the landing page,
//                          resolved relative to the current page.
//   tx:<64-hex>            Celoscan transaction link. Mainnet hashes link
//                          to celoscan.io, Sepolia hashes to
//                          sepolia.celoscan.io, Anvil-fork hashes get no
//                          link. The build FAILS on a hash that is not in
//                          the evidence records (KNOWN_TXS below, built
//                          from config.js plus the verification records).
//   addr:<0x...>           Celoscan address link (mainnet addresses to
//                          celoscan.io, the rest to Sepolia). The build
//                          FAILS on an address that is not in config.js
//                          or in MAINNET_ADDRS below.
//   :::note | :::warning | :::critical ... :::   callout block.
//   :::steps ... :::       numbered steps (an ordered list inside).
//   {{productName}} {{productTagline}} {{limits}}   values from config.js.
//   {{zkHeadline}} {{zkProofLine}} {{zkDocumentLine}}   the zk framing
//                          lines from ZK_FRAMING in config.js — never retyped.
// Raw HTML in Markdown is escaped. Fenced code blocks get a Copy button.
//
// TECH DEBT: the footer markup below (FOOTER_HTML) is a one-off
// duplication of the shared footer, because ui/shared/shared.js
// (footer(), owned by the landing agent) does not exist yet. When it
// lands, build.mjs should import footer() from it in Node and delete
// FOOTER_HTML. Same for the top nav: it mirrors the landing nav's links
// and CTA; align the two when the landing ships.

import { readFileSync, writeFileSync, readdirSync, rmSync, existsSync } from "node:fs";
import { dirname, join, resolve, relative, posix } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PRODUCT_NAME,
  PRODUCT_TAGLINE,
  ZK_FRAMING,
  CHAINS,
  CONTRACTS,
  WALLETS,
  EVIDENCE,
  LIMITS,
} from "../shared/config.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DOCS = join(ROOT, "ui", "docs");
const CONTENT = join(DOCS, "content");
const EXPLORER = CHAINS.sepolia.explorer; // https://sepolia.celoscan.io
const MAINNET_EXPLORER = CHAINS.mainnet.explorer; // https://celoscan.io
const APP_HASH = "index.html#/home"; // the app is hash-routed

// Every page, in sidebar order = prev/next order. slug is the path of
// the source file under content/ without the .md extension.
const NAV = [
  {
    section: "Start here",
    pages: [{ slug: "index" }, { slug: "get-started/quickstart" }],
  },
  {
    section: "Guide",
    pages: [
      { slug: "guide/the-loop" },
      { slug: "guide/proofs-and-quotes" },
      { slug: "guide/verify-a-run" },
    ],
  },
  {
    section: "Reference",
    pages: [
      { slug: "reference/evidence" },
      { slug: "reference/faq" },
    ],
  },
];
const FLAT = NAV.flatMap((g) => g.pages.map((p) => ({ ...p, section: g.section })));

// Extra full tx hashes cited in the docs that live in the verification
// records, not in config.js. Each is copied from the file named.
const EXTRA_TXS = [
  // verification/sepolia-run.md §1 (deployments)
  "0x63cff26fa7e9ca92030db04ed679474bcd8a66ce5353c3cf961ac94d02e8e063", // verifier create
  "0x61fb8b68d0a0e0ca7fecb84cec994049aca9745d8fd93e49123cd97b285f60db", // TNGN create
  "0xa12ea7cac15142e51c9fafb5039410f45a4e8b2cd8c607d84ee7bdb5ce78314c", // TNGN mint
  "0xe6dc69217ec0b465dc76131f150ed9e69773ae4364749718eae9f53caa9498af", // settlement create
  "0xc5b13fe5fe9c6db3462ad79df66897eb20094682daeaf52229a104d1cee7090e", // setDelegateSource
  // verification/sepolia-run.md §3 (sabotage close, status 0)
  "0x0cc65729ef438ef5c955fd1d8bf629e2fc535fe5360c9a546497f8b5620908ec",
  // verification/job2-fork-only-sepolia.md (Job 2)
  "0x272959d6f3aafff02fb1d25649e18dbdcf4c8eeed0cbf959003bae3eb8eee206", // Job 2 funding
  "0x25e49394b8b767531593dd3a17b031b292250ad9e17a3a68f8fd3d2fab1b144f", // expired-quote denial
  "0x8f473c597b50514330d378607c5c20ff5f53b6844b44805ba8d06224f9ff2d0f", // governed-caller denial
  "0x68ccbe7a15bd5ee907e7dabbe42c3b3917cb933a7995417a42e6292e565d59b7", // tag-decode probe
  // verification/testnet-coverage.md §2a (sabotage re-run, hash now recorded)
  "0x0900864bbaef0490d83f0d5f16acb6ee857796b2e7089530c64aca41fb6d71e9",
  // verification/sepolia-funding.md (owner -> agent transfer)
  "0x503c36cb5b09e69f2e52372e65824f22131d648f731b0d1ae772e5f6d9902268",
  // README.md (fork replacement close + tag probe; Anvil-fork txs, NOT Sepolia)
  "0x54c617ebc6c21fcc7a54f09f7d583270d3d94ae2590a944528f8647f9cb197dc",
  "0x0f19c49c015d17add223eea9395f96373a832d18d3261deaf07c86f19d33fc1c",
];
// Mainnet transactions from the 2026-12-07 flip, each copied from the
// verification record named. These link to celoscan.io, not Sepolia.
const MAINNET_TXS = [
  // src/identity/.registration-mainnet.json (agentId 10324)
  "0xa68241c48055772669d8b0b5a3e56ea5301f8d9b114bb66c4f825c44412ad96d", // funding (0.25 CELO to agent)
  "0xebb98ecc2510820c5e34b6e5799e9ace616dc535afccbe22722330a121d12cda", // register
  "0xa3a7cf73039adca0a833c4e7e4ec8ddb87b673c3a932febd47343be3052eda5e", // setAgentURI
  // verification/mainnet-verifier.json
  "0x2461a6c759d92d64bbae6b6c3cc7f65abcc0139d4cf8c2765ebff5a74c73b5bd", // verifier deploy
  // verification/mainnet-settlement.json
  "0xa7ba34da4fb407046d508637aa58e43eae241e95a1b7018a74647f0d694d8da9", // settlement deploy
  "0x7059ae593d36ada64b4ebcc4a757154260d7a90c82a6e0e636815c2c41f8d1d5", // setDelegateSource
  // verification/mainnet-swap.json
  "0x60d1d6cf13c30b51f680ce1768bb133bd85500ece99340c74e5dd54f341d518f", // Textile swap (filled)
  // verification/mainnet-close.json
  "0x143b901ceb877fcd0cb7345f65317b90ed77c8b1f02bda04780ca28fc93693d9", // fund
  "0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855", // close (settled)
];
const KNOWN_TXS = new Set([
  ...EXTRA_TXS,
  ...MAINNET_TXS,
  EVIDENCE.recordedRun.closeTx,
  EVIDENCE.recordedRun.fundingTx,
  EVIDENCE.replacementClose.closeTx,
  EVIDENCE.replacementClose.rotationTx,
  EVIDENCE.replacementClose.rotateBackTx,
  EVIDENCE.replacementClose.oldAgentDenialTx,
  EVIDENCE.registration.registerTx,
  EVIDENCE.registration.setAgentUriTx,
  EVIDENCE.tag.forkProbeTx,
]);
// Mainnet-only addresses cited in the docs that are not in config.js
// (the mainnet verifier + settlement live in the verification records,
// not in config.js yet) or that must resolve to celoscan.io rather than
// the Sepolia explorer. Case variants included where the records differ.
const MAINNET_ADDRS = new Set([
  "0x6de72d84A3b6F8E9E053D4B97790613aa0FD4a01", // mainnet Groth16Verifier
  "0x6de72d84a3b6f8e9e053d4b97790613aa0fd4a01", // same, file case
  "0x8a7255018e7b707a7d49ce052bbc9a5b884f2930", // mainnet settlement
  "0x60fca230712c9b6aeedb96245d192198fc41ca9e", // Simeon Jude, mainnet payout
  "0x60fCa230712C9b6aEeDB96245d192198Fc41ca9e", // same, checksummed
  ...Object.values(CONTRACTS.mainnet), // USDT, cNGN, registry, reactor
]);
const KNOWN_ADDRS = new Set([
  ...Object.values(CONTRACTS.sepolia),
  ...Object.values(CONTRACTS.mainnet),
  ...Object.values(WALLETS),
  ...MAINNET_ADDRS,
]);
const FORK_TXS = new Set([
  "0x54c617ebc6c21fcc7a54f09f7d583270d3d94ae2590a944528f8647f9cb197dc",
  "0x0f19c49c015d17add223eea9395f96373a832d18d3261deaf07c86f19d33fc1c",
]);

const GEN_MARKER = "<!-- generated by ui/docs/build.mjs — do not edit -->";
const failures = [];
function fail(msg) {
  failures.push(msg);
}

// ------------------------------------------------------------------ utils
function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function slugify(text) {
  return text
    .toLowerCase()
    .replace(/`[^`]*`/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}
// Relative URL from the directory of page `fromSlug` to `target`
// (a path relative to the content root, e.g. "guide/the-loop.html").
function relTo(fromSlug, target) {
  const fromDir = posix.dirname(fromSlug === "index" ? "index.html" : `${fromSlug}.html`);
  const rel = posix.relative(fromDir === "." ? "" : fromDir, target);
  return rel.startsWith(".") ? rel : `./${rel}`;
}
// Relative URL from the directory of page `fromSlug` to a path relative
// to the repo root, e.g. "ui/docs/docs.css". The page sits
// (dirDepth + 3) levels below the root: content/ is ui/docs/content/.
function relToRoot(fromSlug, target) {
  const fromDir = posix.dirname(`${fromSlug}.html`);
  const depth = fromDir === "." ? 0 : fromDir.split("/").length;
  return `${"../".repeat(depth + 3)}${target}`;
}

// ------------------------------------------------------------------ front matter
function parseFrontMatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) fail("missing front matter");
  const fm = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) fm[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"(.*)"$/, "$1");
  }
  return { fm, body: m[2] };
}

// ------------------------------------------------------------------ inline markdown
// ctx: { slug, anchors:Set, pageTitles:Map }
function parseInline(text, ctx) {
  let out = esc(text);
  // Code spans first, so nothing inside them is parsed.
  const codes = [];
  out = out.replace(/`([^`]+)`/g, (_, c) => {
    codes.push(c);
    return `\u0000${codes.length - 1}\u0000`;
  });
  // Markdown links [text](target)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, target) => {
    return linkHtml(label, target, ctx);
  });
  // Bare extension references: page: / tx: / addr: / app: / landing:
  out = out.replace(/\b(page|tx|addr|app|landing):([^\s)\]]+)/g, (_, kind, rest) => {
    return linkHtml(null, `${kind}:${rest}`, ctx);
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  out = out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`);
  return out;
}

function linkHtml(label, target, ctx) {
  if (target.startsWith("page:")) {
    const rest = target.slice(5);
    const [slug, anchor] = rest.split("#");
    const page = ctx.pageTitles.get(slug);
    if (!page) {
      fail(`${ctx.slug}: page: link to missing page "${slug}"`);
      return esc(label ?? rest);
    }
    if (anchor && !ctx.anchors.get(slug)?.has(anchor)) {
      fail(`${ctx.slug}: page: link to missing anchor "${slug}#${anchor}"`);
      return esc(label ?? rest);
    }
    const href = relTo(ctx.slug, `${slug}.html`) + (anchor ? `#${anchor}` : "");
    return `<a href="${href}">${esc(label ?? page)}</a>`;
  }
  if (target.startsWith("tx:")) {
    const hash = target.slice(3).replace(/[.,;:]$/, "");
    if (!/^0x[0-9a-f]{64}$/.test(hash)) {
      fail(`${ctx.slug}: tx: hash is not a full 64-hex hash: "${hash}"`);
      return `<code>${esc(hash)}</code>`;
    }
    if (!KNOWN_TXS.has(hash)) {
      fail(`${ctx.slug}: tx: hash is not in the evidence records: ${hash}`);
      return `<code>${esc(hash)}</code>`;
    }
    const fork = FORK_TXS.has(hash);
    const mainnet = MAINNET_TXS.includes(hash);
    const url = fork ? null : `${mainnet ? MAINNET_EXPLORER : EXPLORER}/tx/${hash}`;
    const short = `${hash.slice(0, 10)}…${hash.slice(-8)}`;
    return url
      ? `<a class="hash" href="${url}">${short}</a>`
      : `<code class="hash" title="Anvil-fork transaction — no explorer link">${short}</code>`;
  }
  if (target.startsWith("addr:")) {
    const addr = target.slice(5).replace(/[.,;:]$/, "");
    if (!KNOWN_ADDRS.has(addr)) {
      fail(`${ctx.slug}: addr: address is not in config.js: ${addr}`);
      return `<code>${esc(addr)}</code>`;
    }
    const short = `${addr.slice(0, 6)}…${addr.slice(-4)}`;
    const base = MAINNET_ADDRS.has(addr) ? MAINNET_EXPLORER : EXPLORER;
    return `<a class="hash" href="${base}/address/${addr}">${short}</a>`;
  }
  if (target.startsWith("app:")) {
    const rest = target.slice(4);
    const href = relToRoot(ctx.slug, `ui/app/${APP_HASH}`) + rest;
    return `<a href="${href}">${esc(label ?? "Open the app")}</a>`;
  }
  if (target.startsWith("landing:")) {
    const href = relToRoot(ctx.slug, "ui/landing/index.html");
    return `<a href="${href}">${esc(label ?? "the landing page")}</a>`;
  }
  if (/^(https?:|mailto:)/.test(target)) {
    return `<a href="${esc(target)}">${esc(label ?? target)}</a>`;
  }
  // Plain relative link; resolve it against the page so it stays relative.
  return `<a href="${esc(target)}">${esc(label ?? target)}</a>`;
}

// ------------------------------------------------------------------ block markdown
function parseBlocks(body, ctx) {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const html = [];
  const headings = []; // { level, id, text }
  let i = 0;

  function parseList(start, ordered) {
    const items = [];
    const marker = ordered ? /^\d+\.\s+/ : /^[-*]\s+/;
    let j = start;
    while (j < lines.length) {
      const line = lines[j];
      const m = line.match(marker);
      if (!m) break;
      let item = line.slice(m[0].length);
      j++;
      // Continuation lines (indented, or non-blank non-marker lines).
      while (j < lines.length && lines[j].trim() !== "" && !lines[j].match(marker) && !lines[j].match(/^#{1,3}\s/) && !lines[j].startsWith("```") && !lines[j].startsWith(":::") && !lines[j].startsWith("|")) {
        item += ` ${lines[j].trim()}`;
        j++;
      }
      items.push(item);
      while (j < lines.length && lines[j].trim() === "") j++;
    }
    return { items, next: j };
  }

  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") { i++; continue; }

    // Fenced code block
    const fence = line.match(/^```(\S*)\s*$/);
    if (fence) {
      const lang = fence[1] || "text";
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) { buf.push(lines[i]); i++; }
      i++; // closing fence
      html.push(
        `<div class="code"><div class="code-bar"><span>${esc(lang)}</span>` +
        `<button class="copy-btn" type="button">Copy</button></div>` +
        `<pre tabindex="0" role="region" aria-label="Code: ${esc(lang)}"><code class="language-${esc(lang)}">${esc(buf.join("\n"))}</code></pre></div>`,
      );
      continue;
    }

    // ::: extension blocks
    const ext = line.match(/^:::(note|warning|critical|steps)\s*$/);
    if (ext) {
      const kind = ext[1];
      const buf = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") { buf.push(lines[i]); i++; }
      i++; // closing :::
      if (kind === "steps") {
        // Parse the buffered lines as an ordered list.
        const inner = [];
        let k = 0;
        while (k < buf.length) {
          const m = buf[k].match(/^\d+\.\s+(.*)$/);
          if (!m) { k++; continue; }
          let item = m[1];
          k++;
          while (k < buf.length && buf[k].trim() !== "" && !buf[k].match(/^\d+\.\s+/)) {
            item += ` ${buf[k].trim()}`;
            k++;
          }
          inner.push(item);
        }
        html.push(
          `<ol class="steps">${inner.map((it) => `<li>${parseInline(it, ctx)}</li>`).join("")}</ol>`,
        );
      } else {
        const label = { note: "Note", warning: "Warning", critical: "Critical" }[kind];
        const inner = parseBlocks(buf.join("\n"), ctx).html;
        html.push(`<aside class="callout ${kind}"><p class="callout-label">${label}</p>${inner}</aside>`);
      }
      continue;
    }

    // Headings
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      const text = h[2].replace(/`([^`]+)`/g, "$1");
      const id = slugify(text);
      headings.push({ level, id, text });
      html.push(`<h${level} id="${id}">${parseInline(h[2], ctx)}</h${level}>`);
      i++;
      continue;
    }

    // GFM table
    if (line.startsWith("|") && lines[i + 1]?.match(/^\|[\s:|-]+\|$/)) {
      const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        rows.push(cells(lines[i]));
        i++;
      }
      html.push(
        `<div class="table-wrap" tabindex="0" role="region" aria-label="Table"><table><thead><tr>${head.map((c) => `<th>${parseInline(c, ctx)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${parseInline(c, ctx)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`,
      );
      continue;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith("> ")) { buf.push(lines[i].slice(2)); i++; }
      html.push(`<blockquote>${parseBlocks(buf.join("\n"), ctx).html}</blockquote>`);
      continue;
    }

    // Horizontal rule
    if (/^---\s*$/.test(line)) { html.push("<hr>"); i++; continue; }

    // Lists
    if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const ordered = /^\d+\.\s+/.test(line);
      const { items, next } = parseList(i, ordered);
      i = next;
      html.push(
        ordered
          ? `<ol>${items.map((it) => `<li>${parseInline(it, ctx)}</li>`).join("")}</ol>`
          : `<ul>${items.map((it) => `<li>${parseInline(it, ctx)}</li>`).join("")}</ul>`,
      );
      continue;
    }

    // Paragraph: gather until a blank line or a block starter.
    const buf = [line];
    i++;
    while (
      i < lines.length && lines[i].trim() !== "" && !lines[i].match(/^#{1,3}\s/) &&
      !lines[i].startsWith("```") && !lines[i].startsWith(":::") &&
      !lines[i].startsWith("|") && !lines[i].startsWith("> ") &&
      !/^[-*]\s+/.test(lines[i]) && !/^\d+\.\s+/.test(lines[i]) && !/^---\s*$/.test(lines[i])
    ) {
      buf.push(lines[i]);
      i++;
    }
    html.push(`<p>${parseInline(buf.join(" "), ctx)}</p>`);
  }
  return { html: html.join("\n"), headings };
}

// {{key}} values from config.js. {{limits}} renders the LIMITS.
// The zk framing lines come from ZK_FRAMING — never retyped.
function expandTokens(body) {
  return body
    .replace(/\{\{productName\}\}/g, PRODUCT_NAME)
    .replace(/\{\{productTagline\}\}/g, PRODUCT_TAGLINE)
    .replace(/\{\{zkHeadline\}\}/g, ZK_FRAMING.headline)
    .replace(/\{\{zkProofLine\}\}/g, ZK_FRAMING.proofLine)
    .replace(/\{\{zkDocumentLine\}\}/g, ZK_FRAMING.documentLine)
    .replace(/\{\{limits\}\}/g, () =>
      LIMITS.map((l) => `- **${l.title}.** ${l.body}`).join("\n"),
    );
}

// ------------------------------------------------------------------ chrome
// TECH DEBT (see header): duplicated footer. Replace with footer() from
// ui/shared/shared.js when the landing agent ships it.
function footerHtml(page) {
  const r = (t) => relTo(page.slug, t);
  const up = "../".repeat(page.slug === "index" ? 0 : page.slug.split("/").length - 1);
  const app = relToRoot(page.slug, `ui/app/${APP_HASH}`);
  const landing = relToRoot(page.slug, "ui/landing/index.html");
  return `<footer class="ft" id="site-foot"><div class="ft-panel">
<div class="ft-brand"><p class="ft-name"><img class="ft-mark-img" src="${up}../../shared/brand/caspir-mark-light-64.png" alt="" width="28" height="28"><span class="ft-name-grey">${esc(PRODUCT_NAME)}</span> docs</p>
<p class="ft-tag">${esc(PRODUCT_TAGLINE)}</p></div>
<div class="ft-grid">
<div class="ft-side"><h2 class="ft-h">Docs</h2>
<a href="${r("index.html")}">What ${esc(PRODUCT_NAME)} is</a>
<a href="${r("get-started/quickstart.html")}">Quickstart</a>
<a href="${r("guide/the-loop.html")}">The loop</a>
<a href="${r("guide/verify-a-run.html")}">Verify a run</a>
<a href="${r("reference/evidence.html")}">Evidence</a></div>
<div class="ft-side"><h2 class="ft-h">Product</h2>
<a href="${app}">Open the app</a>
<a href="${landing}">Landing page</a>
<a href="${r("reference/faq.html")}">Questions</a></div>
</div>
<div class="ft-base"><p class="ft-note">Recorded figures are Celo mainnet (chain 42220) and Celo Sepolia, linked to Celoscan. The mainnet run settled 1 USDT to Simeon Jude; the Sepolia run is the rehearsal in a stand-in token. No cookies. Calm water is remembered in this browser.</p>
<p class="ft-chips"><span class="chip">Celo mainnet live</span><span class="chip">Sepolia rehearsal</span><span class="chip">© 2026</span></p></div>
</div></footer>`;
}

function navHtml(page) {
  const r = (t) => relTo(page.slug, t);
  const up = "../".repeat(page.slug === "index" ? 0 : page.slug.split("/").length - 1);
  const app = relToRoot(page.slug, `ui/app/${APP_HASH}`);
  return `<header class="nav-wrap"><nav class="nav" aria-label="Main">
<a class="logo" href="${r("index.html")}" aria-label="${esc(PRODUCT_NAME)} docs home"><span class="logo-disc" aria-hidden="true"><img src="${up}../../shared/brand/favicon-180.png" alt="" width="28" height="28"></span><span class="logo-name">${esc(PRODUCT_NAME)}</span><span class="logo-sub">Docs</span></a>
<div class="nav-links">
<a href="${r("get-started/quickstart.html")}">Quickstart</a>
<a href="${r("guide/the-loop.html")}">The loop</a>
<a href="${r("reference/evidence.html")}">Evidence</a>
<a href="${r("reference/faq.html")}">FAQ</a>
</div>
<button class="nav-search" type="button" data-search-open aria-label="Search the docs"><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>Search</span><kbd>/</kbd></button>
<button class="theme-btn" type="button" data-theme-toggle aria-pressed="false" aria-label="Switch theme"><svg class="ic-moon" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/></svg><svg class="ic-sun" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>
<a class="btn cta" href="${app}">Open the app</a>
</nav></header>`;
}

function sidebarHtml(page) {
  const groups = NAV.map((g) => {
    const items = g.pages.map((p) => {
      const title = pageTitles.get(p.slug);
      const current = p.slug === page.slug ? ` aria-current="page"` : "";
      return `<li><a href="${relTo(page.slug, `${p.slug}.html`)}"${current}>${esc(title)}</a></li>`;
    }).join("");
    // Section labels are <p>, not headings: the sidebar sits before the
    // page h1 in the DOM, so h2s here would precede the page title in the
    // heading order. Styling is class-based, so the look does not change.
    return `<p class="side-h">${esc(g.section)}</p><ul>${items}</ul>`;
  }).join("");
  return `<button class="side-toggle" type="button" aria-expanded="false" aria-controls="side-nav">Docs menu</button>
<nav class="side" id="side-nav" aria-label="Docs"><div class="side-nav">${groups}</div></nav>`;
}

function tocHtml(headings) {
  const items = headings
    .filter((h) => h.level >= 2)
    .map((h) => `<li class="toc-${h.level}"><a href="#${h.id}" data-toc="${h.id}">${esc(h.text)}</a></li>`)
    .join("");
  if (!items) return "";
  return `<aside class="toc" aria-label="On this page"><h2>On this page</h2><ul>${items}</ul></aside>
<details class="toc-inline"><summary>On this page</summary><ul>${items}</ul></details>`;
}

function renderPage(page, ctx) {
  const idx = FLAT.findIndex((p) => p.slug === page.slug);
  const prev = FLAT[idx - 1];
  const next = FLAT[idx + 1];
  const pn = `<nav class="pn" aria-label="Previous and next pages">` +
    (prev
      ? `<a class="card lift pn-prev" href="${relTo(page.slug, `${prev.slug}.html`)}"><span class="micro">Previous</span><span class="pn-t">${esc(pageTitles.get(prev.slug))}</span></a>`
      : `<span></span>`) +
    (next
      ? `<a class="card lift pn-next" href="${relTo(page.slug, `${next.slug}.html`)}"><span class="micro">Next</span><span class="pn-t">${esc(pageTitles.get(next.slug))}</span></a>`
      : `<span></span>`) +
    `</nav>`;
  const depth = page.slug === "index" ? 0 : page.slug.split("/").length - 1;
  const up = "../".repeat(depth);
  const searchIndex = `${up}../search-index.json`;
  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.fm.title)} — ${esc(PRODUCT_NAME)} docs</title>
<meta name="description" content="${esc(page.fm.description ?? "")}">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'">
<link rel="icon" type="image/png" sizes="32x32" href="${up}../../shared/brand/favicon-32.png">
<link rel="icon" type="image/x-icon" href="${up}../../shared/brand/favicon.ico">
<link rel="apple-touch-icon" sizes="180x180" href="${up}../../shared/brand/favicon-180.png">
<link rel="stylesheet" href="${up}../../shared/tokens.css">
<link rel="stylesheet" href="${up}../../shared/fonts.css">
<link rel="stylesheet" href="${up}../docs.css">
<script src="${up}../../shared/boot.js"></script>
</head>
<body>
<a class="skip" href="#doc">Skip to content</a>
${navHtml(page)}
<div class="shell">
${sidebarHtml(page)}
<main class="doc" id="doc"><article>
<header class="doc-head">
<nav class="crumbs" aria-label="Breadcrumb"><a href="${relTo(page.slug, "index.html")}">Docs</a><span aria-hidden="true"> / </span><span>${esc(page.section)}</span></nav>
<h1>${page.slug === "index" ? "" : `<span class="g">${esc(page.fm.kicker ?? page.section)}</span>`}${esc(page.fm.title)}</h1>
${page.fm.description ? `<p class="lead">${esc(page.fm.description)}</p>` : ""}
</header>
${page.html}
<footer class="doc-foot"><a href="${page.slug.split("/").pop()}.md">View as Markdown</a></footer>
${pn}
</article></main>
${tocHtml(page.headings)}
</div>
${footerHtml(page)}
<button class="calm" type="button" data-calm-toggle aria-pressed="false">Calm water</button>
<dialog class="search" id="search-dialog" aria-label="Search the docs">
<div class="search-box">
<label for="search-input">Search the docs</label>
<input id="search-input" type="search" role="combobox" aria-expanded="false" aria-controls="search-list" aria-activedescendant="" autocomplete="off" placeholder="Search the docs">
<ul id="search-list" role="listbox" aria-label="Results"></ul>
<p class="search-status" id="search-status" role="status"></p>
<p class="search-hint"><kbd>↑</kbd><kbd>↓</kbd> to move · <kbd>Enter</kbd> to open · <kbd>Esc</kbd> to close</p>
</div>
</dialog>
<p class="sr-only" id="docs-live" role="status"></p>
<script src="${up}../docs.js" data-root="${up}" data-search-index="${searchIndex}"></script>
</body>
</html>
`;
}

// ------------------------------------------------------------------ build
const pageTitles = new Map();
const anchorsByPage = new Map();
const pages = [];

// First pass: read front matter + headings (anchors) for validation.
for (const p of FLAT) {
  const src = join(CONTENT, `${p.slug}.md`);
  if (!existsSync(src)) fail(`missing source file: ${src}`);
  const { fm, body } = parseFrontMatter(readFileSync(src, "utf8"));
  if (!fm.title) fail(`${p.slug}: front matter needs a title`);
  if (!fm.kicker) fail(`${p.slug}: front matter needs a kicker`);
  pageTitles.set(p.slug, fm.title);
  // Anchors: collect heading ids without full parsing.
  const anchors = new Set();
  for (const m of expandTokens(body).matchAll(/^#{1,3}\s+(.*)$/gm)) {
    anchors.add(slugify(m[1].replace(/`([^`]+)`/g, "$1")));
  }
  anchorsByPage.set(p.slug, anchors);
  pages.push({ ...p, fm, body: expandTokens(body), src });
}

// Second pass: parse + render.
const ctx = { pageTitles, anchors: anchorsByPage, slug: "" };
const indexEntries = [];
for (const page of pages) {
  ctx.slug = page.slug;
  const { html, headings } = parseBlocks(page.body, ctx);
  page.html = html;
  page.headings = headings;
  const out = join(CONTENT, `${page.slug}.html`);
  writeFileSync(out, `${GEN_MARKER}\n${renderPage(page, ctx)}`);
  // Search index entry: plain text of headings + body.
  const text = `${page.fm.title} ${page.fm.description ?? ""} ${headings.map((h) => h.text).join(" ")} ` +
    page.body.replace(/[#>*`|\[\]()]/g, " ").replace(/\s+/g, " ").trim();
  indexEntries.push({
    slug: page.slug,
    title: page.fm.title,
    section: page.section,
    url: `${page.slug}.html`,
    headings: headings.filter((h) => h.level >= 2).map((h) => ({ id: h.id, text: h.text })),
    text,
  });
}

// Remove stale generated .html files in content/ (marker-carrying only).
function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (e.name.endsWith(".html")) {
      const rel = relative(CONTENT, full).replace(/\\/g, "/");
      const keep = FLAT.some((p) => `${p.slug}.html` === rel);
      if (!keep && readFileSync(full, "utf8").includes("generated by ui/docs/build.mjs")) {
        rmSync(full);
      }
    }
  }
}
walk(CONTENT);

// search-index.json (NAV order, stable).
writeFileSync(join(DOCS, "search-index.json"), `${JSON.stringify(indexEntries, null, 2)}\n`);

// llms.txt (llmstxt.org format): H1, blockquote, sections of links to the twins.
// Links are publish-relative: the publish tree flattens content/ into
// docs/, so a served llms.txt sits next to <slug>.md, not content/<slug>.md
// (the old content/ prefix 404d all seven links on the live site).
const llms = [
  `# ${PRODUCT_NAME}`,
  `> ${PRODUCT_TAGLINE}`,
  "",
  "These docs describe the product as it runs on Celo mainnet (chain 42220), " +
    "with the Celo Sepolia rehearsal alongside it. The mainnet run settled: " +
    "agentId 10324 registered, the Groth16 verifier and settlement deployed, " +
    "a Textile swap filled (1 USDT → 1,463,719,612 cNGN), and a close settled " +
    "exactly the advance to Simeon Jude. The Altana session key was not " +
    "granted on mainnet; the close ran under the lender-EOA fallback.",
  "",
  ...NAV.map((g) => [
    `## ${g.section}`,
    "",
    ...g.pages.map((p) => {
      const page = pages.find((x) => x.slug === p.slug);
      return `- [${page.fm.title}](${p.slug}.md): ${page.fm.description ?? ""}`;
    }),
    "",
  ]).flat(),
].join("\n");
writeFileSync(join(DOCS, "llms.txt"), llms);

if (failures.length > 0) {
  console.error(`build FAILED (${failures.length}):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`docs built: ${pages.length} pages, search-index.json, llms.txt`);
