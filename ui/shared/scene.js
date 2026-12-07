// scene.js — the hero's living backdrop: a calm "ledger" motif on white.
//
// The scene is decoration only. It never claims a chain state: the beads
// light in a slow ambient shimmer (blue, waiting) until live.js reports a
// leg confirmed from a real RPC read, at which point that bead turns
// green (settled) or amber (the read failed). With no live data the scene
// shows only the waiting shimmer. The live panel (live.js) owns state;
// this file only decorates. See the design system's "observed-fact rule"
// (wrackline-design-system, references/motion.md).
//
// Loading (skill scene spec, "Loading"): the canvas loads only after ALL
// of these hold — the page `load` event fired, the hero is visible
// (IntersectionObserver), and the browser is idle (requestIdleCallback,
// 2 s timeout). `sceneAllowed()` is false with `?scene=0`, Calm water,
// `prefers-reduced-motion: reduce`, Save-Data, or no 2D canvas.
// DPR is capped at 1.75, and at 1 on phones (<= 860 px). The loop pauses
// when the hero is off screen (IntersectionObserver).
//
// Static fallback: when the scene is not allowed, the card shows a
// static token gradient plus a receipts row (recorded runs as pills with
// colour dots, linking to Celoscan Sepolia) — never pins stacked in a
// corner, never an empty card. Until the first frame places, the canvas
// stays faded in over --tide.
//
// Calm-water contract (motion.js now exists and is canonical):
//   - `onCalmChange(fn)` from ui/shared/motion.js — the channel long-lived
//     motion subscribes to. This file subscribes to it when the module is
//     present (dynamic import; a missing module is not an error).
//   - `setCalm(on)` — exported below; shared.js / motion.js may call it
//     directly instead of (or as well as) the subscription.
//   - This file ALSO watches the source of truth directly: a
//     MutationObserver on <html>'s `data-calm` attribute (set by boot.js
//     and by the toggle) and the `prefers-reduced-motion` media query,
//     so it reacts even if the motion module never loads.
//   - While running, Calm on freezes the scene on its last frame;
//     Calm off resumes it (or starts loading it if it never loaded).
//     While not yet loaded, Calm on shows the static fallback; Calm off
//     removes it and starts the load gate.
//
// Live-leg channel: live.js dispatches
//   `window.dispatchEvent(new CustomEvent("live-legs",
//     { detail: { legs: { proof, quote, close, payout } } }))`
// after each refresh, where each value is "settled" | "pending" |
// "warning" | "unknown". `setLegStates()` (exported) accepts the same
// object for a direct call. Unknown / missing legs stay in the ambient
// waiting shimmer.
//
// Colours come from the tokens (ui/shared/tokens.css) via
// getComputedStyle — no colour literals in this file. Canvas translucency
// uses ctx.globalAlpha, never alpha colour strings.

import {
  CHAINS,
  CONTRACTS,
  EVIDENCE,
  SEPOLIA_AGENT_ID,
} from "./config.js";

export const LEGS = ["proof", "quote", "close", "payout"];

// Bead positions as fractions of the card width (desktop / phone).
const BEAD_X_DESKTOP = [0.12, 0.38, 0.62, 0.88];
const BEAD_X_MOBILE = [0.1, 0.37, 0.63, 0.9];
const MOBILE_MAX_WIDTH = 860;
const DPR_CAP = 1.75;
const IDLE_TIMEOUT_MS = 2000;
// One full shimmer pass across the four beads, in ms. Slow on purpose.
const SHIMMER_MS = 16000;

const state = {
  root: null,
  canvas: null,
  ctx: null,
  raf: 0,
  running: false,
  loaded: false,
  loadStarted: false,
  visible: false,
  calm: false,
  fallback: false,
  width: 0,
  height: 0,
  dpr: 1,
  tokens: null,
  legState: { proof: "pending", quote: "pending", close: "pending", payout: "pending" },
  resizeObserver: null,
  visibilityObserver: null,
  calmWired: false,
};

// ---------------------------------------------------------------- helpers

