// live.js — live Celo mainnet reads + the live panel + the proof strip.
//
// One refresh cycle reads the recorded mainnet run back from the chain
// and renders it into `#live-panel` (the white floating card) and
// `#proof-strip` (the recorded-run strip). Every figure is either a
// recorded fact from ui/shared/config.js or a live RPC read; nothing is
// invented. Chain values reach the DOM via textContent only.
//
// The read batch (one refresh cycle, against CHAINS.mainnet.rpc):
//   eth_getCode  verifier          -> the Groth16 verifier is deployed
//   eth_getCode  settlement        -> InvoiceCloseCelo is deployed
//   eth_call     currentDelegate() -> the delegate the settlement reads
//   eth_call     financed(runTag)  -> the recorded run's tag is consumed
//   eth_call     usedQuote(runNonce) -> the recorded run's nonce is used
//   eth_call     balanceOf(settlement) on cNGN and on USDT
//   eth_call     balanceOf(recipient) on cNGN, at the close block
// The recipient read is pinned to the close block, not latest: the
// recipient has since spent the payout, so a latest read would sit
// pending forever on a settled run. The close-block balance is the
// fact the leg verifies — the payout landed in the recorded close.
// The run tag / nonce are the mainnet run's
// (verification/mainnet-close.json); they live in config.js as
// MAINNET_EVIDENCE.close.tag / .nonce. Selectors below were verified
// with viem's toFunctionSelector against the contract ABI
// (src/contracts/InvoiceCloseCelo.sol; balanceOf is the ERC-20 selector).
//
// RPC constraint carried over from the Sepolia build (2026-12-07): the
// drpc.org free plan rejects JSON-RPC batches of more than 3 requests
// ("Batch of more than 3 requests are not allowed on free plan", code
// 31). The eight calls are therefore sent as three parallel batches of
// <= 3 (3 + 3 + 2) in one refresh cycle. Forno has not been seen to
// reject larger batches, but the cap stays until it proves otherwise.
//
// Timing: refresh every 30 s, 12 s timeout per cycle. No polling while
// document.hidden; a tab that becomes visible re-reads if the last read
// is over 30 s old.
//
// Failure behaviour (design system: "unknown is never healthy"): a
// failed read shows Unverified — dashed-ring pill, no glow — never OK,
// and the overall status is the worst leg (ok < pending < warning <
// unknown). The freshness line names the reads that did not answer.
// A leg stays pending (blue diamond) until its read-back confirms it;
// motion only advances on an observed fact.
//
// Leg mapping (observed facts only):
//   proof   settled when the verifier has code; warning when it has none
//   quote   settled when usedQuote(runNonce) is true
//   close   settled when financed(runTag) is true
//   payout  settled when the recipient's cNGN balance at the close
//           block is >= the recorded advance (1,463,719,612 raw).
//           The recipient gained exactly the advance, so the live
//           balance at that block is shown next to the recorded
//           advance figure, not in place of it.
// After each refresh this module dispatches
//   `window.dispatchEvent(new CustomEvent("live-legs",
//     { detail: { legs: { proof, quote, close, payout } } }))`
// so the scene (scene.js) can light its beads from observed facts.
// The scene never invents state; with no live data it shows only its
// ambient waiting shimmer.
//
// Mount points are created by the landing page (ui/landing/index.html):
// `#live-panel` and `#proof-strip`. initLive() is safe to call before
// they exist: it watches for them and mounts when they land.

import {
  CHAINS,
  CONTRACTS,
  EVIDENCE,
  MAINNET_AGENT_ID,
  MAINNET_EVIDENCE,
  WALLETS,
} from "./config.js";

// Recorded mainnet run — verification/mainnet-close.json. The tag and
// nonce live in config.js as MAINNET_EVIDENCE.close.tag / .nonce.
const RUN_TAG = BigInt(MAINNET_EVIDENCE.close.tag);
const RUN_NONCE = BigInt(MAINNET_EVIDENCE.close.nonce);
// The close block, as hex, for the pinned recipient-balance read.
const CLOSE_BLOCK = MAINNET_EVIDENCE.close.closeBlock;
const CLOSE_BLOCK_HEX = "0x" + CLOSE_BLOCK.toString(16);

