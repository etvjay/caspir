// In-browser Groth16 proving (snarkjs 0.7.6, browser ESM build).
//
// The document never leaves the device: the proof input is built
// locally from the invoice numbers the visitor types, the artifacts
// (~9.7 MB first load) are fetched with a progress bar, fullProve runs
// in this tab, and the proof is verified locally against
// verification.json BEFORE anything is broadcast. Only the proof and
// its 9 public signals ever leave the device.
//
// Fixture-only: the issuer keypair is the repo's fixed test-vector
// secret (src/proof/proof.cjs, SECRET = 32 bytes of 0x0c). The deployed
// mainnet verifier/settlement are built from that same fixture zkey,
// so a proof from any other issuer would not verify on chain. This is
// a demo of the pattern, never real financing.
import type { buildEddsa as BuildEddsa } from "circomlibjs";

export interface ProofInputParams {
  invoiceId: bigint;
  face: bigint;
  business: bigint;
  asset: bigint;
  advance: bigint;
  /** 256-bit quote digest as a hex string (0x…). */
  quote: string;
}

export interface SolidityProof {
  a: [bigint, bigint];
  b: [[bigint, bigint], [bigint, bigint]];
  c: [bigint, bigint];
  signals: [bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint];
}

export interface ProveResult {
  proof: unknown;
  publicSignals: string[];
  solidity: SolidityProof;
  tag: string;
  proveMs: number;
  verifyMs: number;
  localVerify: boolean;
}

// Fixed test-vector secret (same as src/proof/proof.cjs). Fixture only.
const SECRET = new Uint8Array(32).fill(12);
const BASE = import.meta.env.BASE_URL;
const ARTIFACTS = {
  wasm: `${BASE}proof/invoice_js/invoice.wasm`,
  zkey: `${BASE}proof/invoice.zkey`,
  vk: `${BASE}proof/verification.json`,
};

export const ARTIFACT_SIZES: Record<keyof typeof ARTIFACTS, number> = {
  wasm: 3_322_893,
  zkey: 5_386_560,
  vk: 4_387,
};

export type ArtifactKey = keyof typeof ARTIFACTS;

let eddsaPromise: Promise<Awaited<ReturnType<typeof BuildEddsa>>> | null = null;
let snarkjsPromise: Promise<typeof import("snarkjs")> | null = null;

/**
 * Fetch with progress. Calls onProgress(loaded, total) as bytes arrive.
 *
 * `expectedTotal` is the DECOMPRESSED size of the artifact (from
 * ARTIFACT_SIZES) and is authoritative. The `content-length` header
 * must NOT be used as the total: servers that gzip (GitHub Pages
 * gzips .wasm/.zkey/.json) report the COMPRESSED size there, while
 * `fetch` transparently decompresses the stream — so the reader yields
 * decompressed bytes against a compressed total. That is exactly how
 * the live app reported "Loaded 8.31 MiB of 3.77 MiB": 8.31 MiB is the
 * decompressed wasm+zkey (3,322,893 + 5,386,560 bytes) and 3.77 MiB is
 * the sum of the gzipped content-lengths (1,029,582 + 2,921,847 + 2,130).
 * Without an expected total the header is used as a fallback.
 */