function isCalm() {
  if (typeof document === "undefined") return false;
  if (document.documentElement.hasAttribute("data-calm")) return true;
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function sceneAllowed() {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    if (new URLSearchParams(window.location.search).has("scene", "0")) return false;
  } catch (e) {
    // A URL that cannot be parsed is not a reason to block the scene.
  }
  if (isCalm()) return false;
  if (navigator.connection && navigator.connection.saveData) return false;
  const probe = document.createElement("canvas");
  return Boolean(probe.getContext && probe.getContext("2d"));
}

export function setCalm(on) {
  state.calm = Boolean(on);
  if (state.calm) {
    freeze();
    if (state.root && !state.loaded) showStaticFallback(state.root);
  } else if (state.root) {
    if (state.fallback) clearStaticFallback(state.root);
    if (state.loaded) resume();
    else if (!state.loadStarted) startLoadGate();
  }
}

export function setLegStates(legs) {
  if (!legs || typeof legs !== "object") return;
  for (const leg of LEGS) {
    if (typeof legs[leg] === "string") state.legState[leg] = legs[leg];
  }
  // Repaint once so a settled bead shows even while the loop is paused.
  if (state.loaded && !state.running) drawFrame(performance.now());
}

function readTokens() {
  const cs = getComputedStyle(document.documentElement);
  // getPropertyValue returns the token's computed value at runtime; no
  // colour literal is typed in this file. A missing token yields "" and
  // the canvas keeps its previous colour for that stroke.
  const get = (name) => cs.getPropertyValue(name).trim();
  return {
    green: get("--green"),
    blue: get("--blue"),
    amber: get("--amber"),
    ink: get("--ink"),
    ink2: get("--ink2"),
    ink3: get("--ink3"),
    line: get("--line"),
  };
}

function shortHex(value, head, tail) {
  if (typeof value !== "string" || value.length <= head + tail) return value;
  return value.slice(0, head) + "…" + value.slice(-tail);
}

function txUrl(hash) {
  return CHAINS.sepolia.explorer + "/tx/" + hash;
}

// ------------------------------------------------------- static fallback

const RECEIPTS = [
  { label: "Recorded run · close", hash: EVIDENCE.recordedRun.closeTx, block: EVIDENCE.recordedRun.closeBlock },
  { label: "Replacement close", hash: EVIDENCE.replacementClose.closeTx, block: EVIDENCE.replacementClose.closeBlock },
  { label: "Funding", hash: EVIDENCE.recordedRun.fundingTx, block: EVIDENCE.recordedRun.fundingBlock },
  { label: "Registration · agent " + SEPOLIA_AGENT_ID, hash: EVIDENCE.registration.registerTx, block: EVIDENCE.registration.registerBlock },
];

function showStaticFallback(root) {
  if (state.fallback) return;
  state.fallback = true;
  root.classList.add("no-scene");
  // Static gradient built from tokens only (light-first page).
  root.style.background =
    "linear-gradient(155deg, var(--surface) 0%, var(--card) 55%, var(--float) 100%)";
  const row = document.createElement("div");
  row.className = "scene-receipts";
  row.setAttribute("data-scene-fallback", "");
  row.style.display = "flex";
  row.style.flexWrap = "wrap";
  row.style.gap = "8px";
  row.style.alignItems = "center";
  row.style.padding = "12px 16px";
  const caption = document.createElement("span");
  caption.textContent = "Recorded runs — Celo Sepolia";
  caption.style.fontFamily = "var(--sans)";
  caption.style.fontSize = "12px";
  caption.style.color = "var(--ink2)";
  caption.style.marginRight = "4px";
  row.appendChild(caption);
  for (const receipt of RECEIPTS) {
    const pill = document.createElement("a");
    pill.href = txUrl(receipt.hash);
    pill.target = "_blank";
    pill.rel = "noreferrer";
    pill.className = "scene-receipt";
    pill.style.display = "inline-flex";
    pill.style.alignItems = "center";
    pill.style.gap = "6px";
    pill.style.padding = "5px 11px";
    pill.style.borderRadius = "999px";
    pill.style.border = "1px solid var(--line)";
    pill.style.background = "var(--float)";
    pill.style.color = "var(--ink2)";
    pill.style.fontFamily = "var(--mono)";
    pill.style.fontSize = "12px";
    pill.style.textDecoration = "none";
    pill.title = receipt.label + " · block " + receipt.block;
    const dot = document.createElement("span");
    dot.style.width = "8px";
    dot.style.height = "8px";
    dot.style.borderRadius = "50%";
    dot.style.background = "var(--green)";
    dot.style.flexShrink = "0";
    pill.appendChild(dot);
    const text = document.createElement("span");
    text.textContent = receipt.label + " · " + shortHex(receipt.hash, 8, 4);
    pill.appendChild(text);
    row.appendChild(pill);
  }
  root.appendChild(row);
}