const RPC_URL = CHAINS.mainnet.rpc;
const EXPLORER = CHAINS.mainnet.explorer;
const SEPOLIA_EXPLORER = CHAINS.sepolia.explorer;
const VERIFIER = CONTRACTS.mainnet.verifier;
const SETTLEMENT = CONTRACTS.mainnet.settlement;
const CNGN = CONTRACTS.mainnet.cngn;
const USDT = CONTRACTS.mainnet.usdt;
const RECIPIENT = WALLETS.recipient;
const ADVANCE_RAW = BigInt(MAINNET_EVIDENCE.close.advanceRaw);
const CNGN_DECIMALS = 6;

const REFRESH_MS = 30000;
const TIMEOUT_MS = 12000;
const BATCH_MAX = 3; // drpc.org free plan: at most 3 requests per batch

// Function selectors (verified with viem toFunctionSelector).
const SEL_CURRENT_DELEGATE = "0x1e59f7eb"; // currentDelegate()
const SEL_FINANCED = "0x53113723"; // financed(uint256)
const SEL_USED_QUOTE = "0x3651c617"; // usedQuote(uint256)
const SEL_BALANCE_OF = "0x70a08231"; // balanceOf(address)

const READ_LABELS = {
  verifierCode: "verifier code",
  settlementCode: "settlement code",
  currentDelegate: "currentDelegate()",
  financed: "financed(tag)",
  usedQuote: "usedQuote(nonce)",
  settlementCngn: "settlement cNGN",
  settlementUsdt: "settlement USDT",
  recipientCngn: "recipient cNGN",
};

// Worst-first ranking: overall status is the worst leg.
const RANK = { settled: 0, pending: 1, warning: 2, unknown: 3 };
const WORD = { settled: "Settled", pending: "Pending", warning: "Warning", unknown: "Unverified" };

const state = {
  mounted: false,
  timer: 0,
  agoTimer: 0,
  lastAt: 0,
  lastResult: null,
  panel: null,
  strip: null,
  els: null,
};

// ------------------------------------------------------------ RPC batch

function pad32(value) {
  return value.toString(16).padStart(64, "0");
}

function addressArg(address) {
  return "0".repeat(24) + address.slice(2).toLowerCase();
}

function rpcCalls() {
  return [
    { key: "verifierCode", method: "eth_getCode", params: [VERIFIER, "latest"] },
    { key: "settlementCode", method: "eth_getCode", params: [SETTLEMENT, "latest"] },
    { key: "currentDelegate", method: "eth_call", params: [{ to: SETTLEMENT, data: SEL_CURRENT_DELEGATE }, "latest"] },
    { key: "financed", method: "eth_call", params: [{ to: SETTLEMENT, data: SEL_FINANCED + pad32(RUN_TAG) }, "latest"] },
    { key: "usedQuote", method: "eth_call", params: [{ to: SETTLEMENT, data: SEL_USED_QUOTE + pad32(RUN_NONCE) }, "latest"] },
    { key: "settlementCngn", method: "eth_call", params: [{ to: CNGN, data: SEL_BALANCE_OF + addressArg(SETTLEMENT) }, "latest"] },
    { key: "settlementUsdt", method: "eth_call", params: [{ to: USDT, data: SEL_BALANCE_OF + addressArg(SETTLEMENT) }, "latest"] },
    { key: "recipientCngn", method: "eth_call", params: [{ to: CNGN, data: SEL_BALANCE_OF + addressArg(RECIPIENT) }, CLOSE_BLOCK_HEX] },
  ];
}

async function rpcBatch(calls, signal) {
  const values = {};
  const errors = {};
  const chunks = [];
  for (let i = 0; i < calls.length; i += BATCH_MAX) chunks.push(calls.slice(i, i + BATCH_MAX));
  const responses = await Promise.all(
    chunks.map((chunk) =>
      fetch(RPC_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          chunk.map((call, i) => ({
            jsonrpc: "2.0",
            id: i + 1,
            method: call.method,
            params: call.params,
          })),
        ),
        signal,
      })
        .then((res) => res.json())
        .then((out) => ({ chunk, out }))
        .catch((err) => ({ chunk, error: err })),
    ),
  );
  for (const { chunk, out, error } of responses) {
    if (error || !Array.isArray(out)) {
      for (const call of chunk) errors[call.key] = error || new Error("bad batch response");
      continue;
    }
    for (const item of out) {
      const call = chunk[(item.id || 1) - 1];
      if (!call) continue;
      if (item.error) errors[call.key] = new Error(item.error.message || "rpc error");
      else values[call.key] = item.result;
    }
  }
  return { values, errors };
}

