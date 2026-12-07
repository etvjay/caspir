// Shared behaviour for the landing page (and the docs build).
//
// Pure where the docs build needs it: footer() takes every value as
// an option and touches no browser global, so it can run in Node.
// themeButton(), calmToggle() and mountFooter() are browser-only.
// No addresses, hashes or figures live here: the landing passes them
// in from ui/shared/config.js. No colour literals: dots and marks get
// their colour from CSS classes in styles.css.
//
// Node note: this file is an ES module for the browser. The repo's
// package.json has no "type": "module", so a Node docs build that
// imports it must load it as ESM explicitly (for example by copying
// it to a .mjs path or using an import of a file URL with an ESM
// loader); the functions themselves need no browser globals except
// where marked.

export function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// A status pill: a shaped dot plus a word. Status is never colour
// alone. Shapes: ok circle, info diamond, warning triangle,
// critical square, unknown dashed ring. `text` is a constant word
// from the caller, never chain data.
export function statusPill(status, text) {
  const safe = ["ok", "info", "warning", "critical", "unknown", "net"].includes(status)
    ? status
    : "unknown";
  return (
    '<span class="pill st-' + safe + '">' +
    '<span class="dot" aria-hidden="true"></span>' +
    esc(text) +
    "</span>"
  );
}

// Theme switch. aria-pressed is true in light (the pressed state is
// "light theme on"). Sets <html data-theme> and localStorage
// "wl-theme"; with storage blocked it still switches for the page.
export function themeButton() {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "theme-btn";
  button.setAttribute("aria-label", "Switch theme");
  button.innerHTML =
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
    '<path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5 5l1.7 1.7M17.3 17.3L19 19M19 5l-1.7 1.7M6.7 17.3L5 19" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
    "</svg>";
  const apply = (theme) => {
    document.documentElement.setAttribute("data-theme", theme);
    button.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
    try {
      localStorage.setItem("wl-theme", theme);
    } catch (e) {
      /* storage blocked: the switch still holds for this page */
    }
  };
  button.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    apply(current === "dark" ? "light" : "dark");
  });
  apply(document.documentElement.getAttribute("data-theme") || "light");
  return button;
}

// Calm water toggle: a pill switch fixed bottom-right (styles.css).
// Persists in localStorage "wl-calm"; boot.js applies it before
// first paint. aria-pressed shows the toggle's own state. Fires a
// "wl:calm" CustomEvent so motion can follow it live, both ways.
export function calmToggle() {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "calm";
  button.setAttribute("aria-pressed", "false");
  button.textContent = "Calm water";
  const apply = (calm) => {
    if (calm) document.documentElement.setAttribute("data-calm", "");
    else document.documentElement.removeAttribute("data-calm");
    button.setAttribute("aria-pressed", calm ? "true" : "false");
    try {
      localStorage.setItem("wl-calm", calm ? "1" : "0");
    } catch (e) {
      /* storage blocked: the toggle still holds for this visit */
    }
    document.dispatchEvent(
      new CustomEvent("wl:calm", { detail: { calm } }),
    );
  };
  const stored =
    document.documentElement.hasAttribute("data-calm") ||
    (window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  button.addEventListener("click", () => {
    apply(!document.documentElement.hasAttribute("data-calm"));
  });
  // Do not re-fire the event on boot: boot.js already applied it.
  button.setAttribute("aria-pressed", stored ? "true" : "false");
  return button;
}

// The site footer: one dark panel, the view's one dark card. Pure:
// returns markup as a string; the docs build writes it in, the
// landing mounts it with mountFooter(). Options:
//   base        path from the page to ui/ (landing: "..")
//   productName, tagline   from config.js (PRODUCT_NAME, PRODUCT_TAGLINE)
//   evidence    [{ label, href }] — real Celoscan links, from config.js
//   note        one small line for the base row
//   year        copyright year
export function footer(opts) {
  const o = opts || {};
  const base = o.base || "..";
  const name = esc(o.productName || "");
  const tagline = esc(o.tagline || "");
  const evidence = Array.isArray(o.evidence) ? o.evidence : [];
  const note = esc(
    o.note ||
      "No cookies. The site reads Celo Sepolia directly; nothing here signs or spends.",
  );
  const year = o.year || 2026;
  const evidenceLinks = evidence
    .map(
      (item) =>
        '<li><a href="' +
        esc(item.href) +
        '">' +
        esc(item.label) +
        '<span class="ft-ext" aria-hidden="true">↗</span></a></li>',
    )
    .join("");
  return (
    '<footer class="ft" id="site-foot"><div class="ft-panel">' +
    '<div class="ft-brand">' +
    '<p class="ft-name">' +
    '<span class="ft-mark" aria-hidden="true">' +
    '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" fill="currentColor"/></svg>' +
    "</span>" +
    name +
    "</p>" +
    '<p class="ft-tag">' +
    tagline +
    "</p>" +
    "</div>" +
    '<div class="ft-grid">' +
    '<nav class="ft-col" aria-label="Product"><h2 class="ft-h">Product</h2><ul>' +
    '<li><a href="#how">How it works</a></li>' +
    '<li><a href="#problem">The problem</a></li>' +
    '<li><a href="#limits">Limits</a></li>' +
    '<li><a href="#faq">FAQ</a></li>' +
    '<li><a href="' +
    esc(base) +
    '/app/">Open the app</a></li>' +
    "</ul></nav>" +
    '<nav class="ft-col" aria-label="Docs"><h2 class="ft-h">Docs</h2><ul>' +
    '<li><a href="' +
    esc(base) +
    '/docs/">Read the docs</a></li>' +
    '<li><a href="#how">How it works</a></li>' +
    '<li><a href="#faq">FAQ</a></li>' +
    "</ul></nav>" +
    '<nav class="ft-col" aria-label="Evidence"><h2 class="ft-h">Evidence</h2><ul>' +
    evidenceLinks +
    "</ul></nav>" +
    "</div>" +
    '<div class="ft-ctas">' +
    '<a class="btn ft-go" href="' +
    esc(base) +
    '/app/">Open the app<span class="ic" aria-hidden="true">→</span></a>' +
    '<a class="btn ft-docs" href="' +
    esc(base) +
    '/docs/">Read the docs<span class="ic" aria-hidden="true">→</span></a>' +
    "</div>" +
    '<div class="ft-base">' +
    '<p class="ft-note">' +
    note +
    "</p>" +
    '<ul class="ft-chips">' +
    "<li>Sepolia testnet</li>" +
    "<li>Fixture-only verifier</li>" +
    "<li>Not independently audited</li>" +
    "<li>© " +
    year +
    "</li>" +
    "</ul>" +
    "</div>" +
    "</div></footer>"
  );
}

// Puts footer(opts) in place of <div id="site-foot">.
export function mountFooter(opts) {
  const slot = document.getElementById("site-foot");
  if (!slot) return;
  const host = document.createElement("div");
  host.innerHTML = footer(opts);
  slot.replaceWith(host.firstElementChild);
}