function clearStaticFallback(root) {
  const row = root.querySelector("[data-scene-fallback]");
  if (row) row.remove();
  root.classList.remove("no-scene");
  root.style.background = "";
  state.fallback = false;
}

// ------------------------------------------------------------ load gate

function whenIdle(callback) {
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(callback, { timeout: IDLE_TIMEOUT_MS });
  } else {
    window.setTimeout(callback, 50);
  }
}

function startLoadGate() {
  if (state.loadStarted || !state.root) return;
  state.loadStarted = true;
  const begin = () => {
    // Hero visible, then idle, then start. The scene never competes
    // with first paint or the first live read.
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        whenIdle(() => {
          if (!sceneAllowed()) {
            showStaticFallback(state.root);
            state.loadStarted = false;
            return;
          }
          startScene();
        });
      }
    });
    observer.observe(state.root);
  };
  if (document.readyState === "complete") begin();
  else window.addEventListener("load", begin, { once: true });
}

// -------------------------------------------------------------- drawing

function beadX(i) {
  const fractions = state.width <= MOBILE_MAX_WIDTH ? BEAD_X_MOBILE : BEAD_X_DESKTOP;
  return fractions[i] * state.width;
}

function beadY(x) {
  // A gentle curve the beads sit on, low in the card, clear of the
  // headline and the live panel.
  return state.height * 0.74 + Math.sin((x / state.width) * Math.PI * 1.1 - 0.3) * state.height * 0.05;
}

function legColor(leg) {
  const s = state.legState[leg];
  if (s === "settled") return state.tokens.green;
  if (s === "warning") return state.tokens.amber;
  return state.tokens.blue;
}