// ------------------------------------------------------------ decoding

function hasCode(value) {
  return typeof value === "string" && value !== "0x" && value.length > 2;
}

function decodeAddress(value) {
  if (typeof value !== "string" || value.length < 42) return null;
  return "0x" + value.slice(-40);
}

function decodeBool(value) {
  try {
    return BigInt(value) !== 0n;
  } catch (e) {
    return false;
  }
}

function decodeUint(value) {
  try {
    return BigInt(value);
  } catch (e) {
    return null;
  }
}

// ------------------------------------------------------------ leg state

function deriveLegs(values, errors) {
  const legs = {};
  legs.proof = errors.verifierCode
    ? "unknown"
    : hasCode(values.verifierCode)
      ? "settled"
      : "warning";
  legs.quote = errors.usedQuote ? "unknown" : decodeBool(values.usedQuote) ? "settled" : "pending";
  legs.close = errors.financed ? "unknown" : decodeBool(values.financed) ? "settled" : "pending";
  const recipient = errors.recipientCngn ? null : decodeUint(values.recipientCngn);
  legs.payout =
    recipient === null ? "unknown" : recipient >= ADVANCE_RAW ? "settled" : "pending";
  return legs;
}

function overallStatus(legs) {
  let worst = "settled";
  for (const leg of ["proof", "quote", "close", "payout"]) {
    if (RANK[legs[leg]] > RANK[worst]) worst = legs[leg];
  }
  return worst;
}

// ------------------------------------------------------------ DOM bits

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function shortHex(value, head, tail) {
  if (typeof value !== "string" || value.length <= head + tail) return value;
  return value.slice(0, head) + "…" + value.slice(-tail);
}

// Short decimal (the quote nonce is 77 digits; the full number would
// overflow the panel — see the quote note, which prints this).
function shortNum(value, head, tail) {
  const s = String(value);
  if (s.length <= head + tail) return s;
  return s.slice(0, head) + "…" + s.slice(-tail);
}

function explorerTx(hash) {
  return EXPLORER + "/tx/" + hash;
}

function explorerAddress(address) {
  return EXPLORER + "/address/" + address;
}

function link(href, text, title) {
  const a = el("a", "live-link", text);
  a.href = href;
  a.target = "_blank";
  a.rel = "noreferrer";
  if (title) a.title = title;
  a.style.fontFamily = "var(--mono)";
  a.style.color = "var(--ink2)";
  return a;
}

