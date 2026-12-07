// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

// Deployment script for InvoiceCloseCelo (Phase 4, Task 4.1).
// Anvil fork only; no mainnet, no real funds, no real keys.
//
// Funding model (review Important 1, fix round 1): close() refunds the
// contract's WHOLE USDT balance as the unspent excess — correct only if
// the session key forwards just unspent USDT with the converted cNGN.
// See src/contracts/FUNDING_MODEL.md for the invariant, the
// over-refund failure mode, and the Task 4.2 acceptance gate.
//
// Usage (from the repo root):
//   forge script src/contracts/Deployment.s.sol:DeployInvoiceCloseCelo \
//     --rpc-url http://127.0.0.1:8545 --unlocked \
//     --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --broadcast
//
// Env overrides (all optional; defaults are the Anvil-fork values):
//   VERIFIER       Phase 1 Groth16Verifier address
//                  (default: the Task 3.2 fork deployment 0x7Cf4be31f546c04787886358b9486ca3d62B9acf)
//   GOVERNED       lender address that may call close() (default: Anvil account 1)
//   PAYOUT         recipient address close() pays (default: Anvil account 2)
//   LENDER_SIGNER  EIP-712 quote signer (default: GOVERNED)
//   BUSINESS       business value the issuer attested to (default: 7, the fixture)
//   MAX_INPUT      max USDT amountIn per close, raw units (default: 1_000_000_000 = 1000 USDT)
//   DELEGATE_REGISTRY  ERC-8004 Identity Registry for the Accept delegate
//                  (default: Celo mainnet 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432)
//   AGENT_ID       ERC-8004 agentId whose wallet is the current delegate
//                  (REQUIRED — the script reverts without it. There is no
//                  unbound deployment: close() is fail-closed, so a
//                  deployment with no delegate source could never settle.
//                  Always pass the live fork agentId, e.g. AGENT_ID=10310.)
//   USDT           USDT token address (default: Celo mainnet USDT
//                  0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e). Sepolia
//                  override (task S1b): real Sepolia USDT
//                  0xd077A400968890Eacc75cdc901F0356c943e4fDb.
//   CNGN           cNGN token address (default: Celo mainnet cNGN
//                  0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f). Sepolia
//                  override (task S1b): the "Sepolia Test Naira" / TNGN
//                  stand-in ERC-20 — Sepolia ONLY, NOT cNGN, NOT a real
//                  stablecoin. A Sepolia close settles in stand-in TNGN.
//
// After deploying, the script calls setDelegateSource(registry, agentId)
// as the governed lender (a second broadcast as GOVERNED; needs --unlocked
// on the Anvil fork). AGENT_ID is required: without a delegate source
// close() reverts DelegateUnset on every close (fail-closed).
//
// Issuer X/Y default to the fixture test-vector issuer from
// src/proof/proof.cjs (secret = Buffer.alloc(32, 12)). A production
// deployment must use the real issuer's key and its business value.
// The verifier is built from a fixture-only zkey (single-operator setup),
// not a trusted setup — never use this deployment for real financing.
import "./InvoiceCloseCelo.sol";

interface VmScript {
    function startBroadcast() external;
    function startBroadcast(address signer) external;
    function stopBroadcast() external;
    function envOr(string calldata name, address defaultValue) external returns (address);
    function envOr(string calldata name, uint256 defaultValue) external returns (uint256);
}

VmScript constant vm = VmScript(address(uint160(uint256(keccak256("hevm cheat code")))));

contract DeployInvoiceCloseCelo {
    address constant USDT = 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e;
    address constant CNGN = 0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f;
    address constant VERIFIER_DEFAULT = 0x7Cf4be31f546c04787886358b9486ca3d62B9acf;
    address constant GOVERNED_DEFAULT = 0x70997970C51812dc3A010C7d01b50e0d17dc79C8;
    address constant PAYOUT_DEFAULT = 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC;
    address constant IDENTITY_REGISTRY = 0x8004A169FB4a3325136EB29fA0ceB6D2e539a432;
    uint256 constant ISSUER_X = 14055244305785228081133285362552340461524792130245357136176820361743972525916;
    uint256 constant ISSUER_Y = 303932848471108007452083691844520979836913019261148595334393175411257875235;

    function run() external returns (InvoiceCloseCelo deployed) {
        address governed = vm.envOr("GOVERNED", GOVERNED_DEFAULT);
        InvoiceCloseCelo.Config memory cfg = InvoiceCloseCelo.Config({
            governed: governed,
            payout: vm.envOr("PAYOUT", PAYOUT_DEFAULT),
            lenderSigner: vm.envOr("LENDER_SIGNER", governed),
            verifier: vm.envOr("VERIFIER", VERIFIER_DEFAULT),
            usdt: vm.envOr("USDT", USDT),
            cngn: vm.envOr("CNGN", CNGN),
            issuerX: ISSUER_X,
            issuerY: ISSUER_Y,
            business: vm.envOr("BUSINESS", uint256(7)),
            maxInput: vm.envOr("MAX_INPUT", uint256(1_000_000_000))
        });
        vm.startBroadcast();
        deployed = new InvoiceCloseCelo(cfg);
        vm.stopBroadcast();
        // Bind the close to the current delegate (Task 3.2, fix round 1).
        // The setter is governed-only, so this is a second broadcast as
        // the governed lender. AGENT_ID is required — a deployment with
        // no delegate source can never close (fail-closed; see BINDING.md).
        uint256 agentId = vm.envOr("AGENT_ID", uint256(0));
        if (agentId == 0) revert("AGENT_ID is required: deployment must wire a delegate source");
        vm.startBroadcast(governed);
        deployed.setDelegateSource(vm.envOr("DELEGATE_REGISTRY", IDENTITY_REGISTRY), agentId);
        vm.stopBroadcast();
    }
}
