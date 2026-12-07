// Landing page behaviour. Values come from ../shared/config.js —
// never typed from memory. Chain data reaches the DOM via
// textContent (or created elements), never innerHTML with data.
// Constant markup (status pills, footer) comes from shared.js.
//
// The backdrop agent owns ../shared/scene.js and ../shared/live.js;
// the motion agent owns ../shared/motion.js. All three are loaded
// here by dynamic import so the page stays complete when any of them
// is missing: the hero falls back to the static receipts row and the
// proof strip keeps its labelled recorded figures.
//
// The real contracts (read from the agents' files, 2026-12-07):
//   scene.js: initScene(el) -> boolean (false = static fallback shown)
//   live.js:  initLive() -> boolean (mounts #live-panel and the strip
//             into #proof-strip itself; true means the live strip is
//             in, so the static fallback is removed, not duplicated)
//   motion.js: initMotion() — it runs initNav() and initReveals()
//             itself, so calling them again here would double-bind;
//             it returns { nav, destroy() }, where nav is the
//             initNav() return: null for this page's plain nav (no
//             .trig / .nav-panels), which the page script owns —
//             see Nav below. The burger is motion-owned only on a
//             drop-down nav; here the fallback owns it.

import {
  PRODUCT_NAME,
  PRODUCT_TAGLINE,
  CHAINS,
  CONTRACTS,
  WALLETS,
  MAINNET_AGENT_ID,
  MAINNET_EVIDENCE,
  SEPOLIA_AGENT_ID,
  EVIDENCE,
  LIMITS,
  ZK_FRAMING,
} from "../shared/config.js";
import {
  statusPill,
  themeButton,
  calmToggle,
  mountFooter,
} from "../shared/shared.js";

const explorer = CHAINS.mainnet.explorer;
const sepoliaExplorer = CHAINS.sepolia.explorer;
const txUrl = (hash) => explorer + "/tx/" + hash;
const addrUrl = (addr) => explorer + "/address/" + addr;
const sepoliaTxUrl = (hash) => sepoliaExplorer + "/tx/" + hash;
const sepoliaAddrUrl = (addr) => sepoliaExplorer + "/address/" + addr;
const shortHash = (hash) => hash.slice(0, 10) + "…";
const shortAddr = (addr) => addr.slice(0, 6) + "…" + addr.slice(-4);

function el(id) {
  return document.getElementById(id);
}
function text(id, value) {
  const node = el(id);
  if (node) node.textContent = value;
}
// A link whose label is data, built with textContent only.
function dataLink(href, label, mono) {
  const a = document.createElement("a");
  a.href = href;
  a.textContent = label;
  if (mono) a.className = "mono";
  return a;
}
function stateLine(host, pill, nodes) {
  host.innerHTML = pill;
  for (const node of nodes) host.appendChild(node);
}
function spanText(value) {
  const s = document.createElement("span");
  s.textContent = value;
  return s;
}

// ---------------------------------------------------------------- brand
// PRODUCT_NAME is the single source. The HTML carries no name at all:
// landing.js writes it into the wordmark, the document title and the
// brand link's label, so a rename is one change in config.js.
text("brand-name", PRODUCT_NAME);
document.title = PRODUCT_NAME + " — " + PRODUCT_TAGLINE;
const brandLink = document.querySelector(".nav-brand");
if (brandLink) brandLink.setAttribute("aria-label", PRODUCT_NAME + " — home");

// ---------------------------------------------------------------- hero
// D6: #hero-status already carries the identical pill in the HTML, so
// this fill is a layout no-op — the proof line has its filled height
// at first paint and the hero never shifts when the module runs.
const heroStatus = el("hero-status");
if (heroStatus) heroStatus.innerHTML = statusPill("ok", "Recorded");
text("hero-agent-id", String(MAINNET_AGENT_ID));
// zk framing (Jason, 2026-12-07): the privacy is zero-knowledge.
// The headline sits above the fold, under the H1.
// D6: the HTML already carries the identical headline, so this fill
// is a layout no-op (see .hero-proof above).
text("hero-zk", ZK_FRAMING.headline);