function formatCngn(raw) {
  if (raw === null || raw === undefined) return null;
  const value = Number(raw) / 10 ** CNGN_DECIMALS;
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function makePill(status) {
  // Status is never colour alone: a shaped dot plus a word.
  // circle = settled, diamond = pending, triangle = warning,
  // dashed ring = unknown (Unverified, no glow).
  const pill = el("span", "live-pill live-pill-" + status);
  pill.style.display = "inline-flex";
  pill.style.alignItems = "center";
  pill.style.gap = "6px";
  pill.style.padding = "3px 10px 3px 8px";
  pill.style.borderRadius = "999px";
  pill.style.border = "1px solid var(--line)";
  pill.style.background = "var(--surface)";
  pill.style.fontSize = "12px";
  pill.style.lineHeight = "1.4";
  pill.style.color = "var(--ink)";
  pill.style.whiteSpace = "nowrap";
  const dot = el("span", "live-dot live-dot-" + status);
  dot.style.width = "8px";
  dot.style.height = "8px";
  dot.style.flexShrink = "0";
  if (status === "settled") {
    dot.style.borderRadius = "50%";
    dot.style.background = "var(--green)";
  } else if (status === "pending") {
    dot.style.background = "var(--blue)";
    dot.style.transform = "rotate(45deg)";
    dot.style.borderRadius = "1px";
  } else if (status === "warning") {
    dot.style.background = "var(--amber)";
    dot.style.clipPath = "polygon(50% 0, 100% 100%, 0 100%)";
  } else {
    dot.style.borderRadius = "50%";
    dot.style.border = "1.5px dashed var(--ink3)";
    dot.style.background = "transparent";
  }
  pill.appendChild(dot);
  pill.appendChild(el("span", "live-pill-word", WORD[status]));
  return pill;
}

function setPill(pill, status) {
  const next = makePill(status);
  pill.replaceWith(next);
  return next;
}

// ------------------------------------------------------------ live panel

const LEG_META = [
  { key: "proof", name: "Proof" },
  { key: "quote", name: "Quote" },
  { key: "close", name: "Close" },
  { key: "payout", name: "Payout" },
];

function buildPanel(root) {
  const card = el("section", "live-card");
  card.setAttribute("aria-label", "Live proof — Celo mainnet");
  card.style.background = "var(--float)";
  card.style.border = "1px solid var(--line)";
  card.style.borderRadius = "24px";
  card.style.boxShadow = "var(--shadow-lg)";
  card.style.padding = "18px 20px";
  card.style.color = "var(--ink)";

  const head = el("div", "live-head");
  head.style.display = "flex";
  head.style.alignItems = "center";
  head.style.justifyContent = "space-between";
  head.style.gap = "12px";
  const title = el("h2", "live-title", "Live proof — Celo mainnet");
  title.style.fontFamily = "var(--sans)";
  title.style.fontSize = "16px";
  title.style.fontWeight = "500";
  title.style.margin = "0";
  head.appendChild(title);
  const overall = makePill("pending");
  overall.querySelector(".live-pill-word").textContent = "Reading";
  head.appendChild(overall);
  card.appendChild(head);

  const legsList = el("ul", "live-legs");
  legsList.style.listStyle = "none";
  legsList.style.margin = "14px 0 0";
  legsList.style.padding = "0";
  legsList.style.display = "grid";
  legsList.style.gap = "8px";
  const legEls = {};
  for (const meta of LEG_META) {
    const row = el("li", "live-leg");
    row.style.display = "flex";
    row.style.alignItems = "center";
    row.style.justifyContent = "space-between";
    row.style.gap = "10px";
    const name = el("span", "live-leg-name", meta.name);
    name.style.fontSize = "13px";
    name.style.color = "var(--ink2)";
    row.appendChild(name);
    const right = el("span", "live-leg-right");
    right.style.display = "inline-flex";
    right.style.alignItems = "center";
    right.style.gap = "8px";
    const pill = makePill("pending");
    pill.querySelector(".live-pill-word").textContent = "Reading";
    right.appendChild(pill);
    const note = el("span", "live-leg-note", "");
    note.style.fontSize = "12px";
    note.style.color = "var(--ink3)";
    note.style.textAlign = "right";
    note.style.overflowWrap = "anywhere";
    right.appendChild(note);
    row.appendChild(right);
    legsList.appendChild(row);
    legEls[meta.key] = { row, pill, note, right };
  }
  card.appendChild(legsList);

  const figures = el("div", "live-figures");
  figures.style.marginTop = "14px";
  figures.style.paddingTop = "12px";
  figures.style.borderTop = "1px solid var(--line)";
  figures.style.display = "grid";
  figures.style.gap = "6px";
  figures.style.fontSize = "13px";
  const recordedLabel = el("div", "live-recorded-label", MAINNET_EVIDENCE.close.label);
  recordedLabel.style.fontSize = "12px";
  recordedLabel.style.color = "var(--ink3)";
  figures.appendChild(recordedLabel);
  const advanceRow = el("div", "live-figure");
  advanceRow.appendChild(el("span", "live-figure-key", "Advance  "));
  const advanceValue = el("strong", "live-figure-value", MAINNET_EVIDENCE.close.advanceDisplay);
  advanceValue.style.fontFamily = "var(--mono)";
  advanceValue.style.fontWeight = "500";
  advanceRow.appendChild(advanceValue);
  figures.appendChild(advanceRow);
  const closeRow = el("div", "live-figure");
  closeRow.appendChild(el("span", "live-figure-key", "Close  "));
  closeRow.appendChild(
    link(explorerTx(MAINNET_EVIDENCE.close.closeTx), shortHex(MAINNET_EVIDENCE.close.closeTx, 8, 4), "Close tx " + MAINNET_EVIDENCE.close.closeTx),
  );
  closeRow.appendChild(el("span", "live-figure-key", "  · block "));
  closeRow.appendChild(el("span", "live-figure-block", String(MAINNET_EVIDENCE.close.closeBlock)));
  figures.appendChild(closeRow);
  const fundingRow = el("div", "live-figure");
  fundingRow.appendChild(el("span", "live-figure-key", "Funding  "));
  fundingRow.appendChild(
    link(explorerTx(MAINNET_EVIDENCE.close.fundTx), shortHex(MAINNET_EVIDENCE.close.fundTx, 8, 4), "Funding tx " + MAINNET_EVIDENCE.close.fundTx),
  );
  fundingRow.appendChild(el("span", "live-figure-key", "  · block "));
  fundingRow.appendChild(el("span", "live-figure-block", String(MAINNET_EVIDENCE.close.fundBlock)));
  figures.appendChild(fundingRow);
  card.appendChild(figures);

  const fresh = el("p", "live-fresh", "Reading Celo mainnet…");
  fresh.style.margin = "12px 0 0";
  fresh.style.fontSize = "12px";
  fresh.style.color = "var(--ink3)";
  card.appendChild(fresh);

  root.appendChild(card);
  return { card, overall, legEls, fresh };
}

function renderPanel(result) {
  const { values, errors, legs } = result;
  const { legEls, fresh } = state.els;
  const failed = Object.keys(errors);

  state.els.overall = setPill(state.els.overall, overallStatus(legs));

  const delegate = errors.currentDelegate ? null : decodeAddress(values.currentDelegate);
  const recipient = errors.recipientCngn ? null : decodeUint(values.recipientCngn);
  const settlementCngn = errors.settlementCngn ? null : decodeUint(values.settlementCngn);
  const settlementUsdt = errors.settlementUsdt ? null : decodeUint(values.settlementUsdt);

  const notes = {
    proof:
      legs.proof === "settled"
        ? "Verifier on-chain · " + shortHex(VERIFIER, 8, 4)
        : legs.proof === "warning"
          ? "Verifier has no code"
          : "Read failed — retrying",
    quote:
      legs.quote === "settled"
        ? "Quote consumed · nonce " + shortNum(RUN_NONCE, 8, 4)
        : legs.quote === "pending"
          ? "Quote not yet consumed"
          : "Read failed — retrying",
    close:
      legs.close === "settled"
        ? "Financed · tag consumed"
        : legs.close === "pending"
          ? "Not yet financed"
          : "Read failed — retrying",
    payout:
      legs.payout === "settled"
        ? "Recipient held " + formatCngn(recipient) + " cNGN at close block " + CLOSE_BLOCK
        : legs.payout === "pending"
          ? "Recipient held " + (recipient === null ? "—" : formatCngn(recipient) + " cNGN") + " at close block " + CLOSE_BLOCK
          : "Read failed — retrying",
  };
  for (const meta of LEG_META) {
    const slot = legEls[meta.key];
    slot.pill = setPill(slot.pill, legs[meta.key]);
    slot.note.textContent = notes[meta.key];
  }

  // Freshness names what answered and what did not.
  const time = new Date(state.lastAt).toLocaleTimeString("en-GB", { hour12: false });
  let freshText;
  if (failed.length === 0) {
    freshText = "Live · Celo mainnet via " + new URL(RPC_URL).host + " · updated " + time;
    if (settlementCngn !== null && settlementUsdt !== null) {
      freshText += " · settlement holds " + formatCngn(settlementCngn) + " cNGN / " + formatCngn(settlementUsdt) + " USDT";
    }
    if (delegate) {
      freshText += " · delegate " + shortHex(delegate, 8, 4);
    }
  } else if (failed.length >= Object.keys(READ_LABELS).length) {
    freshText = "Unverified — Celo mainnet RPC did not answer · last read " + (state.lastAt ? time : "never");
  } else {
    freshText =
      "Unverified — " +
      failed.map((key) => READ_LABELS[key]).join(", ") +
      " did not answer · last good read " +
      time;
  }
  fresh.textContent = freshText;
  fresh.dataset.base = freshText;
  fresh.dataset.at = String(state.lastAt);
}

function tickAgo() {
  if (!state.els || !state.lastAt) return;
  const fresh = state.els.fresh;
  const base = fresh.dataset.base;
  if (!base || base.startsWith("Unverified")) return;
  const seconds = Math.max(0, Math.round((Date.now() - state.lastAt) / 1000));
  fresh.textContent = base + " (" + seconds + "s ago)";
}

// ------------------------------------------------------------ proof strip

function buildStrip(root) {
  const strip = el("div", "proof-strip-inner");
  strip.style.display = "flex";
  strip.style.flexWrap = "wrap";
  strip.style.alignItems = "center";
  strip.style.gap = "8px 16px";
  strip.style.fontSize = "13px";
  strip.style.color = "var(--ink2)";

  const items = [
    { label: "Agent", value: String(MAINNET_AGENT_ID), href: null },
    { label: "Verifier", value: shortHex(VERIFIER, 8, 4), href: explorerAddress(VERIFIER), title: VERIFIER },
    { label: "Settlement", value: shortHex(SETTLEMENT, 8, 4), href: explorerAddress(SETTLEMENT), title: SETTLEMENT },
    { label: "Close", value: shortHex(MAINNET_EVIDENCE.close.closeTx, 8, 4), href: explorerTx(MAINNET_EVIDENCE.close.closeTx), title: MAINNET_EVIDENCE.close.closeTx },
    { label: "Funding", value: shortHex(MAINNET_EVIDENCE.close.fundTx, 8, 4), href: explorerTx(MAINNET_EVIDENCE.close.fundTx), title: MAINNET_EVIDENCE.close.fundTx },
    { label: "Rehearsal", value: shortHex(EVIDENCE.recordedRun.closeTx, 8, 4), href: SEPOLIA_EXPLORER + "/tx/" + EVIDENCE.recordedRun.closeTx, title: "Rehearsal close — Celo Sepolia " + EVIDENCE.recordedRun.closeTx },
  ];
  for (const item of items) {
    const cell = el("span", "proof-strip-item");
    cell.appendChild(el("span", "proof-strip-key", item.label + " "));
    if (item.href) cell.appendChild(link(item.href, item.value, item.title));
    else {
      const value = el("span", "proof-strip-value", item.value);
      value.style.fontFamily = "var(--mono)";
      cell.appendChild(value);
    }
    strip.appendChild(cell);
  }
  const label = el("span", "proof-strip-label", "Recorded — Celo mainnet");
  label.style.padding = "3px 10px";
  label.style.borderRadius = "999px";
  label.style.border = "1px dashed var(--ink3)";
  label.style.fontSize = "12px";
  label.style.color = "var(--ink2)";
  strip.appendChild(label);
  // Inside the section's .wrap, so the strip sits in the page column
  // with every other section (D9: appending to the section itself
  // left it full-bleed, its first item clipped at the viewport edge).
  const wrap = root.querySelector(".wrap");
  (wrap || root).appendChild(strip);
}

// ------------------------------------------------------------ refresh

export async function refreshLive() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  let result;
  try {
    const { values, errors } = await rpcBatch(rpcCalls(), controller.signal);
    const legs = deriveLegs(values, errors);
    result = { values, errors, legs, at: Date.now() };
  } catch (err) {
    const errors = {};
    for (const call of rpcCalls()) errors[call.key] = err;
    result = { values: {}, errors, legs: deriveLegs({}, errors), at: Date.now() };
  } finally {
    window.clearTimeout(timeout);
  }
  state.lastAt = result.at;
  state.lastResult = result;
  if (state.els) renderPanel(result);
  window.dispatchEvent(
    new CustomEvent("live-legs", { detail: { legs: result.legs } }),
  );
  return result;
}

