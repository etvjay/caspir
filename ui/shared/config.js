// Shared facts for the product UI — ONE source per fact.
//
// The product name is a single constant: change PRODUCT_NAME and the
// landing, app and docs all follow. The name is DECIDED (Caspir,
// Jason 2026-12-07); nothing here renames the repo, the files, or
// the ERC-8021 tag (operative suffix [celo_b836e07bbac8 assigned,
// celo_b4f5e7ee7c29 repo-derived from etvjay/caspir]; see
// src/attribution/TAG.md).
// No address, hash or figure in this file is typed from memory: every
// value comes from the repo's evidence (see SOURCES below) and is
// labelled recorded where it is not a live read.
//
// Pure data only: no DOM, no network, no secrets. Safe to import in
// Node (docs build) and in the browser.

export const PRODUCT_NAME = "Caspir"; // DECIDED by Jason 2026-12-07. Single source of truth: change this one constant to rename everywhere.
// Brand voice: Casper-the-ghost — the document is invisible like a ghost, only the proof appears. zk privacy: the proof is public, the document is never revealed.
export const PRODUCT_TAGLINE = "Private documents. Public proof. Paid in local money.";
export const PRODUCT_LEDE = "Prove the fact, not the file. Scope the key, not the wallet. Pay in the money people spend.";
export const NAME_CANDIDATES = [
  { name: "zkVeil", why: "Says both halves in one word: zk proof, veiled document." },
  { name: "Veil", why: "The document stays veiled; only the proof is seen." },
  { name: "Vouch", why: "The proof vouches for the fact without showing the file." },
  { name: "Witness", why: "The chain witnesses the proof, never the document." },
  { name: "Whisper", why: "The proof is whispered; the document never speaks." },
  { name: "Hush", why: "Short, privacy-first; the document stays hushed." },
  { name: "Cipher", why: "The document stays enciphered; only the proof is public." },
  { name: "Shroud", why: "The document stays shrouded; the proof stands in the open." },
  { name: "Underwrite", why: "The financing verb — underwrite the advance on a proof, not a file." },
];

// zk framing (Jason, 2026-12-07): the privacy is zero-knowledge.
// Headline direction: "Prove it without showing it."
export const ZK_FRAMING = {
  headline: "Prove it without showing it.",
  proofLine: "The Groth16 proof reveals one fact — the advance is at most 80% of the face — and nothing else about the document. The proof is public; the document is never revealed.",
  documentLine: "The document never leaves the business. Only the proof leaves the device.",
};

// Chains. Sepolia is the live network in this build. Mainnet writes
// are DISABLED in the app (pre-flight read-only checks only).
export const CHAINS = {
  sepolia: {
    id: 11142220,
    name: "Celo Sepolia",
    rpc: "https://celo-sepolia.drpc.org",
    explorer: "https://sepolia.celoscan.io",
  },
  mainnet: {
    id: 42220,
    name: "Celo",
    rpc: "https://forno.celo.org",
    explorer: "https://celoscan.io",
  },
};

// Live Sepolia contracts (verification/sepolia-run.md §1).
export const CONTRACTS = {
  sepolia: {
    verifier: "0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486",
    settlement: "0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C",
    tngn: "0x3D9B49d4730eB8882c793d7750187B74eE26fb88", // "Sepolia Test Naira" stand-in, NOT cNGN
    usdt: "0xd077A400968890Eacc75cdc901F0356c943e4fDb", // real Sepolia USDT, 6 decimals
    registry: "0x8004A818BFB912233c491871b3d84c89A494BD9e", // ERC-8004 "AgentIdentity"
    selfRegistry: "0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379", // SelfAgentRegistry, NOT ERC-8004
  },
  mainnet: {
    usdt: "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e",
    cngn: "0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f",
    registry: "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432", // ERC-8004 mainnet
    textileReactor: "0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3",
  },
};

// Wallets (public addresses only; keys never leave wallets/*.key).
export const WALLETS = {
  agent: "0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17",
  lender: "0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78",
  owner: "0x32DBeA56742A41fBAE70252DCd46847720086c69",
  exporter: "0x98CcB63d6d1aE2CF3571a4B6615FD207c39e24F1",
  taker: "0xC964aDd6Bd284CFF20A9dB6643e3eE65377092cd",
  recipientDev: "0xC933D26230F9D2124b315b037c71d7DC7271EFBF", // TEST/DEV ONLY, not independent
};

export const SEPOLIA_AGENT_ID = 1252;

