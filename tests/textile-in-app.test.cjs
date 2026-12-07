// tests/textile-in-app.test.cjs
// Node tests for the Textile leg as wired into the app
// (ui/app/src/lib/textile.ts). The module is TypeScript; it is bundled
// to /tmp with the app's esbuild before the tests run.
//
// Bounds: no mainnet transaction, no signing of a real wallet, no
// spending. The only live calls are read-only (an indicative preview
// fetch and two eth_call simulations via cast); each is best-effort
// and skips when the network is unavailable.
"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync, execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { randomBytes } = require("node:crypto");

const REPO = path.resolve(__dirname, "..");
const APP = path.join(REPO, "ui", "app");
const BUNDLE = "/tmp/textile-in-app.bundle.cjs";

// Bundle the app's textile.ts (which pulls in mainnet.ts + viem) once.
execSync(
  `${path.join(APP, "node_modules", ".bin", "esbuild")} ${path.join(APP, "src", "lib", "textile.ts")} --bundle --platform=node --format=cjs --outfile=${BUNDLE}`,
  { stdio: "pipe" },
);
const textile = require(BUNDLE);

const {
  previewQuote,
  parseFirmQuote,
  parseFirmQuoteJson,
  validateFirmQuote,
  approvalActionsFor,
  encodeApprove,
  takerControlMessage,
  TEXTILE_REACTOR,
  TEXTILE_TAG_SUFFIX,
} = textile;

const RECORDED = JSON.parse(
  fs.readFileSync(path.join(REPO, "verification", "mainnet-firm-quote.json"), "utf8"),
);

// Live preview body captured 2026-12-07 (curl POST to
// https://api.textilecredit.com/v2/rfq/preview, 1 USDT, Origin
// https://etvjay.github.io — HTTP 200, no CORS headers).
const CAPTURED_PREVIEW_BODY = {
  data: {
    status: "preview",
    sellAmount: "1000000",
    buyAmount: "1469461452",
    feeAmount: "199",
    takerPays: "1000000",
    rateRay: "680386000353549934428630",
    routing: {
      preferenceApplied: false,
      restrictionApplied: false,
      fallbackUsed: false,
      targetMakerWallets: [],
      preferredQuotesReceived: 0,
      openMarketQuotesReceived: 0,
    },
    availableSellAmount: "21219187217",
  },
};

const RECORDED_TAKER = "0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd";
const USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
const FORNO = "https://forno.celo.org";

function castPath() {
  try {
    return execFileSync("which", ["cast"], { encoding: "utf8" }).trim();
  } catch {
    const foundry = path.join(process.env.HOME || "~", ".foundry", "bin", "cast");
    return fs.existsSync(foundry) ? foundry : null;
  }
}

test("previewQuote parses the captured live preview body", async () => {
  const stubFetch = async () => ({ ok: true, json: async () => CAPTURED_PREVIEW_BODY });
  const q = await previewQuote(1_000_000n, { fetchImpl: stubFetch });
  assert.equal(q.status, "preview");
  assert.equal(q.sellAmount, 1_000_000n);
  assert.equal(q.buyAmount, 1_469_461_452n);
  assert.equal(q.feeAmount, 199n);
  assert.equal(q.takerPays, 1_000_000n);
  assert.equal(q.availableSellAmount, 21_219_187_217n);
  assert.ok(Math.abs(q.rateCngnPerUsdt - 1469.461452) < 1e-9);
});

test("previewQuote refuses a no_quote and a zero amount", async () => {
  const noQuote = async () => ({
    ok: true,
    json: async () => ({ data: { status: "no_quote", reason: "no maker" } }),
  });
  await assert.rejects(() => previewQuote(1_000_000n, { fetchImpl: noQuote }), /no_quote/);
  await assert.rejects(() => previewQuote(0n), /positive bigint/);
});

