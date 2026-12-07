// Chain reads. All addresses come from ui/shared/config.js — never
// typed here. Sepolia is the live network; mainnet is read-only
// pre-flight (chain id, code, balances) — mainnet writes are DISABLED
// in this build and no mainnet write path exists in this file.
import { createPublicClient, http } from "viem";
import { CHAINS, CONTRACTS } from "../../../shared/config.js";

export const sepolia = createPublicClient({
  chain: {
    id: CHAINS.sepolia.id,
    name: CHAINS.sepolia.name,
    nativeCurrency: { name: "CELO", symbol: "CELO", decimals: 18 },
    rpcUrls: { default: { http: [CHAINS.sepolia.rpc] } },
  },
  transport: http(CHAINS.sepolia.rpc, { timeout: 30_000, retryCount: 1 }),
});

export const mainnet = createPublicClient({
  chain: {
    id: CHAINS.mainnet.id,
    name: CHAINS.mainnet.name,
    nativeCurrency: { name: "CELO", symbol: "CELO", decimals: 18 },
    rpcUrls: { default: { http: [CHAINS.mainnet.rpc] } },
  },
  transport: http(CHAINS.mainnet.rpc, { timeout: 30_000, retryCount: 1 }),
});

export const SETTLEMENT_ABI = [
  {
    type: "function",
    name: "quoteDigest",
    stateMutability: "view",
    inputs: [
      {
        name: "t",
        type: "tuple",
        components: [
          { name: "amountIn", type: "uint256" },
          { name: "advance", type: "uint64" },
          { name: "recipient", type: "address" },
          { name: "deadline", type: "uint64" },
          { name: "nonce", type: "uint256" },
        ],
      },
    ],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "acceptanceDigest",
    stateMutability: "view",
    inputs: [
      { name: "quote", type: "bytes32" },
      { name: "tag", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "currentDelegate",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "financed",
    stateMutability: "view",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "usedQuote",
    stateMutability: "view",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "delegateRegistry",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "delegateAgentId",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "close",
    stateMutability: "nonpayable",
    inputs: [
      {
        name: "t",
        type: "tuple",
        components: [
          { name: "amountIn", type: "uint256" },
          { name: "advance", type: "uint64" },
          { name: "recipient", type: "address" },
          { name: "deadline", type: "uint64" },
          { name: "nonce", type: "uint256" },
        ],
      },
      {
        name: "lender",
        type: "tuple",
        components: [
          { name: "v", type: "uint8" },
          { name: "r", type: "bytes32" },
          { name: "s", type: "bytes32" },
        ],
      },
      {
        name: "agent",
        type: "tuple",
        components: [
          { name: "v", type: "uint8" },
          { name: "r", type: "bytes32" },
          { name: "s", type: "bytes32" },
        ],
      },
      {
        name: "p",
        type: "tuple",
        components: [
          { name: "a", type: "uint256[2]" },
          { name: "b", type: "uint256[2][2]" },
          { name: "c", type: "uint256[2]" },
          { name: "signals", type: "uint256[9]" },
        ],
      },
    ],
    outputs: [],
  },
] as const;

export const VERIFIER_ABI = [
  {
    type: "function",
    name: "verifyProof",
    stateMutability: "view",
    inputs: [
      { name: "a", type: "uint256[2]" },
      { name: "b", type: "uint256[2][2]" },
      { name: "c", type: "uint256[2]" },
      { name: "signals", type: "uint256[9]" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

export const ERC20_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "symbol",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
] as const;

export const REGISTRY_ABI = [
  {
    type: "function",
    name: "getAgentWallet",
    stateMutability: "view",
    inputs: [{ name: "agentId", type: "uint256" }],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "ownerOf",
    stateMutability: "view",
    inputs: [{ name: "agentId", type: "uint256" }],
    outputs: [{ name: "", type: "address" }],
  },
] as const;

export const sepoliaContracts = {
  verifier: CONTRACTS.sepolia.verifier as `0x${string}`,
  settlement: CONTRACTS.sepolia.settlement as `0x${string}`,
  tngn: CONTRACTS.sepolia.tngn as `0x${string}`,
  usdt: CONTRACTS.sepolia.usdt as `0x${string}`,
  registry: CONTRACTS.sepolia.registry as `0x${string}`,
};

export function explorerTx(hash: string): string {
  return `${CHAINS.sepolia.explorer}/tx/${hash}`;
}
export function explorerAddress(address: string): string {
  return `${CHAINS.sepolia.explorer}/address/${address}`;
}
