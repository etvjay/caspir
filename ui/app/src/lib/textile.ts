// Textile FX (USDT → cNGN) in the app.
//
// The recorded mainnet swap ran by script (verification/mainnet-swap.json:
// firm quote rfq_o4sbOZkhtQ9hxPu9, 1 USDT → 1,463,719,612 raw cNGN, swap
// 0x60d1d6cf…, block 84728191). This module wires the same leg into the
// in-app deal loop, following src/payout/textile.cjs exactly — same
// endpoints, same bodies, same proof-of-control, same approval rules,
// same clock guards — with one architectural difference the browser
// forces on us:
//
//   THE API DOES NOT ALLOW BROWSER CALLS. POST /v2/rfq/preview answers
//   200 but sends no Access-Control-Allow-Origin, and OPTIONS answers
//   404 (verified 2026-12-07 with curl: a live preview body came back
//   with no CORS headers at all). A fetch from the published site is
//   blocked by the browser before any quote is read. The app therefore
//   calls the API through the same-origin proxy the Vite config maps
//   (/textile → https://api.textilecredit.com) — live in local dev and
//   in `vite preview` — and, on the published site, takes a firm quote
//   pasted from the repo script instead. The paste path is the same
//   pattern this app already uses for signatures. Nothing here hides
//   that: the Convert section says so in plain words.
//
// Roles in the app (different from the scripted run): the taker is the
// visitor's connected wallet — the lender, holding USDT + CELO. It
// signs Textile TakerControl, requests the firm quote, approves the
// reactor, swaps, receives the cNGN, funds the settlement, and calls
// close. The recorded run used a throwaway taker key; the app never
// holds a key and never signs anything except in the visitor's wallet.
//
// Money rules, copied from the scripted run (never relaxed here):
//   - A firm quote lives 60–120 s (the quote's own expiresAt rules,
//     never an assumption). Past it: stop, request a fresh one.
//   - The approval happens BEFORE the quote when the allowance is
//     short, so it never eats the window; USDT needs reset-to-0 first
//     when the allowance is nonzero-but-short.
//   - The swap carries the ERC-8021 tag suffix (DATA_SUFFIX), same as
//     every other send in this app.
//   - After the swap, the taker's cNGN must have risen by exactly
//     buyAmount, or the leg does not advance.
//   - The pasted quote is NOT self-authenticating: the JSON is checked
//     for shape, taker, amounts, reactor and expiry, but the order
//     itself is authenticated by the makers' signatures on chain, and
//     the swap is simulated before the wallet is ever asked. A tampered
//     quote fails validation or simulation, never a send.
import { encodeFunctionData, getAddress, type Hex } from "viem";
import { DATA_SUFFIX } from "./mainnet";

export const TEXTILE_CHAIN_ID = 42220;
export const RFQ_API = "https://api.textilecredit.com/v2";
/** Same-origin proxy mapped in vite.config.ts (dev + preview). */
export const RFQ_PROXY_PREFIX = "/textile/v2";

export const TEXTILE_USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e" as const;
export const TEXTILE_CNGN = "0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f" as const;
export const TEXTILE_REACTOR = "0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3" as const;

export const TEXTILE_FEE_BPS = 2;

/** How much life a firm quote must still have before the app will use it. */
export const FIRM_QUOTE_MIN_LIFE_MS = 10_000;

function rfqUrl(path: string): string {
  return `${RFQ_PROXY_PREFIX}${path}`;
}

function toBigIntField(value: unknown, field: string): bigint {
  try {
    return BigInt(value as string);
  } catch {
    throw new Error(`Textile response field ${field} is not an integer string: ${JSON.stringify(value)}`);
  }
}

export interface PreviewQuote {
  status: "preview";
  sellAmount: bigint;
  buyAmount: bigint;
  feeAmount: bigint;
  takerPays: bigint;
  rateCngnPerUsdt: number;
  availableSellAmount: bigint;
  raw: unknown;
}

