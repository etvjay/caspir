// motion.js — the motion API for the product UI (ES module, browser-only).
//
// The landing page imports this module; the docs and the app do not.
// Do NOT import it in a Node build (docs/build.mjs): it reads
// matchMedia, MutationObserver and document at call time.
//
//   import { initMotion, initNav, initReveals, initLenis, isCalm, onCalmChange }
//     from "../shared/motion.js";
//
//   await initMotion();            // landing page: nav + reveals + Lenis
//
// API contract (the landing agent imports exactly these names):
//
//   isCalm() -> boolean
//     Calm water, read LIVE on every call, never cached at load: true
//     when the OS asks for reduced motion
//     (prefers-reduced-motion: reduce) OR the in-page Calm water toggle
//     is on (<html data-calm>, set before first paint by shared/boot.js
//     and by the toggle UI in shared/shared.js). Changing either setting
//     applies at once, without a reload.
//
//   onCalmChange(fn) -> unsubscribe
//     Subscribes fn(calm: boolean) to Calm water changes (media-query
//     change + data-calm attribute change). Long-lived motion listens
//     here: Lenis is destroyed and recreated, reveals show their end
//     state, and the hero scene freezes on its last frame — the scene
//     agent (shared/scene.js) subscribes to this too. One-off motion
//     (nav, FAQ, tabs) checks isCalm() each time it starts instead.
//
//   initMotion({ lenis = true, reveals = true, nav = true, root = document } = {})
//     -> Promise<{ nav, destroy() }>
//     Wires the landing page's motion. Reads isCalm() live: under Calm
//     water it skips Lenis and reveals entirely (no animation JS is even
//     downloaded) and subscribes so that switching Calm water on destroys
//     Lenis and shows reveal end states, and switching it off recreates
//     them. The nav works under Calm water too, instantly. Idempotent:
//     a second call returns the same handle. The returned `nav` is the
//     initNav() return: null when the nav is a plain page-owned nav (no
//     .trig / .nav-panels), in which case the page script owns the burger
//     and must install its own fallback — initMotion() succeeding does
//     NOT mean the nav was wired.
//
//   initNav(root = document) -> { close(), isOpen() } | null
//     The floating dark pill nav's drop-downs. Timings are the measured
//     ones from the design-system skill (references/motion.md, "Nav
//     drop-down"): 80 ms hover intent, 140 ms close delay, dim to .32
//     (360 ms power2.out at t=0), panel 400 ms power3.out from 33 ms,
//     items 200 ms power1.out from y -6 px / 2 px blur, 25 ms stagger
//     from 110 ms, chevron 180 deg / 260 ms power3.out, close: items
//     60 ms then panel 140 ms linear from 15 ms, switch: serialised
//     close-then-open with the dim dipping to .075. Keyboard contract
//     (references/components.md): Enter / Space / ArrowDown opens and
//     focuses the first item; Tab walks the items and past the last
//     closes the menu and moves on; Shift+Tab from the first item
//     returns to the trigger; ArrowUp / ArrowDown / Home / End move
//     within the panel; Escape closes and returns focus to the trigger.
//     A click on a hover-opened trigger pins the menu; a second click,
//     Escape, the dim, scrolling or focus leaving the nav closes it. On
//     phones the burger opens #np-all, one combined panel, same motion.
//     Under Calm water, or if GSAP fails to load, menus open and close
//     instantly with aria states correct. Markup contract (classes from
//     components.md): .nav[.drop] > .nav-row > button.trig
//     (aria-controls -> panel id, aria-expanded), .nav-panels > .np
//     (the panels, .np-grid of .mi items inside), .nav-dim, .burger
//     (aria-controls="np-all"). A .chev inside a trigger rotates.
//
//   initReveals(root = document) -> Promise<null | { refresh(), destroy() }>
//     GSAP ScrollTrigger reveals for [data-reveal] elements: from
//     y 14 px / opacity 0, --tide (520 ms), power3.out (the GSAP
//     stand-in for the --foam-ease token; see "Easings" below), once,
//     starting when the element's top reaches 88% of the viewport.
//     Content is visible by default: nothing is hidden in CSS and no
//     reveal is built when GSAP is unavailable or Calm water is on —
//     under Calm water every [data-reveal] shows its end state. Never
//     pinned stories: this only reveals, it never pins. Safe to call
//     again (rebuilds after a Calm water switch).
//
//   initLenis(options = {}) -> Promise<Lenis | null>
//     Smooth scrolling on the LANDING page only — never docs, never app
//     pages with forms. Returns null under Calm water (no Lenis at all)
//     or if Lenis fails to load. Driven by GSAP's ticker when GSAP is
//     loaded (with gsap.ticker.lagSmoothing(0), so a heavy WebGL frame
//     cannot starve the ticker), otherwise by requestAnimationFrame.
//     Options are explicit, never Lenis defaults: duration 1.15 s,
//     easing cubic ease-out (the --foam-ease family), smoothWheel true,
//     wheelMultiplier 1, touchMultiplier 1.5. Anchor jumps must use
//     lenis.scrollTo(target, { offset: -NAV_CLEARANCE }) — see below.
//     destroyLenis() destroys the instance; getLenis() returns it.
//
//   destroyLenis(), getLenis() -> Lenis | null
//   NAV_CLEARANCE = 96 — the fixed nav's clearance in px, matching
//     html { scroll-padding-top: 96px } in shared/styles.css.
//
// Vendor loading: GSAP, ScrollTrigger and Lenis are vendored UMD builds
// in ../vendor/ (see ../vendor/README.md). This module lazy-loads them
// with same-origin <script> elements (allowed by script-src 'self';
// no inline script, no CDN) only when motion is allowed and a caller
// needs them, and caches the load. If a load fails, the feature it
// served degrades to its no-motion state instead of throwing.
//
// Timings: nav timings are the measured reference values above. Every
// other duration comes from the tokens in shared/tokens.css, read live
// from the computed style (--ripple 90 ms, --swell 180 ms, --wave
// 280 ms, --tide 520 ms); no library uses its own defaults. Easings:
//   --foam-ease  cubic-bezier(.22,1,.36,1)  -> GSAP power3.out
//   --undertow   cubic-bezier(.64,0,.78,0)  -> GSAP power3.in
//   --slack      cubic-bezier(.45,0,.55,1)  -> GSAP power1.inOut
//   (GSAP core has no custom cubic-bezier without the Club CustomEase
//   plugin; power3.out is the documented stand-in — the nav timings in
//   motion.md already name the GSAP eases explicitly.)
//   CSS transitions (micro-interactions, styles.css) use the tokens
//   directly: var(--foam-ease), var(--swell), var(--ripple).
//
// Micro-interactions — CSS contract for shared/styles.css (landing
// agent owns that file; the rules below are the spec, not code here):
//   .btn press:  transform: scale(.97); transition-duration: var(--ripple)
//   .lift hover: transform: translateY(-3px) with
//                transition: transform var(--swell) var(--foam-ease),
//                            box-shadow var(--swell) var(--foam-ease)
//   focus ring:  :focus-visible { outline: 2px solid var(--blue);
//                                 outline-offset: 3px; }
//                on dark surfaces (.nav, .card.dark, .tabs):
//                outline-color: var(--on-dark)
//                where a parent clips overflow (.nav-panels, .qa):
//                outline-offset: -3px (inset ring)
//   Never outline: none without a replacement. Focus is never covered:
//   html { scroll-padding-top: 96px; scroll-padding-bottom: 72px; }
//   CSS loops stop under Calm water through [data-calm] and the
//   prefers-reduced-motion media query, which are live by nature:
//   [data-calm] * { animation-play-state: paused; } (and the same in
//   the media query) belongs in styles.css.
//   Safety timings never depend on motion: hold-to-confirm stays 1.2 s
//   on its own clock (shared/shared.js), with a text cue.
//
// Performance: animate only transform and opacity outside canvas/SVG.
// The nav panel grows with clip-path (no layout, no width change —
// .nav-panels uses contain: inline-size, radius stays 28 px). Budgets
// and measured sizes are in ../PERF.md.