test("takerControlMessage is the EIP-712 shape the script signs, and it recovers", async () => {
  const { privateKeyToAccount } = require("viem/accounts");
  const { recoverTypedDataAddress } = require("viem");
  // Throwaway key, generated for this test only, never used on chain.
  const account = privateKeyToAccount(`0x${randomBytes(32).toString("hex")}`);
  const first = takerControlMessage(RECORDED_TAKER);
  assert.equal(first.domain.name, "Textile Taker Control");
  assert.equal(first.domain.version, "1");
  assert.equal(first.domain.chainId, 42220);
  assert.equal(first.primaryType, "TakerControl");
  assert.deepEqual(
    first.types.TakerControl.map((f) => `${f.name}:${f.type}`),
    ["taker:address", "chainId:uint256", "nonce:bytes32", "issuedAt:uint256"],
  );
  assert.equal(first.message.taker.toLowerCase(), RECORDED_TAKER.toLowerCase());
  assert.equal(first.message.chainId, 42220n);
  assert.match(first.message.nonce, /^0x[0-9a-f]{64}$/);
  assert.equal(typeof first.message.issuedAt, "bigint");
  assert.ok(Math.abs(Number(first.message.issuedAt) - Date.now()) < 10_000);
  // Fresh random nonce every time: no two proofs are alike.
  const second = takerControlMessage(RECORDED_TAKER);
  assert.notEqual(second.message.nonce, first.message.nonce);
  // The shape is signable and recovers to the signer.
  const signature = await account.signTypedData(first);
  const recovered = await recoverTypedDataAddress({ ...first, signature });
  assert.equal(recovered.toLowerCase(), account.address.toLowerCase());
});

test("parseFirmQuote reads the recorded flat quote; validation rejects it as expired", () => {
  const q = parseFirmQuote(RECORDED);
  assert.equal(q.rfqId, "rfq_o4sbOZkhtQ9hxPu9");
  assert.equal(q.sellAmount, 1_000_000n);
  assert.equal(q.buyAmount, 1_463_719_612n);
  assert.equal(q.feeAmount, 199n);
  assert.equal(q.takerPays, 1_000_000n);
  assert.equal(q.taker.toLowerCase(), RECORDED_TAKER.toLowerCase());
  assert.equal(q.reactor.toLowerCase(), TEXTILE_REACTOR.toLowerCase());
  assert.equal(q.spender.toLowerCase(), TEXTILE_REACTOR.toLowerCase());
  assert.equal(q.expiresAt, Date.parse("2026-12-07T07:37:47.000Z"));
  assert.ok(Math.abs(q.rateCngnPerUsdt - 1463.719612) < 1e-9);
  assert.equal(
    q.transactions.approval.data.toLowerCase(),
    "0x095ea7b3000000000000000000000000a9aa0a64769cbed4d3b1ceb4df01cde915c235b300000000000000000000000000000000000000000000000000000000000f4240",
  );
  // Expired as recorded: the clock guard must refuse it.
  assert.throws(
    () => validateFirmQuote(q, { taker: q.taker, sellAmount: 1_000_000n, previewRate: 1463.7 }),
    /expired/,
  );
});

test("parseFirmQuote also reads the API's nested shape", () => {
  // In the nested shape rfqId/claimToken live at the envelope level
  // (data.rfqId) while the amounts live inside data.quote — exactly
  // as src/payout/textile.cjs reads them.
  const { transactions, rfqId, claimToken, ...fields } = RECORDED;
  const q = parseFirmQuote({ rfqId, claimToken, quote: fields, transactions });
  assert.equal(q.rfqId, "rfq_o4sbOZkhtQ9hxPu9");
  assert.equal(q.claimToken, RECORDED.claimToken);
  assert.equal(q.buyAmount, 1_463_719_612n);
  assert.equal(q.expiresAt, Date.parse("2026-12-07T07:37:47.000Z"));
});

test("parseFirmQuoteJson accepts the repo script's flat JSON text", () => {
  const q = parseFirmQuoteJson(
    fs.readFileSync(path.join(REPO, "verification", "mainnet-firm-quote.json"), "utf8"),
  );
  assert.equal(q.rfqId, "rfq_o4sbOZkhtQ9hxPu9");
  assert.throws(() => parseFirmQuoteJson("not json"), /not JSON/);
  assert.throws(() => parseFirmQuoteJson("{}"), /no quote or no swap/);
});

test("validateFirmQuote passes a fresh quote and rejects tampering", () => {
  const fresh = parseFirmQuote(RECORDED);
  fresh.expiresAt = Date.now() + 2 * 3600_000;
  fresh.orderDeadline = fresh.expiresAt;
  const expected = { taker: fresh.taker, sellAmount: 1_000_000n, previewRate: 1463.7 };
  validateFirmQuote(fresh, expected); // must not throw
  assert.throws(
    () =>
      validateFirmQuote(fresh, {
        ...expected,
        taker: "0x0000000000000000000000000000000000000001",
      }),
    /different taker/,
  );
  const wrongReactor = {
    ...fresh,
    reactor: "0x0000000000000000000000000000000000000001",
    spender: "0x0000000000000000000000000000000000000001",
    transactions: {
      ...fresh.transactions,
      swap: { ...fresh.transactions.swap, to: "0x0000000000000000000000000000000000000001" },
    },
  };
  assert.throws(() => validateFirmQuote(wrongReactor, expected), /reactor/);
  const zeroBuy = { ...fresh, buyAmount: 0n, rateCngnPerUsdt: 0 };
  assert.throws(() => validateFirmQuote(zeroBuy, expected), /buys 0 cNGN/);
  const wrongSell = { ...fresh, sellAmount: 2_000_000n };
  assert.throws(() => validateFirmQuote(wrongSell, expected), /sells 2000000/);
  const badRate = { ...fresh, buyAmount: 3_000_000_000n, rateCngnPerUsdt: 3000 };
  assert.throws(() => validateFirmQuote(badRate, expected), /far from the indicative rate/);
});

