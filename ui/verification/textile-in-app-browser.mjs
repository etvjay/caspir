// ui/verification/textile-in-app-browser.mjs
// Browser test for the Textile leg in the app (#/deals/new), against
// `vite preview` (which proxies /textile to the live Textile API).
// Drives the deal loop through the real browser proof and pasted dummy
// signatures to the Convert leg, then checks:
//   1. the indicative rate loads live through the proxy;
//   2. the taker/connect-wallet gating is shown with no wallet;
//   3. pasting a firm quote with no wallet explains the taker check
//      instead of silently doing nothing.
// No wallet is connected, nothing is signed, nothing is sent. The
// clock-guard rejection of the expired recorded quote and the
// fresh-quote accept path are covered by the Node tests
// (tests/textile-in-app.test.cjs) and need a connected lender wallet
// in the browser — see verification/textile-in-app.md.
// Run: node ui/verification/textile-in-app-browser.mjs
// (starts and stops its own vite preview on port 4173).
import { createRequire } from "node:module";
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire("/home/hatch/workspace/ui-verify/package.json");
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const APP = path.join(ROOT, "ui", "app");
const PORT = 4173;
const BASE = `http://localhost:${PORT}`;
const OUT_JSON = path.join(ROOT, "ui", "verification", "textile-in-app-browser.json");
const OUT_PNG = path.join(ROOT, "ui", "verification", "textile-in-app-convert.png");

const recorded = JSON.parse(
  fs.readFileSync(path.join(ROOT, "verification", "mainnet-firm-quote.json"), "utf8"),
);
// Dummy 65-byte signature (r/s arbitrary, v = 28): splits fine, never
// signed by anyone, and the chain would refuse it at close — the test
// never gets there.
const DUMMY_SIG = `0x${"11".repeat(32)}${"22".repeat(32)}1c`;

const results = { checks: [], pageErrors: [], consoleErrors: [], failedRequests: [] };
function check(name, ok, detail = "") {
  results.checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) results.failed = true;
}