export const NAV_CLEARANCE = 96;

// ---------------------------------------------------------------- tokens
// Read a duration token live from the computed style, so tokens.css stays
// the single source. Falls back to the token's value if the token is
// missing (e.g. styles not loaded yet).
function tokenMs(name, fallbackMs) {
  if (typeof getComputedStyle !== "function") return fallbackMs;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const ms = parseFloat(raw);
  return Number.isFinite(ms) ? ms : fallbackMs;
}
const tideMs = () => tokenMs("--tide", 520);

// ---------------------------------------------------------------- vendor
const VENDOR = new URL("../vendor/", import.meta.url);
const scriptCache = new Map(); // url -> Promise<void>

// Same-origin classic script. Rejects on error; a failed vendor load
// degrades the feature that needed it, it never throws into the page.
function loadScript(name) {
  const url = new URL(name, VENDOR).href;
  if (!scriptCache.has(url)) {
    scriptCache.set(url, new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = url;
      el.async = true;
      el.onload = () => resolve();
      el.onerror = () => reject(new Error(`motion: failed to load ${name}`));
      document.head.appendChild(el);
    }));
  }
  return scriptCache.get(url);
}

// GSAP + ScrollTrigger (UMD globals). Resolves to window.gsap, or null.
let gsapPromise = null;
function loadGsap() {
  if (!gsapPromise) {
    gsapPromise = (async () => {
      try {
        await loadScript("gsap/gsap.min.js");
        await loadScript("gsap/ScrollTrigger.min.js");
        const gsap = window.gsap;
        if (!gsap || !window.ScrollTrigger) return null;
        gsap.registerPlugin(window.ScrollTrigger);
        gsap.ticker.lagSmoothing(0);
        return gsap;
      } catch (err) {
        console.warn(err.message);
        return null;
      }
    })();
  }
  return gsapPromise;
}

