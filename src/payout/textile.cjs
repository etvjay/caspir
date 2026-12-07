// Textile FX payout — Phase 4, Task 4.2.
//
// Converts USDT -> cNGN for the independent recipient through Textile's RFQ
// API v2 (fx-docs.textilecredit.com / api.textilecredit.com/v2) and settles
// through Task 4.1 close() on the bound deployment. Local Anvil fork only;
// no mainnet broadcast, no real funds.
//
// Honest status (read before trusting any of this):
// - RFQ preview is read-only and needs no key: previewQuote() calls it live.
// - A FIRM quote is BLOCKED (Jason-only at run time): it needs the taker
//   wallet holding USDT plus the ~12h proof-of-control taker signature (or
//   a Textile partner API key). getFirmQuote() REFUSES LOUDLY without them
//   and never attempts a firm quote unfunded. The live firm-quote path is
//   implemented (request -> parse -> expiry) but UNVERIFIED on a live quote.
// - The Altana session is DESIGNED-ONLY (Task 3.1): the live grant is
//   BLOCKED (relay insufficient_funds, needs ~22.76 CELO, has 0), so no
//   session key has executed anything live. executeSwap() therefore refuses
//   without a firm quote and without an executor; the tag-append is proven
//   against an injected executor only (labelled simulated in tests). It does
//   NOT claim a LimitOrderReactor swap ran on the fork.
// - The full-flow fork settlement in tests/payout.test.cjs funds the
//   settlement with converted cNGN + unspent USDT only (the spent portion
//   never enters the contract) and asserts the funding-model gate in
//   src/contracts/FUNDING_MODEL.md. The Textile swap leg itself is NOT
//   executed on the fork — there is no live firm quote to execute — and
//   PAYOUT.md says so. Do not present the fork run as a Textile swap.
// - The recipient is the named, consented, independent recipient ONLY
//   (still TBD). The fork close pays the deployment's configured payout
//   (Anvil account 2, a TEST account); close() enforces it on-chain and
//   refuses any other recipient. A counted payout needs a redeploy with
//   payout set to the independent recipient.
'use strict';

const { createPublicClient, createWalletClient, http } = require('viem');
const { celo } = require('viem/chains');
const { privateKeyToAccount } = require('viem/accounts');

const CHAIN_ID = 42220;
const FORK_RPC = 'http://127.0.0.1:8545';
const RFQ_API = 'https://api.textilecredit.com/v2';

// Verified token / reactor addresses (Task 1 verification).
const USDT = '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e';
const CNGN = '0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f';
const REACTOR = '0xA9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3';

// Bound settlement, Task 3.2 fix round 1 (src/contracts/DEPLOYMENT.md).
const SETTLEMENT = '0xA21DDc1f17dF41589BC6A5209292AED2dF61Cc94';

// Provisional ERC-8021 attribution tag for the Loops event. Appended to
// transactions.swap.data before sending; if a Textile API key is used,
// leave includeAttribution off so this tag is the only one.
const ERC8021_TAG = 'celo_6da5a2dee2e2';
// ERC-8021 marker: "8021" repeated (16 bytes), Schema 0 layout:
// [code ASCII][codesLength:1][schemaId 0x00][marker:16].
const ERC8021_MARKER = '80218021802180218021802180218021';

const USDT_DECIMALS = 6;
const CNGN_DECIMALS = 6;
// Taker fee on Celo: 2 bps, baked into the quoted rate.
const FEE_BPS = 2;

// --- ERC-8021 tag ------------------------------------------------------------

function erc8021Suffix(code) {
  if (typeof code !== 'string' || code.length === 0 || code.length > 32) {
    throw new Error(`ERC-8021 code must be 1-32 ASCII chars, got: ${JSON.stringify(code)}`);
  }
  if (!/^[\x20-\x7e]+$/.test(code) || code.includes(',')) {
    throw new Error(`ERC-8021 code must be printable ASCII without commas, got: ${JSON.stringify(code)}`);
  }
  const codeHex = Buffer.from(code, 'ascii').toString('hex');
  const len = codeHex.length / 2;
  return '0x' + codeHex + len.toString(16).padStart(2, '0') + '00' + ERC8021_MARKER;
}