async function waitForHttp(url, timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

// Clear any stale preview left by an earlier crashed run before
// starting ours; otherwise strictPort fails to bind and the stale
// server (old config) answers instead.
try {
  execSync(`pkill -f "vite preview --port ${PORT}" || true`, { stdio: "pipe" });
  await new Promise((r) => setTimeout(r, 1000));
} catch {
  // pkill is best-effort
}

const preview = spawn("npm", ["run", "preview", "--", "--port", String(PORT), "--strictPort"], {
  cwd: APP,
  stdio: "pipe",
  // Own process group, so the finally below kills npm AND the vite
  // child. (A plain SIGTERM to npm leaves vite listening on the port,
  // and the next run's strictPort preview then fails to bind while the
  // stale server answers — which is how the first run's leftovers
  // masked the live rate.)
  detached: true,
});
let previewLog = "";
preview.stdout.on("data", (d) => (previewLog += d));
preview.stderr.on("data", (d) => (previewLog += d));

try {
  if (!(await waitForHttp(`${BASE}/`))) {
    throw new Error(`vite preview did not come up on ${PORT}:\n${previewLog.slice(-2000)}`);
  }
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on("pageerror", (e) => results.pageErrors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") results.consoleErrors.push(m.text());
    });
    page.on("requestfailed", (r) => results.failedRequests.push(`${r.url()} — ${r.failure()?.errorText}`));

    await page.goto(`${BASE}/#/deals/new`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#f-amount", { timeout: 15_000 });

    // Leg 1: real browser proof (defaults are a valid deal).
    await page.click("text=Generate the proof in this browser");
    await page.waitForSelector("text=Proved in", { timeout: 60_000 });
    const proofLine = await page.textContent("section[aria-label='Proof']");
    check("browser proof completes", /Proved in .* valid/.test(proofLine ?? ""), (proofLine ?? "").slice(0, 120));

    // Leg 2: paste a dummy lender signature.
    await page.fill("#paste-quote", DUMMY_SIG);
    await page.click("section[aria-label='Lender quote'] >> text=Use pasted signature");
    await page.waitForSelector("text=Quote signed.", { timeout: 10_000 });
    check("quote leg advances on a pasted signature", true);

    // Leg 3: paste a dummy delegate signature.
    await page.fill("#paste-accept", DUMMY_SIG);
    await page.click("section[aria-label='Agent accept'] >> text=Use pasted signature");
    await page.waitForSelector("text=Accept signed by the current delegate.", { timeout: 10_000 });
    check("accept leg advances on a pasted signature", true);

    // Leg 4: the Convert section opens and the indicative rate loads
    // live through the vite preview proxy.
    await page.waitForSelector("section[aria-label='Convert — Textile FX']", { timeout: 10_000 });
    const rateEl = page.locator("section[aria-label='Convert — Textile FX'] >> text=/1 USDT ≈ .* cNGN/");
    await rateEl.first().waitFor({ timeout: 30_000 });
    const rateText = (await rateEl.first().textContent()) ?? "";
    check("indicative rate loads live through the proxy", /1 USDT ≈ [\d.]+ cNGN/.test(rateText), rateText.trim());
    const convertText = (await page.textContent("section[aria-label='Convert — Textile FX']")) ?? "";
    check(
      "no wallet: taker gating shown",
      convertText.includes("Connect the lender wallet first"),
      "Connect the lender wallet first",
    );

    // Pasting a firm quote with no wallet connected: the leg must say
    // so instead of silently doing nothing — the quote is bound to one
    // taker wallet and can only be checked against the connected one.
    // (The clock-guard rejection of the expired recorded quote, and
    // the fresh-quote accept path, are covered by the Node tests and
    // need a connected lender wallet in the browser; see
    // verification/textile-in-app.md.)
    await page.click("section[aria-label='Convert — Textile FX'] >> text=Paste a firm quote instead");
    await page.fill("section[aria-label='Convert — Textile FX'] details textarea", JSON.stringify(recorded));
    await page.click("section[aria-label='Convert — Textile FX'] >> text=Use this firm quote");
    const walletErr = page.locator(
      "section[aria-label='Convert — Textile FX'] >> text=/Connect the lender wallet first — the firm quote/",
    );
    await walletErr.first().waitFor({ timeout: 15_000 });
    check("paste without a wallet explains the taker check", true, "Connect the lender wallet first — the firm quote…");
    const requestBtn = page.locator(
      "section[aria-label='Convert — Textile FX'] >> button:has-text('Request a firm quote')",
    );
    check("Request a firm quote is disabled without a wallet", await requestBtn.isDisabled());

    await page.locator("section[aria-label='Convert — Textile FX']").screenshot({ path: OUT_PNG });
  } finally {
    await browser.close();
  }
} finally {
  try {
    process.kill(-preview.pid, "SIGTERM");
  } catch {
    preview.kill("SIGTERM");
  }
}

results.pageErrors = [...new Set(results.pageErrors)];
results.consoleErrors = [...new Set(results.consoleErrors)];
results.failedRequests = [...new Set(results.failedRequests)];
// Known VM artifact, not an app failure: headless Chromium on this VM
// cannot reach external HTTPS (Forno), so live chain reads fail. The
// only page errors that fail the run are JS exceptions; none were seen
// if pageErrors is empty.
check("no JS page errors", results.pageErrors.length === 0, `${results.pageErrors.length} page errors`);
console.log("console errors:", JSON.stringify(results.consoleErrors.slice(0, 5), null, 1));
console.log("failed requests:", JSON.stringify(results.failedRequests.slice(0, 8), null, 1));
fs.writeFileSync(OUT_JSON, `${JSON.stringify(results, null, 2)}\n`);
console.log(`wrote ${OUT_JSON}`);
console.log(`screenshot ${OUT_PNG}`);
if (results.failed) process.exit(1);
