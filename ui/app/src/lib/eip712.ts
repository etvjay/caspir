// EIP-712 Quote / Accept for InvoiceCloseCelo (Celo mainnet).
//
// Domain (from the contract's _typed): name "InvoiceClose", version
// "1", chainId of the deployment (42220), verifyingContract = the
// mainnet settlement. Types are the contract's keccak'd strings:
//   Quote(uint256 amountIn,uint64 advance,address recipient,uint64 deadline,uint256 nonce)
//   Accept(bytes32 quote,uint256 invoiceTag)
// The digest is computed locally with viem AND checked against the
// settlement's live quoteDigest() view before any signature is used.
import { hashTypedData, type Hex } from "viem";
import { CHAINS } from "../../../shared/config.js";
import { MAINNET_SETTLEMENT } from "./mainnet";

export interface Terms {
  amountIn: bigint;
  advance: bigint;
  recipient: `0x${string}`;
  deadline: bigint;
  nonce: bigint;
}

export const DOMAIN = {
  name: "InvoiceClose",
  version: "1",
  chainId: CHAINS.mainnet.id,
  verifyingContract: MAINNET_SETTLEMENT as `0x${string}`,
} as const;

export const QUOTE_TYPES = {
  Quote: [
    { name: "amountIn", type: "uint256" },
    { name: "advance", type: "uint64" },
    { name: "recipient", type: "address" },
    { name: "deadline", type: "uint64" },
    { name: "nonce", type: "uint256" },
  ],
} as const;

export const ACCEPT_TYPES = {
  Accept: [
    { name: "quote", type: "bytes32" },
    { name: "invoiceTag", type: "uint256" },
  ],
} as const;

export function quoteDigestLocal(terms: Terms): Hex {
  return hashTypedData({
    domain: DOMAIN,
    types: QUOTE_TYPES,
    primaryType: "Quote",
    message: {
      amountIn: terms.amountIn,
      advance: terms.advance,
      recipient: terms.recipient,
      deadline: terms.deadline,
      nonce: terms.nonce,
    },
  });
}

export function acceptanceDigestLocal(quote: Hex, tag: bigint): Hex {
  return hashTypedData({
    domain: DOMAIN,
    types: ACCEPT_TYPES,
    primaryType: "Accept",
    message: { quote, invoiceTag: tag },
  });
}

export interface SplitSig {
  v: number;
  r: Hex;
  s: Hex;
}

/** Split a 65-byte 0x signature into the (v, r, s) the contract takes. */
export function splitSignature(sig: Hex): SplitSig {
  if (!/^0x[0-9a-fA-F]{130}$/.test(sig)) {
    throw new Error("A signature must be 65 bytes (0x + 130 hex characters).");
  }
  const r = `0x${sig.slice(2, 66)}` as Hex;
  const s = `0x${sig.slice(66, 130)}` as Hex;
  let v = Number.parseInt(sig.slice(130, 132), 16);
  if (v < 27) v += 27;
  return { v, r, s };
}

/** Join (v, r, s) back to a 65-byte hex signature. */
export function joinSignature({ v, r, s }: SplitSig): Hex {
  return `0x${r.slice(2)}${s.slice(2)}${v.toString(16).padStart(2, "0")}` as Hex;
}