function decodeAttributionTag(data) {
  if (typeof data !== 'string' || !data.startsWith('0x')) return null;
  const hex = data.slice(2).toLowerCase();
  const marker = ERC8021_MARKER;
  if (hex.length < marker.length + 4 || !hex.endsWith(marker)) return null;
  const schemaId = hex.slice(-marker.length - 2, -marker.length);
  if (schemaId !== '00') return null; // only Schema 0 (canonical registry) decoded here
  const codesLen = parseInt(hex.slice(-marker.length - 4, -marker.length - 2), 16);
  const codesHex = hex.slice(-marker.length - 4 - codesLen * 2, -marker.length - 4);
  if (codesHex.length !== codesLen * 2) return null;
  const codes = Buffer.from(codesHex, 'hex').toString('ascii').split(',');
  return { schema: 0, codes };
}

function appendAttributionTag(swapData, code = ERC8021_TAG) {
  if (typeof swapData !== 'string' || !swapData.startsWith('0x')) {
    throw new Error(`swap data must be 0x-prefixed hex, got: ${String(swapData).slice(0, 40)}`);
  }
  if (decodeAttributionTag(swapData) !== null) {
    throw new Error('calldata already tagged: refusing to append a second ERC-8021 suffix (indexers read only the last tag)');
  }
  return swapData + erc8021Suffix(code).slice(2);
}

// --- RFQ API v2 --------------------------------------------------------------

function rfqBody(amountUsdt) {
  if (typeof amountUsdt !== 'bigint' || amountUsdt <= 0n) {
    throw new Error(`amountUSDT must be a positive bigint of raw USDT units, got: ${String(amountUsdt)}`);
  }
  return {
    chainId: CHAIN_ID,
    sellToken: USDT,
    buyToken: CNGN,
    sellAmount: amountUsdt.toString(),
  };
}

function toBigIntField(value, field) {
  try {
    return BigInt(value);
  } catch {
    throw new Error(`RFQ response field ${field} is not an integer string: ${JSON.stringify(value)}`);
  }
}

