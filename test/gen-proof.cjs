// Generates a real Groth16 80% proof and writes the ABI-encoded
// (uint256[2], uint256[2][2], uint256[2], uint256[9]) tuple as RAW BYTES
// to stdout, for consumption by forge `vm.ffi` in test/InvoiceCloseCelo.t.sol.
//
// Usage:
//   node test/gen-proof.cjs <face> <business> <asset> <advance> <quoteHex>
// All integer args are decimal except <quoteHex> (0x-prefixed hex).
// face/business/asset/advance are the circuit inputs; quote is the EIP-712
// quote digest whose hi/lo halves bind the proof to the quote.
// The fixture issuer secret is the fixed test vector from src/proof/proof.cjs.
// Run from the repo root. No mainnet, no real keys, local only.
const {fixture, prove} = require('../src/proof/proof.cjs');
const {encodeAbiParameters, parseAbiParameters} = require('viem');

(async () => {
  const [face, business, asset, advance, quote] = process.argv.slice(2);
  if (!face || !business || !asset || !advance || !quote) {
    throw new Error('usage: node test/gen-proof.cjs <face> <business> <asset> <advance> <quoteHex>');
  }
  const input = await fixture({
    face: BigInt(face),
    business: BigInt(business),
    asset: BigInt(asset),
    advance: BigInt(advance),
    quote,
    invoiceId: 1029384756n,
  });
  const {solidity: p} = await prove(input);
  const encoded = encodeAbiParameters(
    parseAbiParameters('uint256[2],uint256[2][2],uint256[2],uint256[9]'),
    [p.a.map(BigInt), p.b.map((row) => row.map(BigInt)), p.c.map(BigInt),
      p.signals.map(BigInt)]);
  process.stdout.write(Buffer.from(encoded.slice(2), 'hex'));
  await globalThis.curve_bn128?.terminate();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
