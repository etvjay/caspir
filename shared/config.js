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

// Chains. Celo mainnet is the live network in this build: the recorded
// run settled there (agentId 10324, close block 84728836). Sepolia is
// the rehearsal network.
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

// Live Sepolia contracts (verification/sepolia-run.md §1). The
// rehearsal network — the recorded Sepolia run is in EVIDENCE below.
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
    verifier: "0x6de72d84A3b6F8E9E053D4B97790613aa0FD4a01", // Groth16 verifier, block 84727346
    settlement: "0x8a7255018e7b707a7d49ce052bbc9a5b884f2930", // InvoiceCloseCelo, block 84728573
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
  recipient: "0x60fca230712c9b6aeedb96245d192198fc41ca9e", // Simeon Jude — named independent recipient, mainnet payout
  recipientDev: "0xC933D26230F9D2124b315b037c71d7DC7271EFBF", // TEST/DEV ONLY, not independent
};

export const MAINNET_AGENT_ID = 10324;

// Recorded evidence — Celo mainnet. Every figure is a recorded mainnet
// fact with its tx hash; the UI must label these "Recorded — Celo
// mainnet" and link the hash to celoscan.io. Sources:
// verification/mainnet-verifier.json, mainnet-settlement.json,
// mainnet-swap.json, mainnet-close.json.
export const MAINNET_EVIDENCE = {
  registration: {
    agentId: 10324,
    // Full register-tx hash is NOT on file: commit 860e7ac records only
    // the 0xebb98ecc… prefix. The rest is not written here — do not
    // invent it. ownerOf(10324) and getAgentWallet(10324) both read
    // back as the agent wallet, which is the verified fact.
    registerTx: "0xebb98ecc…", // prefix only — full hash not recorded
    setAgentUriTx: "0xa3a7cf73039adca0a833c4e7e4ec8ddb87b673c3a932febd47343be3052eda5e", // first tagged tx (Loops-confirmed)
    registry: "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432",
  },
  verifier: {
    address: "0x6de72d84A3b6F8E9E053D4B97790613aa0FD4a01",
    deployTx: "0x2461a6c759d92d64bbae6b6c3cc7f65abcc0139d4cf8c2765ebff5a74c73b5bd",
    deployBlock: 84727346,
    bytecodeSha256: "7a2bfb66d7ed4fdaf814750695384943b6536dc3ff8f9cd033e1872799d955ca",
    fixtureOnlyZkey: true,
    proofLiveOk: true, // fresh 1 USDT proof verifies live on mainnet
    proofTamperedOk: false,
  },
  settlement: {
    address: "0x8a7255018e7b707a7d49ce052bbc9a5b884f2930",
    deployTx: "0xa7ba34da4fb407046d508637aa58e43eae241e95a1b7018a74647f0d694d8da9",
    deployBlock: 84728573,
    setDelegateSourceTx: "0x7059ae593d36ada64b4ebcc4a757154260d7a90c82a6e0e636815c2c41f8d1d5",
    setDelegateSourceBlock: 84728575,
    delegate: "0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17", // agent wallet, agentId 10324
    delegateAgentId: 10324,
    governed: "0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78",
    lenderSigner: "0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78",
  },
  swap: {
    label: "Textile swap — FILLED (mainnet)",
    rfqId: "rfq_o4sbOZkhtQ9hxPu9",
    sellRaw: 1_000_000, // 1 USDT, 6 decimals
    buyRaw: 1_463_719_612, // cNGN, 6 decimals
    rateCngnPerUsdt: 1463.719612,
    feeRaw: 199,
    swapTx: "0x60d1d6cf13c30b51f680ce1768bb133bd85500ece99340c74e5dd54f341d518f",
    swapBlock: 84728191,
  },
  close: {
    label: "Recorded — Celo mainnet",
    fundTx: "0x143b901ceb877fcd0cb7345f65317b90ed77c8b1f02bda04780ca28fc93693d9",
    fundBlock: 84728632,
    closeTx: "0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855",
    closeBlock: 84728836,
    faceRaw: 1_829_649_515,
    advanceRaw: 1_463_719_612, // exactly 80% of face
    advanceDisplay: "1,463,719,612 cNGN",
    quoteDigest: "0x6fec5c445f3524abbb58e8ca40b47638a05831af347c99e323cecc1ce0988ff6",
    invoiceId: "20261207003",
    recipientGainRaw: 1_463_719_612, // Simeon Jude gained exactly this much cNGN
    settlementCngnAfter: 0,
    settlementUsdtAfter: 0,
    financedTag: true,
    nonceUsed: true,
    financedEventPresent: true,
    // Run tag / nonce (uint256, decimal) for live reads.
    tag: "13099952729110806093590040313341500821220551162107029374779417861913350330025",
    nonce: "112218075562459886729988509627449383591390836787434985079024784482565003548546",
    // Close executed by the lender EOA (Altana fallback), NOT a session key.
    closeBy: "lender EOA (Altana fallback)",
  },
};

export const SEPOLIA_AGENT_ID = 1252;

// Recorded evidence — Celo Sepolia REHEARSAL. Every figure is a
// recorded Sepolia fact with its tx hash; the UI must label these
// "Recorded — Celo Sepolia (rehearsal)" and link the hash to the
// Sepolia explorer. The live mainnet run is MAINNET_EVIDENCE above.
// Nothing here is a mainnet claim.
export const EVIDENCE = {
  recordedRun: {
    label: "Recorded Sepolia run — rehearsal",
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

// Record of the run's bounds — repo record only (README, SUBMISSION,
// evidence/), never on the website. The landing page, the app, and the
// docs show only what works.
export const LIMITS = [
  { title: "Sepolia is not a closed loop", body: "Textile has no Celo Sepolia corridor, so the recorded Sepolia run settles in stand-in TNGN, not real cNGN. The conversion is mainnet-only." },
  { title: "No live Altana session", body: "The Altana grant failed on mainnet — the relay refused with 'Invalid auth item nonce' and 0 CELO was spent — and the Sepolia relay refused the same way. The session key is designed, not granted. Recorded closes were executed by the lender EOA." },
  { title: "No Self scan — no proof of human", body: "A Self session was started, but it binds a fresh key, not the agent key, and no passport scan was ever done. No Self attestation exists and there is no Self agentId on any chain. The agent's identity on mainnet is the ERC-8004 registration (agentId 10324) alone. Track 3 (Self Agent ID) is not enterable as things stand." },
  { title: "Fixture-only verifier", body: "The Groth16 verifier is built from a single-operator fixture zkey, not a trusted setup. Never use it for real financing." },
  { title: "Sepolia payouts were test-only", body: "Sepolia payouts went to a team-generated test address (RECIPIENT-DEV), not a named, consented, independent recipient. The mainnet payout went to named independent recipient Simeon Jude (0x60fca230…), who gained exactly 1,463,719,612 cNGN." },
  { title: "Tag: assigned + repo suffix", body: "The operative suffix is [celo_b836e07bbac8 (Loops-assigned), celo_b4f5e7ee7c29 (repo-derived from etvjay/caspir)]; the old provisional celo_6da5a2dee2e2 is superseded for credit purposes. See src/attribution/TAG.md." },
];

// SOURCES: README.md (leg table), verification/sepolia-run.md (§1–§6),
// verification/testnet-coverage.md, verification/job2-fork-only-sepolia.md,
// verification/altana-mainnet-quote.md, verification/mainnet-verifier.json,
// verification/mainnet-settlement.json, verification/mainnet-swap.json,
// verification/mainnet-close.json, src/attribution/TAG.md.