// Static fallback receipts row: recorded runs as pills with dots.
// Shown when the scene is off; hidden once the scene mounts. Mainnet
// first; the Sepolia rehearsal close is the last pill, labelled so.
const receipts = [
  { label: "Recorded close", hash: MAINNET_EVIDENCE.close.closeTx, url: txUrl, network: "Celo mainnet" },
  { label: "Agent registered", hash: MAINNET_EVIDENCE.registration.setAgentUriTx, url: txUrl, network: "Celo mainnet" },
  { label: "Swap filled", hash: MAINNET_EVIDENCE.swap.swapTx, url: txUrl, network: "Celo mainnet" },
  { label: "Rehearsal close", hash: EVIDENCE.recordedRun.closeTx, url: sepoliaTxUrl, network: "Celo Sepolia" },
];
const receiptsRow = el("receipts-row");
if (receiptsRow) {
  for (const run of receipts) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = run.url(run.hash);
    const dot = document.createElement("span");
    dot.className = "rdot";
    dot.setAttribute("aria-hidden", "true");
    a.appendChild(dot);
    a.appendChild(spanText(run.label + " · " + shortHash(run.hash)));
    a.setAttribute(
      "aria-label",
      run.label + ", transaction " + run.hash + ", " + run.network,
    );
    li.appendChild(a);
    receiptsRow.appendChild(li);
  }
}

// ---------------------------------------------------------------- proof strip
// Labelled recorded fallback. live.js replaces #proof-strip-body
// with live Celo mainnet reads when it runs. Mainnet first; the last
// fact is the labelled Sepolia rehearsal.
const proofFacts = el("proof-facts");
if (proofFacts) {
  const facts = [
    { label: "Advance paid", value: MAINNET_EVIDENCE.close.advanceDisplay, sub: "Exactly 80% of face · real cNGN" },
    { label: "Close block", value: String(MAINNET_EVIDENCE.close.closeBlock), sub: "Celo mainnet" },
    { label: "Close tx", link: { href: txUrl(MAINNET_EVIDENCE.close.closeTx), label: shortHash(MAINNET_EVIDENCE.close.closeTx) }, sub: "Status 1 · lender EOA" },
    { label: "Recipient", link: { href: addrUrl(WALLETS.recipient), label: shortAddr(WALLETS.recipient) }, sub: "Simeon Jude · Celo mainnet" },
    { label: "Rehearsal close", link: { href: sepoliaTxUrl(EVIDENCE.recordedRun.closeTx), label: shortHash(EVIDENCE.recordedRun.closeTx) }, sub: "Celo Sepolia · " + EVIDENCE.recordedRun.advanceDisplay + " (stand-in)" },
  ];
  for (const fact of facts) {
    const li = document.createElement("li");
    const label = document.createElement("span");
    label.className = "pf-label";
    label.textContent = fact.label;
    li.appendChild(label);
    const value = document.createElement("span");
    value.className = "pf-value" + (fact.link ? " mono" : "");
    if (fact.link) value.appendChild(dataLink(fact.link.href, fact.link.label, true));
    else value.textContent = fact.value;
    li.appendChild(value);
    const sub = document.createElement("span");
    sub.className = "pf-sub";
    sub.textContent = fact.sub;
    li.appendChild(sub);
    proofFacts.appendChild(li);
  }
}

// ---------------------------------------------------------------- rehearsal
// The Sepolia run, kept as evidence and labelled as a rehearsal. Same
// shape as the mainnet run, testnet money: stand-in TNGN, test
// recipient, no Textile corridor.
const rehearsalFacts = el("rehearsal-facts");
if (rehearsalFacts) {
  const facts = [
    { label: "Agent", value: String(SEPOLIA_AGENT_ID), sub: "Celo Sepolia" },
    { label: "Advance paid", value: EVIDENCE.recordedRun.advanceDisplay, sub: "Exactly 80% of face · stand-in TNGN" },
    { label: "Close block", value: String(EVIDENCE.recordedRun.closeBlock), sub: "Celo Sepolia" },
    { label: "Close tx", link: { href: sepoliaTxUrl(EVIDENCE.recordedRun.closeTx), label: shortHash(EVIDENCE.recordedRun.closeTx) }, sub: "Status 1 · lender EOA" },
    { label: "Replacement close", link: { href: sepoliaTxUrl(EVIDENCE.replacementClose.closeTx), label: shortHash(EVIDENCE.replacementClose.closeTx) }, sub: "Block " + EVIDENCE.replacementClose.closeBlock + " · agent replacement" },
    { label: "Sepolia job spend", value: EVIDENCE.sepoliaSpendTotal, sub: "Testnet only" },
  ];
  for (const fact of facts) {
    const li = document.createElement("li");
    const label = document.createElement("span");
    label.className = "pf-label";
    label.textContent = fact.label;
    li.appendChild(label);
    const value = document.createElement("span");
    value.className = "pf-value" + (fact.link ? " mono" : "");
    if (fact.link) value.appendChild(dataLink(fact.link.href, fact.link.label, true));
    else value.textContent = fact.value;
    li.appendChild(value);
    const sub = document.createElement("span");
    sub.className = "pf-sub";
    sub.textContent = fact.sub;
    li.appendChild(sub);
    rehearsalFacts.appendChild(li);
  }
}