// Lenis (UMD global window.Lenis). Resolves to the constructor, or null.
let lenisPromise = null;
function loadLenisLib() {
  if (!lenisPromise) {
    lenisPromise = (async () => {
      try {
        await loadScript("lenis/lenis.min.js");
        return window.Lenis || null;
      } catch (err) {
        console.warn(err.message);
        return null;
      }
    })();
  }
  return lenisPromise;
}

// ---------------------------------------------------------------- Calm water
// Read LIVE on every call: the OS setting, or the in-page toggle
// (<html data-calm>, applied before first paint by shared/boot.js).
// Never cached at load.
const reduceMQ = () =>
  typeof matchMedia === "function"
    ? matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false, addEventListener() {}, removeEventListener() {} };

export function isCalm() {
  return reduceMQ().matches || document.documentElement.hasAttribute("data-calm");
}

// Long-lived motion subscribes here. Fires only when the value changes.
// Returns an unsubscribe function.
export function onCalmChange(fn) {
  let last = isCalm();
  const mq = reduceMQ();
  const emit = () => {
    const now = isCalm();
    if (now !== last) {
      last = now;
      fn(now);
    }
  };
  const onMq = () => emit();
  if (mq.addEventListener) mq.addEventListener("change", onMq);
  else if (mq.addListener) mq.addListener(onMq);
  const observer = new MutationObserver((records) => {
    if (records.some((r) => r.attributeName === "data-calm")) emit();
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-calm"] });
  return () => {
    if (mq.removeEventListener) mq.removeEventListener("change", onMq);
    else if (mq.removeListener) mq.removeListener(onMq);
    observer.disconnect();
  };
}

// Timelines that are mid-flight when Calm water switches on snap to
// their end state instead of freezing mid-tween.
const liveTimelines = new Set();
let calmSnapWired = false;
function wireCalmSnap() {
  if (calmSnapWired) return;
  calmSnapWired = true;
  onCalmChange((calm) => {
    if (!calm) return;
    for (const tl of [...liveTimelines]) {
      try { tl.progress(1); } catch (e) { /* already killed */ }
    }
  });
}
function trackTimeline(tl) {
  wireCalmSnap();
  liveTimelines.add(tl);
  return tl;
}
function untrackTimeline(tl) {
  liveTimelines.delete(tl);
}

// ---------------------------------------------------------------- Lenis
let lenisInstance = null;
let lenisRaf = 0;
let lenisGsapTicker = null;

export function getLenis() {
  return lenisInstance;
}

// Landing only. Never docs, never app pages with forms. Null under Calm
// water or when Lenis fails to load.
export async function initLenis(options = {}) {
  if (lenisInstance) return lenisInstance;
  if (isCalm()) return null;
  const Lenis = await loadLenisLib();
  if (!Lenis) return null;
  const lenis = new Lenis({
    duration: 1.15,
    easing: (t) => 1 - Math.pow(1 - t, 3), // cubic ease-out, --foam-ease family
    smoothWheel: true,
    wheelMultiplier: 1,
    touchMultiplier: 1.5,
    ...options,
  });
  lenisInstance = lenis;
  // Drive from GSAP's ticker when GSAP is loaded (lagSmoothing(0) is set
  // in loadGsap); otherwise a plain rAF loop. Either way the scroll
  // never runs under Calm water — destroyLenis() stops the loop.
  const gsap = await loadGsap();
  if (gsap && lenisInstance === lenis) {
    const tick = (time) => lenis.raf(time * 1000);
    lenisGsapTicker = tick;
    gsap.ticker.add(tick);
  } else if (lenisInstance === lenis) {
    const raf = (time) => {
      lenis.raf(time);
      lenisRaf = requestAnimationFrame(raf);
    };
    lenisRaf = requestAnimationFrame(raf);
  }
  return lenis;
}

export function destroyLenis() {
  if (!lenisInstance) return;
  const lenis = lenisInstance;
  lenisInstance = null;
  if (lenisGsapTicker) {
    loadGsap().then((gsap) => gsap && gsap.ticker.remove(lenisGsapTicker));
    lenisGsapTicker = null;
  }
  if (lenisRaf) {
    cancelAnimationFrame(lenisRaf);
    lenisRaf = 0;
  }
  try { lenis.destroy(); } catch (e) { /* already destroyed */ }
}

// ---------------------------------------------------------------- Reveals
let revealState = null; // { ctx, triggers } while live

function clearRevealsToEndState() {
  if (!revealState) return;
  const { gsap, triggers } = revealState;
  revealState = null;
  for (const st of triggers) {
    try { st.kill(); } catch (e) { /* already dead */ }
  }
  // End state: every [data-reveal] fully shown, no leftover props.
  if (gsap) {
    try { gsap.set("[data-reveal]", { clearProps: "all", opacity: 1, y: 0 }); } catch (e) { /* no gsap */ }
  }
}

// GSAP ScrollTrigger reveals. Content is visible by default: when GSAP
// is unavailable or Calm water is on this is a no-op and nothing hides.
// Never pinned.
export async function initReveals(root = document) {
  clearRevealsToEndState();
  if (isCalm()) return null;
  const gsap = await loadGsap();
  if (!gsap || !gsap.ScrollTrigger) return null;
  const els = [...root.querySelectorAll("[data-reveal]")];
  if (!els.length) return { refresh: () => {}, destroy: () => {} };
  const triggers = els.map((el) =>
    gsap.from(el, {
      y: 14,
      opacity: 0,
      duration: tideMs() / 1000,
      ease: "power3.out", // the --foam-ease stand-in, see header
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
    }).scrollTrigger
  );
  revealState = { gsap, triggers };
  return {
    refresh: () => gsap.ScrollTrigger.refresh(),
    destroy: () => clearRevealsToEndState(),
  };
}

// ---------------------------------------------------------------- Nav
// Measured timings from references/motion.md, "Nav drop-down".
const NAV = {
  hoverIntentMs: 80,
  closeDelayMs: 140,
  dimOpacity: 0.32,
  dimMs: 360,
  dimDip: 0.075,
  panelMs: 400,
  panelDelayMs: 33,
  itemsMs: 200,
  itemsDelayMs: 110,
  itemsStaggerMs: 25,
  itemsFromY: -6,
  itemsFromBlur: 2,
  chevronMs: 260,
  closeItemsMs: 60,
  closePanelMs: 140,
  closePanelDelayMs: 15,
};

export function initNav(root = document) {
  const nav = root.querySelector(".nav.drop") || root.querySelector(".nav");
  if (!nav) return null;
  // This wires the skill's drop-down nav ONLY (triggers + .nav-panels).
  // A plain nav — links plus a burger toggling a simple mobile list,
  // as on this landing page — is owned by the page script (landing.js
  // owns the burger there). Wiring the burger here as well would
  // double-handle it, so bail out before marking the nav as wired.
  // Returns null: the drop-down implementation below is complete and
  // activates on any surface whose markup follows the contract in the
  // header (button.trig + .nav-panels > .np).
  if (!nav.querySelector(".trig") && !nav.querySelector(".nav-panels")) return null;
  if (nav.dataset.motionNav === "1") return null;
  nav.dataset.motionNav = "1";
  const dim = root.querySelector(".nav-dim");
  const triggers = [...nav.querySelectorAll(".trig")];
  const burger = nav.querySelector(".burger");

  // GSAP loads in the background; a menu opened before it arrives opens
  // instantly, later ones animate. Under Calm water it is never needed.
  const gsapReady = isCalm() ? Promise.resolve(null) : loadGsap();

  let openId = null; // id of the open panel, or null
  let pinned = false; // a click pinned the open menu
  let hoverTimer = 0;
  let closeTimer = 0;
  let chain = Promise.resolve(); // serialised open/close queue
  const enqueue = (fn) => {
    chain = chain.then(fn, fn);
    return chain;
  };
  const clearTimers = () => {
    clearTimeout(hoverTimer);
    clearTimeout(closeTimer);
  };

  const panelFor = (id) => (id ? document.getElementById(id) : null);
  const triggerFor = (id) =>
    triggers.find((t) => t.getAttribute("aria-controls") === id) ||
    (burger && burger.getAttribute("aria-controls") === id ? burger : null);
  const itemsOf = (panel) => [...panel.querySelectorAll(".mi")];
  const chevronOf = (trigger) => trigger && trigger.querySelector(".chev");

  function hideDim() {
    if (!dim) return;
    dim.style.opacity = "0";
    dim.style.visibility = "hidden";
    dim.style.pointerEvents = "none";
  }

  async function openPanel(id) {
    const panel = panelFor(id);
    const trigger = triggerFor(id);
    if (!panel) return;
    panel.hidden = false;
    if (trigger) trigger.setAttribute("aria-expanded", "true");
    const items = itemsOf(panel);
    const chev = chevronOf(trigger);
    const gsap = await gsapReady;
    if (!gsap || isCalm()) {
      if (dim) {
        dim.style.visibility = "visible";
        dim.style.pointerEvents = "auto";
        dim.style.opacity = String(NAV.dimOpacity);
      }
      if (chev) chev.style.transform = "rotate(180deg)";
      return;
    }
    gsap.ticker.tick();
    const tl = gsap.timeline();
    trackTimeline(tl);
    if (dim) {
      dim.style.visibility = "visible";
      dim.style.pointerEvents = "auto";
      tl.to(dim, { opacity: NAV.dimOpacity, duration: NAV.dimMs / 1000, ease: "power2.out" }, 0);
    }
    tl.fromTo(
      panel,
      { clipPath: "inset(0 0 100% 0)" },
      { clipPath: "inset(0 0 0% 0)", duration: NAV.panelMs / 1000, ease: "power3.out" },
      NAV.panelDelayMs / 1000
    );
    if (items.length) {
      tl.fromTo(
        items,
        { y: NAV.itemsFromY, opacity: 0, filter: `blur(${NAV.itemsFromBlur}px)` },
        {
          y: 0,
          opacity: 1,
          filter: "blur(0px)",
          duration: NAV.itemsMs / 1000,
          ease: "power1.out",
          stagger: NAV.itemsStaggerMs / 1000,
        },
        NAV.itemsDelayMs / 1000
      );
    }
    if (chev) {
      tl.to(chev, { rotation: 180, duration: NAV.chevronMs / 1000, ease: "power3.out" }, 0);
    }
    await new Promise((resolve) => {
      const done = () => {
        untrackTimeline(tl);
        resolve();
      };
      tl.eventCallback("onComplete", done);
      tl.eventCallback("onInterrupt", done);
    });
  }

  // dipDim: switching menus — the dim dips to .075 instead of clearing.
  async function closePanel(id, { dipDim = false, instant = false } = {}) {
    const panel = panelFor(id);
    const trigger = triggerFor(id);
    if (!panel) return;
    if (trigger) trigger.setAttribute("aria-expanded", "false");
    const items = itemsOf(panel);
    const chev = chevronOf(trigger);
    const gsap = await gsapReady;
    if (!gsap || isCalm() || instant) {
      panel.hidden = true;
      if (chev) chev.style.transform = "";
      if (dipDim && dim) dim.style.opacity = String(NAV.dimDip);
      else hideDim();
      return;
    }
    gsap.ticker.tick();
    const tl = gsap.timeline();
    trackTimeline(tl);
    if (items.length) {
      tl.to(items, { opacity: 0, duration: NAV.closeItemsMs / 1000, ease: "none" }, 0);
    }
    tl.to(
      panel,
      { clipPath: "inset(0 0 100% 0)", duration: NAV.closePanelMs / 1000, ease: "none" },
      NAV.closePanelDelayMs / 1000
    );
    if (chev) tl.to(chev, { rotation: 0, duration: NAV.closePanelMs / 1000, ease: "none" }, 0);
    if (dim) {
      tl.to(
        dim,
        { opacity: dipDim ? NAV.dimDip : 0, duration: NAV.closePanelMs / 1000, ease: "none" },
        0
      );
    }
    await new Promise((resolve) => {
      const done = () => {
        untrackTimeline(tl);
        resolve();
      };
      tl.eventCallback("onComplete", done);
      tl.eventCallback("onInterrupt", done);
    });
    panel.hidden = true;
    if (!dipDim) hideDim();
  }

  // Serialised state machine: switching closes fully, then reopens, and
  // the dim dips to .075 while switching instead of clearing.
  function request(id, { mode = "hover", focusFirst = false } = {}) {
    return enqueue(async () => {
      if (openId === id) return; // already open; pinning is handled by click
      if (openId) await closePanel(openId, { dipDim: true });
      openId = id;
      pinned = mode !== "hover";
      await openPanel(id);
      if (focusFirst) {
        const first = panelFor(id)?.querySelector(".mi");
        if (first) first.focus();
      }
    });
  }
  function close({ instant = false } = {}) {
    return enqueue(async () => {
      if (!openId) return;
      const id = openId;
      openId = null;
      pinned = false;
      await closePanel(id, { instant });
    });
  }

  // --- pointer -------------------------------------------------------
  for (const trigger of triggers) {
    const id = trigger.getAttribute("aria-controls");
    if (!id) continue;
    trigger.addEventListener("pointerenter", () => {
      clearTimeout(closeTimer);
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => request(id, { mode: "hover" }), NAV.hoverIntentMs);
    });
    // Moving onto a plain link closes a hover-opened menu at once.
    trigger.addEventListener("click", () => {
      clearTimers();
      enqueue(async () => {
        if (openId === id && !pinned) {
          pinned = true; // click pins a hover-opened menu
          return;
        }
        if (openId === id && pinned) {
          const cur = openId;
          openId = null;
          pinned = false;
          await closePanel(cur);
          return;
        }
        if (openId) await closePanel(openId, { dipDim: true });
        openId = id;
        pinned = true;
        await openPanel(id);
      });
    });
    trigger.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " " && e.key !== "ArrowDown") return;
      e.preventDefault();
      clearTimers();
      request(id, { mode: "keyboard", focusFirst: true });
    });
  }
  // Plain links in the nav row close a hover-opened menu.
  for (const link of nav.querySelectorAll(".nav-row a")) {
    link.addEventListener("pointerenter", () => {
      if (openId && !pinned) close();
    });
  }
  nav.addEventListener("pointerleave", () => {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      if (openId && !pinned) close();
    }, NAV.closeDelayMs);
  });
  nav.addEventListener("pointerenter", () => clearTimeout(closeTimer));

  // --- burger (phones): one combined panel, same motion --------------
  if (burger) {
    const id = burger.getAttribute("aria-controls") || "np-all";
    burger.addEventListener("click", () => {
      clearTimers();
      enqueue(async () => {
        if (openId === id) {
          const cur = openId;
          openId = null;
          pinned = false;
          await closePanel(cur);
          return;
        }
        if (openId) await closePanel(openId, { dipDim: true });
        openId = id;
        pinned = true;
        await openPanel(id);
      });
    });
    burger.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " " && e.key !== "ArrowDown") return;
      e.preventDefault();
      request(id, { mode: "keyboard", focusFirst: true });
    });
  }

  // --- keyboard inside a panel ---------------------------------------
  const panelsEl = nav.querySelector(".nav-panels");
  if (panelsEl) {
    panelsEl.addEventListener("keydown", (e) => {
      const panel = e.target.closest(".np");
      if (!panel) return;
      const items = itemsOf(panel);
      const i = items.indexOf(e.target);
      const trigger = triggerFor(panel.id);
      if (e.key === "Escape") {
        e.preventDefault();
        close().then(() => trigger && trigger.focus());
        return;
      }
      if (i < 0) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        items[(i + 1) % items.length].focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        items[(i - 1 + items.length) % items.length].focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        items[0].focus();
      } else if (e.key === "End") {
        e.preventDefault();
        items[items.length - 1].focus();
      } else if (e.key === "Tab" && e.shiftKey && i === 0) {
        // Shift+Tab from the first item returns to the trigger.
        e.preventDefault();
        close().then(() => trigger && trigger.focus());
      } else if (e.key === "Tab" && !e.shiftKey && i === items.length - 1) {
        // Tab past the last item closes the menu and moves on: hide
        // synchronously so the browser's Tab target skips the panel and
        // lands on the next nav control.
        close({ instant: true });
      }
    });
  }

  // --- close triggers -------------------------------------------------
  if (dim) dim.addEventListener("click", () => close());
  window.addEventListener("scroll", () => {
    if (openId) close();
  }, { capture: true, passive: true });
  nav.addEventListener("focusout", (e) => {
    if (openId && !nav.contains(e.relatedTarget)) close();
  });
  // Escape with focus on a trigger closes and keeps focus there.
  nav.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && openId && e.target.classList.contains("trig")) {
      e.preventDefault();
      close();
    }
  });

  return {
    close: () => close(),
    isOpen: () => openId !== null,
  };
}

// ---------------------------------------------------------------- initMotion
let motionHandle = null;

export async function initMotion({ lenis = true, reveals = true, nav = true, root = document } = {}) {
  if (motionHandle) return motionHandle;
  // initNav() returns null for a plain page-owned nav (no .trig /
  // .nav-panels): the handle carries that, so the caller can tell
  // "motion loaded" apart from "the nav was wired".
  const navHandle = nav ? initNav(root) : null;
  if (!isCalm()) {
    if (lenis) await initLenis().catch(() => null);
    if (reveals) await initReveals(root).catch(() => null);
  }
  // Switching Calm water applies at once, without a reload: Lenis is
  // destroyed and recreated, reveals show their end state (and rebuild
  // when motion comes back). The scene agent subscribes separately via
  // onCalmChange to freeze/resume the hero scene.
  const off = onCalmChange(async (calm) => {
    if (calm) {
      destroyLenis();
      clearRevealsToEndState();
    } else {
      if (lenis) await initLenis().catch(() => null);
      if (reveals) await initReveals(root).catch(() => null);
    }
  });
  motionHandle = {
    nav: navHandle,
    destroy() {
      off();
      destroyLenis();
      clearRevealsToEndState();
      motionHandle = null;
    },
  };
  return motionHandle;
}