export async function fetchWithProgress(
  url: string,
  onProgress: (loaded: number, total: number) => void,
  expectedTotal?: number,
): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not fetch ${url} (HTTP ${res.status})`);
  const total = expectedTotal ?? Number(res.headers.get("content-length") || 0);
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    onProgress(buf.length, total || buf.length);
    return buf;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.length;
      onProgress(loaded, total);
    }
  }
  const out = new Uint8Array(loaded);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

async function getEddsa() {
  if (!eddsaPromise) {
    eddsaPromise = import("circomlibjs").then((m) => m.buildEddsa());
  }
  return eddsaPromise;
}

async function getSnarkjs() {
  if (!snarkjsPromise) {
    // Vite resolves snarkjs to its browser ESM build for web targets.
    snarkjsPromise = import("snarkjs");
  }
  return snarkjsPromise;
}

/** Build the circuit input locally — the same fixture as proof.cjs. */
export async function buildProofInput(params: ProofInputParams) {
  const eddsa = await getEddsa();
  const F = eddsa.babyJub.F;
  const pub = eddsa.prv2pub(SECRET);
  const signature = eddsa.signPoseidon(
    SECRET,
    eddsa.poseidon([params.invoiceId, params.business, params.asset, params.face]),
  );
  const digest = BigInt(params.quote);
  return {
    invoiceId: params.invoiceId,
    face: params.face,
    business: params.business,
    asset: params.asset,
    advance: params.advance,
    quoteHi: digest >> 128n,
    quoteLo: BigInt.asUintN(128, digest),
    issuerX: F.toObject(pub[0]),
    issuerY: F.toObject(pub[1]),
    rX: F.toObject(signature.R8[0]),
    rY: F.toObject(signature.R8[1]),
    s: signature.S,
  };
}

export interface ProgressState {
  wasm: { loaded: number; total: number; done: boolean };
  zkey: { loaded: number; total: number; done: boolean };
  vk: { loaded: number; total: number; done: boolean };
}

export function emptyProgress(): ProgressState {
  const mk = (total: number) => ({ loaded: 0, total, done: false });
  return { wasm: mk(ARTIFACT_SIZES.wasm), zkey: mk(ARTIFACT_SIZES.zkey), vk: mk(ARTIFACT_SIZES.vk) };
}

/**
 * Generate and locally verify a proof. Artifacts are fetched lazily
 * (progress reported per file); proving runs single-threaded, as in
 * verification/browser-proof.md (~3.1 s on the reference machine).
 */
export async function proveInBrowser(
  params: ProofInputParams,
  onProgress: (p: ProgressState) => void,
): Promise<ProveResult> {
  const progress = emptyProgress();
  const report = () => onProgress({ ...progress });
  const [wasm, zkey, vkBytes] = await Promise.all([
    fetchWithProgress(ARTIFACTS.wasm, (loaded, total) => {
      progress.wasm = { loaded, total: total || ARTIFACT_SIZES.wasm, done: false };
      report();
    }, ARTIFACT_SIZES.wasm).then((b) => {
      progress.wasm.done = true;
      report();
      return b;
    }),
    fetchWithProgress(ARTIFACTS.zkey, (loaded, total) => {
      progress.zkey = { loaded, total: total || ARTIFACT_SIZES.zkey, done: false };
      report();
    }, ARTIFACT_SIZES.zkey).then((b) => {
      progress.zkey.done = true;
      report();
      return b;
    }),
    fetchWithProgress(ARTIFACTS.vk, (loaded, total) => {
      progress.vk = { loaded, total: total || ARTIFACT_SIZES.vk, done: false };
      report();
    }, ARTIFACT_SIZES.vk).then((b) => {
      progress.vk.done = true;
      report();
      return b;
    }),
  ]);

  const vk = JSON.parse(new TextDecoder().decode(vkBytes));
  const input = await buildProofInput(params);
  const { groth16 } = await getSnarkjs();

  const proveStart = performance.now();
  const { proof, publicSignals } = await groth16.fullProve(
    input,
    wasm,
    zkey,
    undefined,
    undefined,
    { singleThread: true },
  );
  const proveMs = performance.now() - proveStart;

  const verifyStart = performance.now();
  const localVerify = await groth16.verify(vk, publicSignals, proof);
  const verifyMs = performance.now() - verifyStart;

  const solidity: SolidityProof = {
    a: [BigInt(proof.pi_a[0]), BigInt(proof.pi_a[1])],
    b: [
      [BigInt(proof.pi_b[0][1]), BigInt(proof.pi_b[0][0])],
      [BigInt(proof.pi_b[1][1]), BigInt(proof.pi_b[1][0])],
    ],
    c: [BigInt(proof.pi_c[0]), BigInt(proof.pi_c[1])],
    signals: (publicSignals as string[]).map((s) => BigInt(s)) as SolidityProof["signals"],
  };

  return {
    proof,
    publicSignals: (publicSignals as string[]).map(String),
    solidity,
    tag: String(publicSignals[0]),
    proveMs,
    verifyMs,
    localVerify,
  };
}
