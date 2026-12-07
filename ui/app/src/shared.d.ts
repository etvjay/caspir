// Types for the shared JS modules this app imports, and for the
// untyped zk dependencies. The values live once in
// ui/shared/config.js (facts) and ui/shared/scene.js (backdrop);
// this file only describes their shape for TypeScript. The wildcard
// patterns match the module from any depth (src/lib/*,
// src/components/*, src/pages/* each spell the relative path
// differently).
declare module "*/shared/config.js" {
  export const PRODUCT_NAME: string;
  export const PRODUCT_TAGLINE: string;
  export const PRODUCT_LEDE: string;
  export const NAME_CANDIDATES: { name: string; why: string }[];
  export const ZK_FRAMING: {
    headline: string;
    proofLine: string;
    documentLine: string;
  };
  export const CHAINS: Record<
    string,
    { id: number; name: string; rpc: string; explorer: string }
  >;
  export const CONTRACTS: {
    sepolia: Record<string, string>;
    mainnet: Record<string, string>;
  };
  export const WALLETS: Record<string, string>;
  export const SEPOLIA_AGENT_ID: number;
  export const EVIDENCE: {
    recordedRun: {
      label: string;
      closeTx: string;
      closeBlock: number;
      fundingTx: string;
      fundingBlock: number;
      amountInRaw: number;
      faceRaw: number;
      advanceRaw: number;
      advanceDisplay: string;
      quoteDigest: string;
      closeBy: string;
    };
    replacementClose: {
      label: string;
      closeTx: string;
      closeBlock: number;
      rotationTx: string;
      rotateBackTx: string;
      oldAgentDenialTx: string;
      oldAgentDenial: string;
    };
    registration: {
      agentId: number;
      registerTx: string;
      registerBlock: number;
      setAgentUriTx: string;
      setAgentUriBlock: number;
    };
    textilePreview: { label: string; oneUsdtToCngn: string; feeUsdt: string };
    tag: { provisional: string; forkProbeTx: string; forkProbeBlock: number };
    sepoliaSpendTotal: string;
  };
  export const LIMITS: { title: string; body: string }[];
}

declare module "*/shared/scene.js" {
  export const LEGS: string[];
  export function sceneAllowed(): boolean;
  export function setCalm(on: boolean): void;
  export function setLegStates(legs: Record<string, string>): void;
  export function initScene(rootEl: HTMLElement): boolean;
}

// snarkjs 0.7.6 ships no TypeScript types. Minimal surface used here.
declare module "snarkjs" {
  export const groth16: {
    fullProve(
      input: Record<string, unknown>,
      wasm: Uint8Array,
      zkey: Uint8Array,
      logger?: unknown,
      options?: unknown,
      provingOptions?: { singleThread?: boolean },
    ): Promise<{
      proof: { pi_a: string[]; pi_b: string[][]; pi_c: string[] };
      publicSignals: string[];
    }>;
    verify(vk: unknown, publicSignals: unknown, proof: unknown): Promise<boolean>;
  };
}

// circomlibjs 0.1.7 ships no TypeScript types. Minimal surface used here.
declare module "circomlibjs" {
  export function buildEddsa(): Promise<{
    babyJub: { F: { toObject(a: unknown): bigint } };
    prv2pub(secret: Uint8Array): [unknown, unknown];
    poseidon(inputs: unknown[]): unknown;
    signPoseidon(secret: Uint8Array, msg: unknown): { R8: [unknown, unknown]; S: bigint };
  }>;
}