// Recorded evidence. Every figure is a recorded Sepolia fact with its
// tx hash; the UI must label these "Recorded — Celo Sepolia" and link
// the hash to the explorer. Nothing here is a mainnet claim.
export const EVIDENCE = {
  recordedRun: {
    label: "Recorded Sepolia run",
    closeTx: "0x9b7511b4e2e6944751bb7da2dc26efc7c3ae41d8ab7db19c1a38436bf1c88701",
    closeBlock: 43336158,
    fundingTx: "0x32da1af9e93f81cd2452b19cd207582ec52fd5c5b3b2c0fff4a000bbfe93fdce",
    fundingBlock: 43336157,
    amountInRaw: 1_000_000, // 1 USDT, 6 decimals
    faceRaw: 1_829_328_137,
    advanceRaw: 1_463_462_509, // exactly 80% of face (1,463,462,509.6 >= advance)
    advanceDisplay: "1,463.46 TNGN",
    quoteDigest: "0x4a0f5359b9493d5e3cf1ae29eeff306d03fb8c013763952a6fedf83b4c43ae2a",
    // Run tag + nonce, so live reads need not carry them (sepolia-run.md §3).
    tag: "3653462144775029696539141870670799995472323142835448910185303990296268158485",
    nonce: "1796620133634",
    // Close executed by the lender EOA (Altana fallback), NOT a session key.
    closeBy: "lender EOA (Altana fallback)",
  },
  replacementClose: {
    label: "Replacement-agent close (Sepolia, Job 2)",
    closeTx: "0xa6014ef065aa306ea65ad4cf59545c326f0135065c9452a2937cbfdb1eafc2a7",
    closeBlock: 43339517,
    rotationTx: "0x9d010f857e26a2ea812bcaf4f414b8fb2d5a61ff790251142eab8c24daef4b26",
    rotateBackTx: "0x05ab796e1e5db9b80549df986298801354fff343df07d88d2c98b34710b53940",
    oldAgentDenialTx: "0xdac5635c8600490ee8a632a34fab9bade7283cbf5187f46d65c672e7493865a2",
    oldAgentDenial: "AcceptNotCurrentDelegate",
  },
  registration: {
    agentId: 1252,
    registerTx: "0xef06faff0c3b9d4669ac58d6889685159ad6ab08263ac9314859a49aebeb0db4",
    registerBlock: 43332109,
    setAgentUriTx: "0xa7cfc30f6eb16f02c5a8d6f84035e22b58772bb703568b4cbc50a117b642885b",
    setAgentUriBlock: 43332111,
  },
  textilePreview: {
    // Indicative preview only, NOT a firm quote, NOT a swap.
    label: "Textile RFQ preview (indicative)",
    oneUsdtToCngn: "1,463.462509",
    feeUsdt: "0.000199",
  },
  tag: {
    // Operative for the mainnet flip (src/attribution/TAG.md): assigned
    // code FIRST, repo code second. The old provisional is superseded
    // for credit purposes; the fork probe below still decodes to it.
    assigned: "celo_b836e07bbac8",
    repo: "celo_b4f5e7ee7c29",
    provisional: "celo_6da5a2dee2e2",
    forkProbeTx: "0x0f19c49c015d17add223eea9395f96373a832d18d3261deaf07c86f19d33fc1c",
    forkProbeBlock: 84700605,
  },
  sepoliaSpendTotal: "≈ 0.40 CELO (testnet)",
};

// Honest limits — shown on the landing and docs, never hidden.
export const LIMITS = [
  { title: "Sepolia is not a closed loop", body: "Textile has no Celo Sepolia corridor, so the recorded run settles in stand-in TNGN, not real cNGN. The conversion is mainnet-only." },
  { title: "No live Altana session", body: "The session key is designed, not granted. The Sepolia relay refuses on an auth-item nonce; mainnet needs ~20–22 CELO. Recorded closes were executed by the lender EOA." },
  { title: "Fixture-only verifier", body: "The Groth16 verifier is built from a single-operator fixture zkey, not a trusted setup. Never use it for real financing." },
  { title: "Test recipient only", body: "Recorded payouts went to a team-generated test address (RECIPIENT-DEV), not a named, consented, independent recipient." },
  { title: "No mainnet transaction yet", body: "Every hash on this site is a Celo Sepolia or Anvil-fork hash. Nothing has run on Celo mainnet." },
  { title: "Tag: assigned + repo suffix", body: "The operative suffix is [celo_b836e07bbac8 (Loops-assigned), celo_b4f5e7ee7c29 (repo-derived from etvjay/caspir)]; the old provisional celo_6da5a2dee2e2 is superseded for credit purposes. See src/attribution/TAG.md." },
];

// SOURCES: README.md (leg table), verification/sepolia-run.md (§1–§6),
// verification/testnet-coverage.md, verification/job2-fork-only-sepolia.md,
// verification/altana-mainnet-quote.md, src/attribution/TAG.md.