// Read-only indicative price off the makers' latest published levels.
// Nothing is solicited, signed or reserved; needs no taker and no key.
// A preview is not a promise: the firm price can differ.
async function previewQuote(amountUsdt, { fetchImpl = globalThis.fetch } = {}) {
  const res = await fetchImpl(`${RFQ_API}/rfq/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rfqBody(amountUsdt)),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`RFQ preview HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  const { data } = await res.json();
  if (!data) throw new Error('RFQ preview: empty response body');
  if (data.status === 'no_quote') {
    throw new Error(`RFQ no_quote: ${data.reason || 'no reason given'}`);
  }
  if (data.status !== 'preview') {
    throw new Error(`RFQ preview: unexpected status ${JSON.stringify(data.status)}`);
  }
  const sellAmount = toBigIntField(data.sellAmount, 'sellAmount');
  const buyAmount = toBigIntField(data.buyAmount, 'buyAmount');
  return {
    status: 'preview',
    sellAmount,
    buyAmount,
    feeAmount: toBigIntField(data.feeAmount, 'feeAmount'),
    takerPays: toBigIntField(data.takerPays, 'takerPays'),
    rateRay: data.rateRay,
    // Both legs are 6 decimals, so the raw ratio is cNGN per USDT.
    rateCngnPerUsdt: Number(buyAmount) / Number(sellAmount),
    availableSellAmount: toBigIntField(data.availableSellAmount, 'availableSellAmount'),
    raw: data,
  };
}

// Firm quote. BLOCKED unless the caller supplies the funded taker wallet
// and its proof of control (or a Textile partner API key): a firm request
// locks real maker inventory for the taker, and the venue checks the wallet
// holds the sell token. No firm quote is attempted unfunded — this throws
// loudly instead. Jason-only at run time: fund the taker wallet with USDT
// and sign Textile Proof of Funds (~12h coverage), then retry with
// { taker, takerProof }. With an API key, send { taker, apiKey } and leave
// takerProof out; includeAttribution is left off so the ERC-8021 tag
// appended by executeSwap() is the only one.
async function getFirmQuote(amountUsdt, { taker, takerProof, apiKey, fetchImpl = globalThis.fetch } = {}) {
  if (!taker || !(takerProof || apiKey)) {
    throw new Error(
      'FIRM_QUOTE_BLOCKED: a firm quote needs the taker wallet holding USDT plus the ~12h proof-of-control taker signature (or a Textile partner API key). No taker wallet/signature was supplied, and no firm quote is attempted unfunded. Jason-only at run time: fund the taker wallet with USDT and sign Textile Proof of Funds, then retry with { taker, takerProof }.'
    );
  }
  const body = { ...rfqBody(amountUsdt), taker };
  if (takerProof) body.takerProof = takerProof;
  // includeAttribution deliberately omitted: the ERC-8021 tag appended by
  // executeSwap() must be the only attribution on the swap calldata.
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const res = await fetchImpl(`${RFQ_API}/rfq/request`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    // Docs: the call blocks up to the reply budget (~750 ms typical, up to
    // 10 s custodied) plus a cold-corridor decimals preflight up to 60 s.
    // Set the client timeout to 75 s, not just above the reply budget.
    signal: AbortSignal.timeout(75_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`RFQ request HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  const { data } = await res.json();
  if (!data) throw new Error('RFQ request: empty response body');
  if (data.status === 'no_quote') {
    throw new Error(`RFQ no_quote: ${data.reason || 'no reason given'}`);
  }
  if (data.status !== 'quoted' || !data.quote || !data.transactions?.swap) {
    throw new Error(`RFQ request: unexpected response status ${JSON.stringify(data.status)}`);
  }
  const q = data.quote;
  const sellAmount = toBigIntField(q.sellAmount, 'sellAmount');
  const buyAmount = toBigIntField(q.buyAmount, 'buyAmount');
  return {
    rfqId: data.rfqId,
    claimToken: data.claimToken,
    status: 'quoted',
    sellAmount,
    buyAmount,
    feeAmount: toBigIntField(q.feeAmount, 'feeAmount'),
    takerPays: toBigIntField(q.takerPays, 'takerPays'),
    rateRay: q.rateRay,
    rateCngnPerUsdt: Number(buyAmount) / Number(sellAmount),
    expiresAt: Date.parse(q.expiresAt),
    orderDeadline: Date.parse(q.orderDeadline),
    latestOrderDeadline: Date.parse(q.latestOrderDeadline),
    reactor: q.reactor,
    spender: q.spender,
    taker: q.taker,
    encodedOrder: q.encodedOrder,
    signature: q.signature,
    // The takerProof signature the caller supplied (plan interface:
    // { quote, takerSignature, expiresAt }); null on the keyed path.
    takerSignature: takerProof?.signature ?? null,
    orders: q.orders ?? [],
    // Always broadcast transactions.swap (it covers every order in a split
    // quote); the top-level encodedOrder/signature are the first order only.
    transactions: data.transactions,
    raw: data,
  };
}

// --- swap execution ----------------------------------------------------------
// The session key executes the LimitOrderReactor swap with the ERC-8021 tag
// appended. On this build there is no live session (DESIGNED-ONLY, Task 3.1)
// and no live firm quote on the fork, so without both a firm quote and an
// executor this refuses rather than pretending to send anything. The
// executor is the live session-key sender (funded mainnet grant); pass it
// only from a funded live run. `executor` receives { to, data, value,
// chainId } and returns the tx hash.
async function executeSwap(quote, { executor } = {}) {
  if (!quote || !quote.transactions?.swap) {
    throw new Error(
      'EXECUTE_SWAP_BLOCKED: no firm quote — executeSwap needs a firm RFQ quote (getFirmQuote) and a live session executor. No live Textile swap runs on the fork.'
    );
  }
  if (typeof quote.expiresAt !== 'number' || Date.now() >= quote.expiresAt) {
    throw new Error(
      `firm quote lapsed/expired at ${new Date(quote.expiresAt).toISOString()}; request a new quote, never execute a lapsed one`
    );
  }
  if (typeof executor !== 'function') {
    throw new Error(
      'EXECUTE_SWAP_BLOCKED: no live Altana session (DESIGNED-ONLY, Task 3.1 — the live grant is BLOCKED, relay insufficient_funds) and no executor supplied, so the session key has not executed anything live. Pass an executor only from a funded live session run.'
    );
  }
  const swap = quote.transactions.swap;
  const taggedData = appendAttributionTag(swap.data, ERC8021_TAG);
  return executor({ to: swap.to, data: taggedData, value: swap.value ?? '0', chainId: CHAIN_ID });
}

// --- settlement via Task 4.1 close() -----------------------------------------

const CLOSE_ABI = [
  {
    name: 'close',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      {
        name: 't',
        type: 'tuple',
        components: [
          { name: 'amountIn', type: 'uint256' },
          { name: 'advance', type: 'uint64' },
          { name: 'recipient', type: 'address' },
          { name: 'deadline', type: 'uint64' },
          { name: 'nonce', type: 'uint256' },
        ],
      },
      {
        name: 'lender',
        type: 'tuple',
        components: [
          { name: 'v', type: 'uint8' },
          { name: 'r', type: 'bytes32' },
          { name: 's', type: 'bytes32' },
        ],
      },
      {
        name: 'agent',
        type: 'tuple',
        components: [
          { name: 'v', type: 'uint8' },
          { name: 'r', type: 'bytes32' },
          { name: 's', type: 'bytes32' },
        ],
      },
      {
        name: 'p',
        type: 'tuple',
        components: [
          { name: 'a', type: 'uint256[2]' },
          { name: 'b', type: 'uint256[2][2]' },
          { name: 'c', type: 'uint256[2]' },
          { name: 'signals', type: 'uint256[9]' },
        ],
      },
    ],
    outputs: [],
  },
  { name: 'Denied', type: 'error', inputs: [] },
  { name: 'PayoutFailed', type: 'error', inputs: [] },
  { name: 'DelegateUnset', type: 'error', inputs: [] },
  { name: 'QuoteExpired', type: 'error', inputs: [] },
  { name: 'AcceptNotCurrentDelegate', type: 'error', inputs: [] },
  { name: 'WrongQuoteHash', type: 'error', inputs: [] },
  { name: 'NonceAlreadyUsed', type: 'error', inputs: [] },
  { name: 'TagAlreadyFinanced', type: 'error', inputs: [] },
  { name: 'WrongLenderSignature', type: 'error', inputs: [] },
  { name: 'InvalidProof', type: 'error', inputs: [] },
];

// Settles the payout through Task 4.1 close(): exactly `advance` cNGN to the
// recipient and the contract's whole USDT balance — the unspent excess —
// back to the lender (msg.sender). The caller must have funded the
// settlement with the converted cNGN + ONLY the unspent USDT first (the
// spent portion never enters the contract; see FUNDING_MODEL.md). close()
// itself enforces the recipient (must equal the deployment's configured
// payout), the governed caller, the quote deadline, the lender signature,
// the current-delegate Accept and the Groth16 proof — a wrong recipient,
// wrong signer or lapsed quote reverts on-chain and this throws before
// sending (simulate) or on a failed receipt.
//
// `lenderPrivateKey` is the governed lender's key (Anvil account 1 on the
// fork; the lender key at run time). It is used only to sign and send this
// one close transaction and is never logged or stored.
async function executePayout({ rpcUrl = FORK_RPC, settlement = SETTLEMENT, lenderPrivateKey, terms, lenderSignature, agentSignature, proof }) {
  if (!terms || typeof terms.deadline === 'undefined') {
    throw new Error('executePayout: terms with a deadline are required');
  }
  if (BigInt(terms.deadline) * 1000n <= BigInt(Date.now())) {
    throw new Error(
      `quote lapsed/expired: deadline ${new Date(Number(terms.deadline) * 1000).toISOString()} is in the past; request a new quote, never execute a lapsed one`
    );
  }
  if (!lenderPrivateKey || !lenderSignature || !agentSignature || !proof) {
    throw new Error('executePayout: lenderPrivateKey, lenderSignature, agentSignature and proof are all required');
  }
  const lenderAccount = privateKeyToAccount(lenderPrivateKey);
  const publicClient = createPublicClient({ chain: celo, transport: http(rpcUrl) });
  const walletClient = createWalletClient({ account: lenderAccount, chain: celo, transport: http(rpcUrl) });
  const args = [terms, lenderSignature, agentSignature, proof];
  // Simulate first: surfaces the on-chain revert reason (Denied,
  // QuoteExpired, WrongLenderSignature, AcceptNotCurrentDelegate, ...) and
  // guarantees no state changes on a bad close.
  await publicClient.simulateContract({
    address: settlement,
    abi: CLOSE_ABI,
    functionName: 'close',
    args,
    account: lenderAccount,
  });
  const txHash = await walletClient.writeContract({
    address: settlement,
    abi: CLOSE_ABI,
    functionName: 'close',
    args,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  if (receipt.status !== 'success') {
    throw new Error(`close() reverted on-chain in tx ${txHash} (status ${receipt.status})`);
  }
  return { txHash, blockNumber: receipt.blockNumber };
}

module.exports = {
  previewQuote,
  getFirmQuote,
  executeSwap,
  executePayout,
  appendAttributionTag,
  decodeAttributionTag,
  erc8021Suffix,
  CHAIN_ID,
  FORK_RPC,
  RFQ_API,
  USDT,
  CNGN,
  REACTOR,
  SETTLEMENT,
  ERC8021_TAG,
  USDT_DECIMALS,
  CNGN_DECIMALS,
  FEE_BPS,
};