export interface FirmQuote {
  rfqId: string;
  claimToken: string;
  status: "quoted";
  sellAmount: bigint;
  buyAmount: bigint;
  feeAmount: bigint;
  takerPays: bigint;
  rateCngnPerUsdt: number;
  /** ms since epoch — the quote's own expiry, never an assumption. */
  expiresAt: number;
  orderDeadline: number;
  reactor: string;
  spender: string;
  taker: string;
  encodedOrder: string;
  signature: string;
  transactions: {
    approval?: { to: string; data: string; value: string; chainId: number };
    swap: { to: string; data: string; value: string; chainId: number };
  };
  raw: unknown;
}

export interface TakerProof {
  nonce: Hex;
  issuedAt: number;
  signature: Hex;
}

/** Plain-words error mapping for the Convert section. */
export function textileErrorMessage(e: unknown): string {
  if (e instanceof Error) {
    const msg = e.message;
    if (msg.includes("Failed to fetch") || msg.includes("NetworkError") || msg.includes("Load failed")) {
      return (
        "The browser could not reach Textile's API from this page — the API does not allow browser calls " +
        "from this site (no CORS headers; verified against the live API). In local dev the quote is live " +
        "through the app's proxy; here, paste a firm quote from the repo script instead."
      );
    }
    if (/HTTP 429/.test(msg)) return "Textile is rate-limiting quote requests (too many outstanding quotes). Wait a minute and try again.";
    if (/HTTP 401/.test(msg)) return "Textile did not accept the proof of control (it lapsed). Sign it again — the proof is fresh for about a minute.";
    if (/HTTP 400/.test(msg)) return "Textile refused the quote request. Check the amount and that the taker wallet holds enough USDT.";
    return msg.length > 300 ? `${msg.slice(0, 300)}…` : msg;
  }
  return "Textile request failed.";
}

function rfqBody(amountUsdt: bigint) {
  if (typeof amountUsdt !== "bigint" || amountUsdt <= 0n) {
    throw new Error(`amountUSDT must be a positive bigint of raw USDT units, got: ${String(amountUsdt)}`);
  }
  return {
    chainId: TEXTILE_CHAIN_ID,
    sellToken: TEXTILE_USDT,
    buyToken: TEXTILE_CNGN,
    sellAmount: amountUsdt.toString(),
  };
}

/**
 * Read-only indicative price. Same endpoint and body as
 * src/payout/textile.cjs previewQuote(). Needs no taker and no key.
 * A preview is not a promise: the firm price can differ.
 */