// ---------------------------------------------------------------- statement
text("statement-support", ZK_FRAMING.documentLine);

// ---------------------------------------------------------------- how it works
text("stage-proof-body", ZK_FRAMING.proofLine);
stateLine(el("stage-private"), statusPill("info", "Private"), [
  spanText("Never leaves the business"),
]);
stateLine(el("stage-proof"), statusPill("ok", "Recorded"), [
  dataLink(addrUrl(CONTRACTS.mainnet.verifier), "Verifier " + shortAddr(CONTRACTS.mainnet.verifier), true),
]);
stateLine(el("stage-quote"), statusPill("ok", "Recorded"), [
  spanText("Digest "),
  (() => {
    const code = document.createElement("code");
    code.className = "mono";
    code.textContent = shortHash(MAINNET_EVIDENCE.close.quoteDigest);
    return code;
  })(),
]);
stateLine(el("stage-close"), statusPill("ok", "Recorded"), [
  dataLink(txUrl(MAINNET_EVIDENCE.close.closeTx), "Close " + shortHash(MAINNET_EVIDENCE.close.closeTx), true),
  spanText(" · block " + MAINNET_EVIDENCE.close.closeBlock),
]);
stateLine(el("stage-session"), statusPill("warning", "Grant failed"), [
  spanText("Altana grant failed on mainnet (relay nonce bug, 0 CELO spent)"),
]);
stateLine(el("stage-payout"), statusPill("ok", "Recorded — Simeon Jude"), [
  spanText(MAINNET_EVIDENCE.close.advanceDisplay + " to "),
  dataLink(addrUrl(WALLETS.recipient), shortAddr(WALLETS.recipient), true),
]);

// ---------------------------------------------------------------- limits
const limitsGrid = el("limits-grid");
if (limitsGrid) {
  for (const limit of LIMITS) {
    const li = document.createElement("li");
    li.setAttribute("data-reveal", "");
    li.innerHTML = statusPill("warning", "Limit");
    const h3 = document.createElement("h3");
    h3.textContent = limit.title;
    const p = document.createElement("p");
    p.textContent = limit.body;
    li.appendChild(h3);
    li.appendChild(p);
    limitsGrid.appendChild(li);
  }
}