test("approvalActionsFor covers the USDT allowance cases", () => {
  assert.deepEqual(approvalActionsFor(0n, 1_000_000n), [{ kind: "approve" }]);
  assert.deepEqual(approvalActionsFor(1_000_000n, 1_000_000n), []);
  assert.deepEqual(approvalActionsFor(2_000_000n, 1_000_000n), []);
  // Nonzero-but-short: USDT rejects approve(nonzero → nonzero), so
  // reset to 0 first, then approve.
  assert.deepEqual(approvalActionsFor(500_000n, 1_000_000n), [{ kind: "reset" }, { kind: "approve" }]);
});

test("encodeApprove equals the recorded approval calldata", () => {
  assert.equal(
    encodeApprove(TEXTILE_REACTOR, 1_000_000n).toLowerCase(),
    RECORDED.transactions.approval.data.toLowerCase(),
  );
  const reset = encodeApprove(TEXTILE_REACTOR, 0n);
  assert.ok(reset.startsWith("0x095ea7b3"));
  assert.ok(reset.toLowerCase().endsWith("0".repeat(64)));
});

test("TEXTILE_TAG_SUFFIX is the canonical attribution suffix", () => {
  const tagged = require(path.join(REPO, "src", "attribution", "tagged-client.cjs"));
  assert.equal(TEXTILE_TAG_SUFFIX.toLowerCase(), tagged.DATA_SUFFIX.toLowerCase());
  assert.ok(TEXTILE_TAG_SUFFIX.startsWith("0x"));
});

test("live: indicative preview from the real API (best-effort)", async (t) => {
  // In Node there is no page origin, so the relative proxy URL
  // (/textile/v2/…) cannot be fetched directly. The fetch below
  // rewrites it to the real API base — it exercises the module's
  // request construction (method, headers, body) against the live
  // API. The proxy hop itself is covered by the browser test, which
  // runs against vite preview.
  let q;
  try {
    q = await previewQuote(1_000_000n, {
      fetchImpl: (url, init) =>
        fetch(`https://api.textilecredit.com/v2${String(url).replace("/textile/v2", "")}`, init),
    });
  } catch (e) {
    t.skip(`Textile API unreachable: ${e.message}`);
    return;
  }
  assert.equal(q.status, "preview");
  assert.ok(q.buyAmount > 0n);
  assert.ok(
    q.rateCngnPerUsdt > 1000 && q.rateCngnPerUsdt < 2000,
    `rate ${q.rateCngnPerUsdt} outside the sane band`,
  );
});

test("live: approval simulates OK on Forno; recorded swap calldata reverts (best-effort)", (t) => {
  const cast = castPath();
  if (!cast) {
    t.skip("cast not found");
    return;
  }
  let approval;
  try {
    approval = execFileSync(
      cast,
      [
        "call",
        USDT,
        "approve(address,uint256)(bool)",
        TEXTILE_REACTOR,
        "1000000",
        "--from",
        RECORDED_TAKER,
        "--rpc-url",
        FORNO,
      ],
      { encoding: "utf8", timeout: 60_000 },
    ).trim();
  } catch (e) {
    t.skip(`Forno unreachable for the approval simulation: ${e.message}`);
    return;
  }
  assert.equal(approval, "true", "approve simulation should return true");
  // The recorded swap is for a spent/filled order: it must revert.
  let swapError = null;
  try {
    execFileSync(
      cast,
      [
        "call",
        TEXTILE_REACTOR,
        "--data",
        RECORDED.transactions.swap.data,
        "--from",
        RECORDED_TAKER,
        "--rpc-url",
        FORNO,
      ],
      { encoding: "utf8", timeout: 60_000 },
    );
  } catch (e) {
    swapError = e;
  }
  assert.ok(swapError, "the recorded (spent) swap calldata must revert on simulation");
  const reason = String(swapError.stderr || swapError.stdout || swapError.message);
  assert.match(reason, /SignatureExpired/, `expected the expired-order revert, got: ${reason.slice(0, 200)}`);
});
