// Node-global shims the browser build needs. Must be imported FIRST in
// main.tsx, before any module that (transitively) imports snarkjs or
// circomlibjs.
//
// snarkjs 0.7.6's browser ESM build and ffjavascript reference the
// global `Buffer` (180 references in build/browser.esm.js) — Vite does
// not polyfill Node globals. Without this, generating a proof in the
// app throws "Buffer is not defined" (reproduced 2026-12-07 in
// headless Chromium; the UMD bundle path in
// verification/browser-proof.html is unaffected because it ships its
// own shim). `buffer` is the standard browser Buffer implementation.
import { Buffer } from "buffer";

if (typeof globalThis.Buffer === "undefined") {
  globalThis.Buffer = Buffer;
}