// ---------------------------------------------------------------- FAQ
const faqs = [
  {
    q: "What does the proof not verify?",
    a: "It does not verify that a real invoice is valid or collectible, or that a payroll ledger is genuine. It verifies that the attested document fits the bound. The attestation is the issuer's (or employer's) EdDSA-Poseidon signature; the proof shows the signature is over the committed document and the bound holds.",
  },
  {
    q: "Is the verifier ready for real financing?",
    a: "No. The Groth16 verifier is built from a fixture-only zkey — a single-operator setup, not a trusted setup. Never use it for real financing.",
  },
  {
    q: "Does the Textile conversion run on Sepolia?",
    a:
      "No. Textile has no Celo Sepolia corridor, so the conversion is mainnet-only. The recorded Sepolia run settles in stand-in TNGN, not real cNGN. On mainnet the swap FILLED: RFQ " +
      MAINNET_EVIDENCE.swap.rfqId +
      ", 1 USDT → " +
      MAINNET_EVIDENCE.swap.buyRaw.toLocaleString("en-US") +
      " cNGN at " +
      MAINNET_EVIDENCE.swap.rateCngnPerUsdt +
      " cNGN/USDT (fee " +
      MAINNET_EVIDENCE.swap.feeRaw +
      " raw), swap tx " +
      shortHash(MAINNET_EVIDENCE.swap.swapTx) +
      ", block " +
      MAINNET_EVIDENCE.swap.swapBlock +
      ".",
  },
  {
    q: "What happened with the Altana session key?",
    a: "It is designed, not granted. The mainnet grant failed — the relay refused with 'Invalid auth item nonce' and 0 CELO was spent — and the Sepolia relay refused the same way. The recorded closes were executed by the lender EOA, not a session key.",
  },
  {
    q: "Who got paid in the recorded run?",
    a:
      "On mainnet, named independent recipient Simeon Jude (" +
      shortAddr(WALLETS.recipient) +
      "), who gained exactly " +
      MAINNET_EVIDENCE.close.recipientGainRaw.toLocaleString("en-US") +
      " cNGN in the recorded close. On Sepolia, the rehearsal payouts went to a team-generated test address (" +
      shortAddr(WALLETS.recipientDev) +
      ", RECIPIENT-DEV), not a named, consented, independent recipient.",
  },
];
const faqList = el("faq-list");
if (faqList) {
  const reduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  faqs.forEach((item, i) => {
    const qa = document.createElement("div");
    qa.className = "qa";
    const h3 = document.createElement("h3");
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "faq-a-" + i);
    button.id = "faq-q-" + i;
    const qText = document.createElement("span");
    qText.textContent = item.q;
    const chev = document.createElement("span");
    chev.className = "chev";
    chev.setAttribute("aria-hidden", "true");
    chev.textContent = "⌄";
    button.appendChild(qText);
    button.appendChild(chev);
    h3.appendChild(button);
    const ans = document.createElement("div");
    ans.className = "ans";
    ans.id = "faq-a-" + i;
    ans.setAttribute("role", "region");
    ans.setAttribute("aria-labelledby", "faq-q-" + i);
    ans.hidden = true;
    const inner = document.createElement("div");
    inner.className = "ans-inner";
    const p = document.createElement("p");
    p.textContent = item.a;
    inner.appendChild(p);
    ans.appendChild(inner);
    qa.appendChild(h3);
    qa.appendChild(ans);
    faqList.appendChild(qa);
    button.addEventListener("click", () => {
      const open = qa.classList.contains("open");
      if (open) {
        qa.classList.remove("open");
        button.setAttribute("aria-expanded", "false");
        if (reduced || document.documentElement.hasAttribute("data-calm")) {
          ans.hidden = true;
        } else {
          window.setTimeout(() => {
            if (!qa.classList.contains("open")) ans.hidden = true;
          }, 400);
        }
      } else {
        ans.hidden = false;
        // Force a frame so the grid-rows transition runs.
        void ans.offsetHeight;
        qa.classList.add("open");
        button.setAttribute("aria-expanded", "true");
      }
    });
  });
}

// ---------------------------------------------------------------- nav
// Scroll hairline is always landing.js. The burger is owned by
// motion.js initNav() only on a drop-down nav (.trig / .nav-panels);
// this landing nav is plain, initNav() returns null for it, and the
// fallback below owns the burger instead. The fallback is installed
// whenever motion did not wire the nav — motion failing to load, or
// initNav() returning null — so the two never double-toggle.
const navWrap = el("nav-wrap");
const onScroll = () => {
  if (navWrap) navWrap.classList.toggle("scrolled", window.scrollY > 8);
};
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

const burger = el("burger");
const mobileNav = el("nav-mobile");
let motionNav = false;
function installBurgerFallback() {
  if (!burger || !mobileNav || motionNav) return;
  // Double-install guard: a second call is a no-op, so the burger
  // never gets a second click handler.
  if (burger.dataset.burgerFallback === "1") return;
  burger.dataset.burgerFallback = "1";
  const links = () => [...mobileNav.querySelectorAll("a")];
  const setOpen = (open) => {
    mobileNav.classList.toggle("open", open);
    mobileNav.hidden = !open;
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    // No animation dependency: the menu opens instantly, so this
    // works under Calm water / reduced motion too. On open, focus
    // moves to the first link, per the design-system nav contract.
    if (open) {
      const first = links()[0];
      if (first) first.focus();
    }
  };
  // A <button> fires click natively on Enter and Space, so one
  // click handler covers pointer and keyboard toggling.
  burger.addEventListener("click", () => {
    setOpen(!mobileNav.classList.contains("open"));
  });
  mobileNav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });
  // Tab past the last link closes the menu and lets focus continue:
  // the close is synchronous and Tab is not prevented, so the
  // browser's Tab target skips the now-hidden menu. Shift+Tab from
  // the first link closes and returns focus to the burger.
  mobileNav.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const items = links();
    if (!items.length) return;
    if (!event.shiftKey && event.target === items[items.length - 1]) {
      setOpen(false);
    } else if (event.shiftKey && event.target === items[0]) {
      event.preventDefault();
      setOpen(false);
      burger.focus();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && mobileNav.classList.contains("open")) {
      setOpen(false);
      burger.focus();
    }
  });
}

