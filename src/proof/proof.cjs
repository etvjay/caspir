// Groth16 80% proof — prove/verify interface for the scoped-celo build.
// Circuit: src/proof/invoice.circom (byte-identical to the Sepolia source).
// Artifacts live in this directory (see README.md); override with
// SCOPED_CELO_PROOF_DIR. No mainnet, no real keys, local only.
const {join} = require('node:path');
const {readFile} = require('node:fs/promises');
const {groth16} = require('snarkjs');
const {buildEddsa} = require('circomlibjs');

const DIR = process.env.SCOPED_CELO_PROOF_DIR || __dirname;

// Fixed test-vector secret (same as the Sepolia build). Fixture only.
const SECRET = Buffer.alloc(32, 12);

async function fixture({invoiceId = 1029384756n, face = 100n, business = 7n, asset = 8n,
  advance = 80n, quote = '0x1234', secret = SECRET} = {}) {
  const eddsa = await buildEddsa();
  const F = eddsa.babyJub.F;
  const pub = eddsa.prv2pub(secret);
  const signature = eddsa.signPoseidon(secret, eddsa.poseidon([invoiceId, business, asset, face]));
  const digest = BigInt(quote);
  return {invoiceId, face, business, asset, advance,
    quoteHi: digest >> 128n, quoteLo: BigInt.asUintN(128, digest),
    issuerX: F.toObject(pub[0]), issuerY: F.toObject(pub[1]),
    rX: F.toObject(signature.R8[0]), rY: F.toObject(signature.R8[1]), s: signature.S};
}

async function prove(input, dir = DIR) {
  // Await the input so prove(fixture({...})) works with the async fixture.
  input = await input;
  const {proof, publicSignals} = await groth16.fullProve(input,
    join(dir, 'invoice_js/invoice.wasm'), join(dir, 'invoice.zkey'),
    undefined, undefined, {singleThread: true});
  return {proof, publicSignals, solidity: {
    a: proof.pi_a.slice(0, 2),
    b: proof.pi_b.slice(0, 2).map((pair) => [pair[1], pair[0]]),
    c: proof.pi_c.slice(0, 2), signals: publicSignals,
  }};
}

async function verify(proof, publicSignals, dir = DIR) {
  const vk = JSON.parse(await readFile(join(dir, 'verification.json'), 'utf8'));
  return groth16.verify(vk, publicSignals, proof);
}

module.exports = {fixture, prove, verify};

if (require.main === module) {
  const [mode, business, asset, advance, quote] = process.argv.slice(2);
  (async () => {
    const input = await fixture({invoiceId: 1029384756n, face: 200000000n,
      business: BigInt(business), asset: BigInt(asset), advance: BigInt(advance), quote,
      secret: SECRET});
    const {parseAbiParameters, encodeAbiParameters} = require('viem');
    if (mode === 'issuer') {
      console.log(encodeAbiParameters(parseAbiParameters('uint256,uint256'),
        [input.issuerX, input.issuerY]));
    } else if (mode === 'proof') {
      const {solidity: p} = await prove(input);
      console.log(encodeAbiParameters(
        parseAbiParameters('uint256[2],uint256[2][2],uint256[2],uint256[9]'),
        [p.a.map(BigInt), p.b.map((row) => row.map(BigInt)), p.c.map(BigInt),
          p.signals.map(BigInt)]));
    } else throw new Error('Unknown fixture command');
  })().catch((e) => { console.error(e.message); process.exitCode = 1; });
}
