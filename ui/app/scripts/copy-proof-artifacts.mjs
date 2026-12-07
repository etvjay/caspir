// Copy the Groth16 proving artifacts from the repo into public/proof/.
//
// The artifacts are public proving parameters, not secrets (~9.7 MB
// first load: invoice.wasm 3.17 MiB + invoice.zkey 5.14 MiB +
// verification.json + snarkjs bundle). They live once in
// src/proof/; this script copies them at predev/prebuild time so the
// app serves them from its own origin. public/proof/ is gitignored —
// never commit the copies.
import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoDir = join(appDir, "..", "..");
const src = join(repoDir, "src", "proof");
const dest = join(appDir, "public", "proof");

const FILES = [
  ["invoice_js", "invoice.wasm"],
  ["invoice.zkey"],
  ["verification.json"],
];

await mkdir(join(dest, "invoice_js"), { recursive: true });
for (const parts of FILES) {
  await copyFile(join(src, ...parts), join(dest, ...parts));
  console.log(`proof artifact: ${parts.join("/")} -> public/proof/${parts.join("/")}`);
}