export async function previewQuote(
  amountUsdt: bigint,
  { fetchImpl = globalThis.fetch }: { fetchImpl?: typeof fetch } = {},
): Promise<PreviewQuote> {
  const res = await fetchImpl(rfqUrl("/rfq/preview"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(rfqBody(amountUsdt)),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`RFQ preview HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  const { data } = (await res.json()) as { data?: Record<string, unknown> };
  if (!data) throw new Error("RFQ preview: empty response body");
  if (data.status === "no_quote") {
    throw new Error(`RFQ no_quote: ${(data.reason as string) || "no reason given"}`);
  }
  if (data.status !== "preview") {
    throw new Error(`RFQ preview: unexpected status ${JSON.stringify(data.status)}`);
  }
  const sellAmount = toBigIntField(data.sellAmount, "sellAmount");
  const buyAmount = toBigIntField(data.buyAmount, "buyAmount");
  return {
    status: "preview",
    sellAmount,
    buyAmount,
    feeAmount: toBigIntField(data.feeAmount, "feeAmount"),
    takerPays: toBigIntField(data.takerPays, "takerPays"),
    rateCngnPerUsdt: Number(buyAmount) / Number(sellAmount),
    availableSellAmount: toBigIntField(data.availableSellAmount, "availableSellAmount"),
    raw: data,
  };
}

// --- proof of control (TakerControl) ---------------------------------------
// EIP-712, exactly as scripts/firm-quote-and-swap-mainnet.cjs signs it:
// domain { name: "Textile Taker Control", version: "1", chainId: 42220 },
// TakerControl { taker, chainId, nonce, issuedAt }. `issuedAt` must be
// within 60 s of Textile's clock — sign immediately before the request.
// After the first proof verifies, Textile grants the wallet ~12 h of
// unsigned requests; this app signs fresh every time anyway (one wallet
// signature, no cost, no stale-proof failure mode).
export const TAKER_CONTROL_DOMAIN = {
  name: "Textile Taker Control",
  version: "1",
  chainId: TEXTILE_CHAIN_ID,
} as const;

export const TAKER_CONTROL_TYPES = {
  TakerControl: [
    { name: "taker", type: "address" },
    { name: "chainId", type: "uint256" },
    { name: "nonce", type: "bytes32" },
    { name: "issuedAt", type: "uint256" },
  ],
} as const;

export function takerControlMessage(taker: `0x${string}`): {
  domain: typeof TAKER_CONTROL_DOMAIN;
  types: typeof TAKER_CONTROL_TYPES;
  primaryType: "TakerControl";
  message: { taker: `0x${string}`; chainId: bigint; nonce: Hex; issuedAt: bigint };
} {
  const nonceBytes = new Uint8Array(32);
  crypto.getRandomValues(nonceBytes);
  const nonce = `0x${[...nonceBytes].map((b) => b.toString(16).padStart(2, "0")).join("")}` as Hex;
  return {
    domain: TAKER_CONTROL_DOMAIN,
    types: TAKER_CONTROL_TYPES,
    primaryType: "TakerControl",
    message: { taker, chainId: BigInt(TEXTILE_CHAIN_ID), nonce, issuedAt: BigInt(Date.now()) },
  };
}

/**
 * Firm quote. Same endpoint and body as src/payout/textile.cjs
 * getFirmQuote(). The taker must hold the USDT — the venue checks —
 * and the proof must be fresh. The quote locks real maker inventory
 * for this taker only; only the named taker can fill it.
 */
export async function requestFirmQuote(
  amountUsdt: bigint,
  taker: `0x${string}`,
  takerProof: TakerProof,
  { fetchImpl = globalThis.fetch }: { fetchImpl?: typeof fetch } = {},
): Promise<FirmQuote> {
  const body = { ...rfqBody(amountUsdt), taker, takerProof };
  const res = await fetchImpl(rfqUrl("/rfq/request"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(75_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`RFQ request HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  const { data } = (await res.json()) as { data?: Record<string, unknown> };
  if (!data) throw new Error("RFQ request: empty response body");
  if (data.status === "no_quote") {
    throw new Error(`RFQ no_quote: ${(data.reason as string) || "no reason given"}`);
  }
  if (data.status !== "quoted" || !(data as { quote?: unknown }).quote || !(data as { transactions?: { swap?: unknown } }).transactions?.swap) {
    throw new Error(`RFQ request: unexpected response status ${JSON.stringify(data.status)}`);
  }
  return parseFirmQuote(data as Record<string, unknown>);
}

/** Parse a firm-quote JSON object (live response or pasted) into a FirmQuote. */
export function parseFirmQuote(data: Record<string, unknown>): FirmQuote {
  // Two shapes, same fields: the API's nested response
  // ({ quote, transactions }) and the repo script's flat record
  // (verification/mainnet-firm-quote.json) — which is what the app's
  // paste path takes. The flat record is the script's flattening of
  // the nested response; encodedOrder/signature are not recorded there.
  const nested = data.quote as Record<string, unknown> | undefined;
  const q = nested ?? data;
  const transactions = data.transactions as FirmQuote["transactions"] | undefined;
  if (!transactions?.swap) {
    throw new Error("That is not a firm quote: it has no quote or no swap transaction.");
  }
  const sellAmount = toBigIntField(q.sellAmount, "sellAmount");
  const buyAmount = toBigIntField(q.buyAmount, "buyAmount");
  return {
    rfqId: String(data.rfqId ?? ""),
    claimToken: String(data.claimToken ?? ""),
    status: "quoted",
    sellAmount,
    buyAmount,
    feeAmount: toBigIntField(q.feeAmount, "feeAmount"),
    takerPays: toBigIntField(q.takerPays, "takerPays"),
    rateCngnPerUsdt: Number(buyAmount) / Number(sellAmount),
    expiresAt: Date.parse(String(q.expiresAt)),
    orderDeadline: Date.parse(String(q.orderDeadline ?? q.expiresAt)),
    reactor: String(q.reactor ?? ""),
    spender: String(q.spender ?? ""),
    taker: String(q.taker ?? ""),
    encodedOrder: String(q.encodedOrder ?? ""),
    signature: String(q.signature ?? ""),
    transactions,
    raw: data,
  };
}

/** Parse pasted firm-quote text (the repo script's quote JSON). */
export function parseFirmQuoteJson(text: string): FirmQuote {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That is not JSON. Paste the firm-quote JSON exactly as the script wrote it.");
  }
  if (!data || typeof data !== "object") throw new Error("That is not a firm quote object.");
  return parseFirmQuote(data as Record<string, unknown>);
}

export interface FirmQuoteExpectations {
  /** The connected wallet — the only taker who can fill this quote. */
  taker: string;
  /** The deal's amountIn, raw USDT. */
  sellAmount: bigint;
  /** Indicative rate to sanity-check the firm rate against, if known. */
  previewRate?: number;
}

/**
 * Validate a firm quote before any transaction is built from it.
 * Throws a plain-words error naming the failed check. Checks, in
 * order: shape, taker, amounts, reactor/spender, swap/approval
 * targets, and the clock guard (the quote's own expiresAt — never
 * execute a lapsed quote, and never build on one with under 10 s
 * of life left).
 */
export function validateFirmQuote(quote: FirmQuote, expected: FirmQuoteExpectations): void {
  if (!quote.rfqId) throw new Error("The quote has no rfqId — it is not a usable firm quote.");
  if (!quote.claimToken) throw new Error("The quote has no claimToken — it cannot be submitted to Textile.");
  if (quote.taker.toLowerCase() !== expected.taker.toLowerCase()) {
    throw new Error(`This quote is bound to a different taker (${quote.taker}). Only that wallet can fill it — connect it, or request a quote for this wallet.`);
  }
  if (quote.sellAmount !== expected.sellAmount) {
    throw new Error(`This quote sells ${quote.sellAmount.toString()} raw USDT, but the deal's amount in is ${expected.sellAmount.toString()}. Request a quote for the deal's amount.`);
  }
  if (quote.buyAmount <= 0n) throw new Error("The quote buys 0 cNGN — it is not a usable firm quote.");
  if (quote.takerPays <= 0n || quote.takerPays > quote.sellAmount) {
    throw new Error(`The quote's takerPays (${quote.takerPays.toString()}) is not between 0 and the sell amount. Do not use this quote.`);
  }
  if (expected.previewRate && (quote.rateCngnPerUsdt < expected.previewRate * 0.5 || quote.rateCngnPerUsdt > expected.previewRate * 2)) {
    throw new Error(`The firm rate (${quote.rateCngnPerUsdt.toFixed(2)} cNGN per USDT) is far from the indicative rate (${expected.previewRate.toFixed(2)}). The quote looks wrong — request a fresh one.`);
  }
  let reactor: string;
  let spender: string;
  try {
    reactor = getAddress(quote.reactor);
    spender = getAddress(quote.spender);
  } catch {
    throw new Error("The quote's reactor or spender is not a valid address. Do not use this quote.");
  }
  if (reactor.toLowerCase() !== TEXTILE_REACTOR.toLowerCase()) {
    throw new Error(`The quote's reactor (${reactor}) is not Textile's LimitOrderReactor (${TEXTILE_REACTOR}). Do not use this quote.`);
  }
  if (spender.toLowerCase() !== TEXTILE_REACTOR.toLowerCase()) {
    throw new Error(`The quote's spender (${spender}) is not Textile's LimitOrderReactor (${TEXTILE_REACTOR}). Do not use this quote.`);
  }
  let swapTo: string;
  try {
    swapTo = getAddress(quote.transactions.swap.to);
  } catch {
    throw new Error("The quote's swap transaction has no valid target address. Do not use this quote.");
  }
  if (swapTo.toLowerCase() !== TEXTILE_REACTOR.toLowerCase()) {
    throw new Error(`The quote's swap does not target the reactor (it targets ${swapTo}). Do not use this quote.`);
  }
  if (BigInt(quote.transactions.swap.value ?? "0") !== 0n) {
    throw new Error("The quote's swap carries native value. The USDT → cNGN swap sends 0 CELO — do not use this quote.");
  }
  if (quote.transactions.approval) {
    let approvalTo: string;
    try {
      approvalTo = getAddress(quote.transactions.approval.to);
    } catch {
      throw new Error("The quote's approval transaction has no valid target address. Do not use this quote.");
    }
    if (approvalTo.toLowerCase() !== TEXTILE_USDT.toLowerCase()) {
      throw new Error(`The quote's approval does not target USDT (it targets ${approvalTo}). Do not use this quote.`);
    }
  }
  if (!Number.isFinite(quote.expiresAt)) throw new Error("The quote has no readable expiry. Do not use this quote.");
  if (Date.now() + FIRM_QUOTE_MIN_LIFE_MS >= quote.expiresAt) {
    throw new Error(
      `This firm quote ${quote.expiresAt <= Date.now() ? "expired" : "expires in under 10 seconds"} at ${new Date(quote.expiresAt).toISOString()}. Never execute a lapsed quote — request a fresh one.`,
    );
  }
}

// --- approval steps ---------------------------------------------------------
// USDT rejects approve(nonzero → nonzero): when the allowance is
// nonzero-but-short, reset it to 0 first, then approve. Same rule as
// scripts/firm-quote-and-swap-mainnet.cjs.
export type ApprovalAction = { kind: "reset" } | { kind: "approve" };

export function approvalActionsFor(allowance: bigint, takerPays: bigint): ApprovalAction[] {
  if (allowance >= takerPays) return [];
  if (allowance === 0n) return [{ kind: "approve" }];
  return [{ kind: "reset" }, { kind: "approve" }];
}

const ERC20_APPROVE_ABI = [
  {
    name: "approve",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

export function encodeApprove(spender: `0x${string}`, amount: bigint): Hex {
  return encodeFunctionData({ abi: ERC20_APPROVE_ABI, functionName: "approve", args: [spender, amount] });
}

/** The ERC-8021 tag suffix every Textile send in this app carries. */
export const TEXTILE_TAG_SUFFIX = DATA_SUFFIX;

// --- submit + status (best-effort; both need the same proxy) ---------------
// These are courtesy calls — the swap's truth is the on-chain balance
// read. When the browser cannot reach Textile they throw, and the app
// falls back to verifying the received cNGN on chain instead.
export async function submitSwap(
  rfqId: string,
  claimToken: string,
  txHash: string,
  { fetchImpl = globalThis.fetch }: { fetchImpl?: typeof fetch } = {},
): Promise<{ http: number; body: string }> {
  const res = await fetchImpl(rfqUrl(`/rfq/${rfqId}/submit`), {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Rfq-Claim": claimToken },
    body: JSON.stringify({ txHash }),
    signal: AbortSignal.timeout(30_000),
  });
  return { http: res.status, body: await res.text().catch(() => "") };
}

export async function fetchQuoteStatus(
  rfqId: string,
  claimToken: string,
  { fetchImpl = globalThis.fetch }: { fetchImpl?: typeof fetch } = {},
): Promise<{ status: string; raw: unknown }> {
  const res = await fetchImpl(rfqUrl(`/rfq/${rfqId}`), {
    headers: { "X-Rfq-Claim": claimToken },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`RFQ status HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  const { data } = (await res.json()) as { data?: Record<string, unknown> };
  if (!data) throw new Error("RFQ status: empty response body");
  return { status: String(data.status ?? ""), raw: data };
}