function startPolling() {
  if (state.timer) return;
  state.timer = window.setInterval(() => {
    if (!document.hidden) refreshLive();
  }, REFRESH_MS);
  state.agoTimer = window.setInterval(tickAgo, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - state.lastAt > REFRESH_MS) refreshLive();
  });
}

function mount() {
  const panelRoot = document.getElementById("live-panel");
  const stripRoot = document.getElementById("proof-strip");
  if (!panelRoot && !stripRoot) return false;
  if (panelRoot && !state.els) state.els = buildPanel(panelRoot);
  if (stripRoot && !state.strip) {
    state.strip = true;
    buildStrip(stripRoot);
  }
  state.mounted = true;
  return true;
}

export function initLive() {
  if (mount()) {
    refreshLive();
    startPolling();
    return true;
  }
  // Mount points do not exist yet (the landing page lands separately):
  // watch for them and mount when they appear.
  const observer = new MutationObserver(() => {
    if (mount()) {
      observer.disconnect();
      refreshLive();
      startPolling();
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  return false;
}

// Note for the setup owner: the recorded run's tag and nonce now live
// in config.js (MAINNET_EVIDENCE.close.tag / .nonce, from
// verification/mainnet-close.json), so live.js need not carry them.
// The landing page's CSP must list the mainnet RPC origin in
// connect-src: https://forno.celo.org (see wrackline-design-system,
// references/pages.md — a new RPC origin means a new connect-src entry,
// in the same change as the page that reads it).
