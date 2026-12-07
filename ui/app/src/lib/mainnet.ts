// Verified Celo mainnet facts — the live network in this build.
//
// Every value here comes from the repo's verification records, not
// from memory:
//   verifier   verification/mainnet-verifier.json (deploy tx
//              0x2461a6c7…, block 84727346; fixture-only zkey)
//   settlement verification/mainnet-settlement.json (deploy tx
//              0xa7ba34da…, block 84728573; delegate agentId 10324;
//              payout Simeon Jude 0x60fca230…)
//   recorded run verification/mainnet-swap.json + mainnet-close.json
//              (swap 1 USDT → 1,463,719,612 cNGN, tx 0x60d1d6cf…,
//              block 84728191; close tx 0x3695095f…, block 84728836;
//              recipient gained exactly 1,463,719,612 cNGN;
//              settlement left 0 cNGN / 0 USDT; close executed by
//              the lender EOA — the Altana grant FAILED on mainnet,
//              relay nonce bug, 0 spent, so there is no live session
//              key and none is claimed here)
//   tag codes  src/attribution/TAG.md + src/attribution/
//              tagged-client.cjs (assigned FIRST, repo second)
//
// The Sepolia rehearsal values live in ui/shared/config.js
// (EVIDENCE.recordedRun etc.) and are referenced by the app only in
// clearly labelled rehearsal/history notes — never in a live path.

export const MAINNET_CHAIN_ID = 42220;

export const MAINNET_VERIFIER = "0x6de72d84A3b6F8E9E053D4B97790613aa0FD4a01" as const;
export const MAINNET_SETTLEMENT = "0x8a7255018e7b707a7d49ce052bbc9a5b884f2930" as const;
export const MAINNET_AGENT_ID = 10324;
export const MAINNET_RECIPIENT = "0x60fca230712c9b6aeedb96245d192198fc41ca9e" as const;
export const MAINNET_RECIPIENT_NAME = "Simeon Jude";

/** The deployed mainnet verifier is built from a fixture-only zkey
 * (single-operator, not a trusted setup) — say so wherever the
 * verifier is named. Never use it for real financing. */
export const MAINNET_VERIFIER_FIXTURE_ONLY = true;

// ERC-8021 tag codes, assigned FIRST (the code Loops credits),
// repo-derived second. Same order as src/attribution/tagged-client.cjs.
export const TAG_CODES = ["celo_b836e07bbac8", "celo_b4f5e7ee7c29"] as const;

// ERC-8021 Schema 0 suffix, byte-for-byte the encoding in
// src/attribution/tag.cjs (erc8021Suffix) and the multi-code layout
// in src/attribution/tagged-client.cjs (multiCodeSuffix):
//   [codes ASCII, comma-joined][length:1][schema 0x00][marker:16]
// The suffix is appended to calldata; the EVM discards trailing
// bytes, so it never changes execution semantics. viem attaches it
// via the wallet client's `dataSuffix` (per-call here, because the
// app's wallet client is built by wagmi/RainbowKit).
const ERC8021_MARKER = "80218021802180218021802180218021";

export function erc8021DataSuffix(codes: readonly string[]): `0x${string}` {
  const joined = codes.join(",");
  if (joined.length > 255) {
    throw new Error("ERC-8021 codes exceed the 255-byte length cap");
  }
  const codeHex = Array.from(new TextEncoder().encode(joined))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `0x${codeHex}${joined.length.toString(16).padStart(2, "0")}00${ERC8021_MARKER}`;
}

export const DATA_SUFFIX = erc8021DataSuffix(TAG_CODES);
// Cross-check against src/attribution/tagged-client.cjs DATA_SUFFIX:
// 0x63656c6f5f6238333665303762626163382c63656c6f5f623466356537656537633239230080218021802180218021802180218021

/** The settled mainnet run — the recorded evidence the app shows. */
export const MAINNET_RECORDED_RUN = {
  label: "Recorded mainnet run",
  amountInRaw: 1_000_000, // 1 USDT, 6 decimals
  faceRaw: 1_829_649_515,
  advanceRaw: 1_463_719_612, // exactly 80% of face (1,463,719,612.0)
  advanceDisplay: "1,463.72 cNGN",
  swapTx: "0x60d1d6cf13c30b51f680ce1768bb133bd85500ece99340c74e5dd54f341d518f",
  swapBlock: 84728191,
  swapRateCngnPerUsdt: "1,463.719612",
  swapFeeUsdt: "0.000199",
  fundTx: "0x143b901ceb877fcd0cb7345f65317b90ed77c8b1f02bda04780ca28fc93693d9",
  fundBlock: 84728632,
  closeTx: "0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855",
  closeBlock: 84728836,
  quoteDigest: "0x6fec5c445f3524abbb58e8ca40b47638a05831af347c99e323cecc1ce0988ff6",
  // Run tag + nonce, so live reads need not carry them.
  tag: "13099952729110806093590040313341500821220551162107029374779417861913350330025",
  nonce: "112218075562459886729988509627449383591390836787434985079024784482565003548546",
  invoiceId: "20261207003",
  // Close executed by the lender EOA (Altana fallback), NOT a session key.
  closeBy: "lender EOA (Altana fallback)",
} as const;