function drawFrame(now) {
  const { ctx, width: w, height: h, tokens } = state;
  if (!ctx || !w || !h) return;
  ctx.clearRect(0, 0, w, h);

  // Ledger lines: slow-drifting contours in ink tints.
  const phase = now * 0.00006;
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i += 1) {
    const yBase = h * (0.12 + i * 0.11);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y =
        yBase +
        Math.sin(x * 0.004 + phase + i * 0.9) * 6 +
        Math.sin(x * 0.0013 - phase * 0.6 + i) * 4;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = i % 2 === 0 ? 0.09 : 0.05;
    ctx.strokeStyle = tokens.ink;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // The loop path through the four beads.
  const points = LEGS.map((_, i) => ({ x: beadX(i), y: beadY(beadX(i)) }));
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    const midX = (points[i - 1].x + points[i].x) / 2;
    const midY = (points[i - 1].y + points[i].y) / 2;
    ctx.quadraticCurveTo(points[i - 1].x, points[i - 1].y, midX, midY);
  }
  ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = tokens.ink2;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Beads. A slow shimmer travels proof -> quote -> close -> payout;
  // a bead confirmed settled holds green, a failed read holds amber.
  const pulse = ((now % SHIMMER_MS) / SHIMMER_MS) * (LEGS.length + 1) - 0.5;
  for (let i = 0; i < LEGS.length; i += 1) {
    const leg = LEGS[i];
    const { x, y } = points[i];
    const settled = state.legState[leg] === "settled";
    const warned = state.legState[leg] === "warning";
    const shimmer = settled || warned ? 0 : Math.max(0, 1 - Math.abs(pulse - i) * 1.6);
    const color = legColor(leg);
    // Glow.
    ctx.beginPath();
    ctx.arc(x, y, 13 + shimmer * 9, 0, Math.PI * 2);
    ctx.globalAlpha = settled ? 0.16 : 0.07 + shimmer * 0.22;
    ctx.fillStyle = color;
    ctx.fill();
    // Core.
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.globalAlpha = settled ? 1 : 0.55 + shimmer * 0.45;
    ctx.fillStyle = color;
    ctx.fill();
    // Ring.
    ctx.beginPath();
    ctx.arc(x, y, 8.5, 0, Math.PI * 2);
    ctx.globalAlpha = settled ? 0.5 : 0.25 + shimmer * 0.4;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// -------------------------------------------------------------- lifecycle

function resize() {
  if (!state.canvas || !state.root) return;
  const rect = state.root.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  state.dpr =
    window.innerWidth <= MOBILE_MAX_WIDTH
      ? 1
      : Math.min(window.devicePixelRatio || 1, DPR_CAP);
  state.width = w;
  state.height = h;
  state.canvas.width = Math.round(w * state.dpr);
  state.canvas.height = Math.round(h * state.dpr);
  state.canvas.style.width = w + "px";
  state.canvas.style.height = h + "px";
  state.ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  if (state.loaded) drawFrame(performance.now());
}

function loop(now) {
  if (!state.running) return;
  drawFrame(now);
  state.raf = requestAnimationFrame(loop);
}

function resume() {
  if (!state.loaded || state.running || state.calm || !state.visible) return;
  state.running = true;
  state.raf = requestAnimationFrame(loop);
}

function freeze() {
  state.running = false;
  if (state.raf) cancelAnimationFrame(state.raf);
  state.raf = 0;
  // The last frame stays on the canvas: nothing is cleared.
}

function startScene() {
  const root = state.root;
  if (!root || state.loaded) return;
  state.tokens = readTokens();
  const canvas = document.createElement("canvas");
  canvas.className = "hero-scene-canvas";
  canvas.setAttribute("aria-hidden", "true");
  // Faded until the first frame places, over --tide.
  canvas.style.opacity = "0";
  canvas.style.transition = "opacity var(--tide) var(--foam-ease)";
  canvas.style.display = "block";
  root.appendChild(canvas);
  state.canvas = canvas;
  state.ctx = canvas.getContext("2d");
  if (!state.ctx) {
    canvas.remove();
    state.canvas = null;
    showStaticFallback(root);
    return;
  }
  state.resizeObserver = new ResizeObserver(resize);
  state.resizeObserver.observe(root);
  resize();
  state.visibilityObserver = new IntersectionObserver(
    (entries) => {
      state.visible = entries.some((entry) => entry.isIntersecting);
      if (state.visible) resume();
      else freeze();
    },
    { rootMargin: "0px" },
  );
  state.visibilityObserver.observe(root);
  state.loaded = true;
  state.loadStarted = false;
  // First frame, then fade in.
  drawFrame(performance.now());
  requestAnimationFrame(() => {
    canvas.style.opacity = "1";
    root.classList.add("scene-on");
  });
  // The visibility observer fires on observe and starts the loop.
}

function wireCalm() {
  if (state.calmWired) return;
  state.calmWired = true;
  state.calm = isCalm();
  // Canonical channel: motion.js onCalmChange. A missing module is not
  // an error — the watchers below cover the same source of truth.
  import("./motion.js")
    .then((motion) => {
      if (motion && typeof motion.onCalmChange === "function") {
        motion.onCalmChange((calm) => setCalm(calm));
      }
    })
    .catch(() => {});
  // Watch the source of truth directly: boot.js and the toggle set
  // data-calm on <html>.
  const observer = new MutationObserver(() => setCalm(isCalm()));
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-calm"],
  });
  if (typeof window.matchMedia === "function") {
    window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => setCalm(isCalm()));
  }
  // Live-leg states from live.js (decoupled: a CustomEvent, no import).
  window.addEventListener("live-legs", (event) => {
    if (event && event.detail && event.detail.legs) setLegStates(event.detail.legs);
  });
}

export function initScene(rootEl) {
  if (!rootEl) return false;
  state.root = rootEl;
  wireCalm();
  state.calm = isCalm();
  if (!sceneAllowed()) {
    showStaticFallback(rootEl);
    return false;
  }
  startLoadGate();
  return true;
}