// ---------------------------------------------------------------- theme + Calm water
const themeSlot = el("theme-slot");
if (themeSlot) themeSlot.appendChild(themeButton());
document.body.appendChild(calmToggle());

// ---------------------------------------------------------------- footer
mountFooter({
  base: "..",
  productName: PRODUCT_NAME,
  tagline: PRODUCT_TAGLINE,
  evidence: [
    { label: "Verifier contract", href: addrUrl(CONTRACTS.mainnet.verifier) },
    { label: "Settlement contract", href: addrUrl(CONTRACTS.mainnet.settlement) },
    {
      label: "Recorded close · block " + MAINNET_EVIDENCE.close.closeBlock,
      href: txUrl(MAINNET_EVIDENCE.close.closeTx),
    },
    {
      label: "Agent registration · agentId " + MAINNET_AGENT_ID,
      href: txUrl(MAINNET_EVIDENCE.registration.setAgentUriTx),
    },
    { label: "ERC-8004 registry", href: addrUrl(CONTRACTS.mainnet.registry) },
    {
      label: "Rehearsal close · Sepolia block " + EVIDENCE.recordedRun.closeBlock,
      href: sepoliaTxUrl(EVIDENCE.recordedRun.closeTx),
    },
  ],
});

// ---------------------------------------------------------------- scene + live (backdrop agent) + motion
const frame = el("hero-frame");
const params = new URLSearchParams(window.location.search);
const sceneOff = () =>
  params.get("scene") === "0" ||
  document.documentElement.hasAttribute("data-calm");
let sceneLoaded = false;

async function loadScene() {
  if (!frame) return;
  if (sceneOff()) {
    frame.classList.add("no-scene");
    return;
  }
  if (sceneLoaded) {
    frame.classList.remove("no-scene");
    return;
  }
  try {
    const scene = await import("../shared/scene.js");
    const mount = scene.initScene || scene.mountHeroScene || scene.default;
    if (typeof mount !== "function") throw new Error("scene.js: no mount export");
    const ok = await mount(el("hero-scene"));
    if (ok === false) {
      // initScene showed its own static fallback inside #hero-scene;
      // the frame-level receipts row is this page's fallback instead.
      frame.classList.add("no-scene");
      return;
    }
    sceneLoaded = true;
    frame.classList.remove("no-scene");
    frame.classList.add("scene-on");
  } catch (e) {
    frame.classList.add("no-scene");
  }
}

async function loadLive() {
  try {
    const live = await import("../shared/live.js");
    if (typeof live.initLive === "function") {
      if (live.initLive()) {
        // The live strip is in: drop the static recorded fallback so
        // the figures are not shown twice.
        const fallback = el("proof-strip-body");
        if (fallback) fallback.remove();
      }
    }
  } catch (e) {
    /* live panel stays empty; the recorded fallback remains */
  }
}

document.addEventListener("wl:calm", (event) => {
  if (!frame) return;
  if (event.detail && event.detail.calm) frame.classList.add("no-scene");
  else loadScene();
});

loadScene();
loadLive();

try {
  const motion = await import("../shared/motion.js");
  if (typeof motion.initMotion === "function") {
    // initMotion() runs initNav() and initReveals() itself; calling
    // them again would double-bind the burger and the reveals.
    // motionNav is true ONLY when initNav() actually wired a nav:
    // initMotion() succeeding is not enough — for this page's plain
    // nav initNav() returns null, and the fallback must run.
    const handle = await motion.initMotion();
    motionNav = !!(handle && handle.nav);
  }
} catch (e) {
  /* motion.js is the motion agent's file; the page is complete without it */
}
if (!motionNav) installBurgerFallback();
