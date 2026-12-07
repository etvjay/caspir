// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

// Deploy script for the Sepolia Test Naira stand-in ERC-20 (task S1b).
// Celo Sepolia ONLY. Deploys SepoliaTestNaira from the OWNER key and mints
// the supply to the lender (the governed funder) in the same run.
//
// Usage (from the repo root; owner key at run time, never printed):
//   forge script src/contracts/DeploySepoliaTestNaira.s.sol:DeploySepoliaTestNaira \
//     --rpc-url https://celo-sepolia.drpc.org --broadcast \
//     --private-keys "$(cat wallets/owner.key)" \
//     --sender 0x32DBeA56742A41fBAE70252DCd46847720086c69
//
// Env overrides (all optional):
//   MINT_TO      recipient of the mint (default: lender
//                0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78)
//   MINT_AMOUNT  raw units minted (default: 100_000_000_000 = 100,000 TNGN
//                at 6 decimals; run size needs ~1,463,462,509 raw, so this
//                leaves headroom for the S5 run and retries)
//
// The token is a STAND-IN for the cNGN leg on Sepolia ONLY — never named,
// symbolled, or described as cNGN, USDT, or a real stablecoin anywhere.
import "./SepoliaTestNaira.sol";

interface VmScript {
    function startBroadcast() external;
    function stopBroadcast() external;
    function envOr(string calldata name, address defaultValue) external returns (address);
    function envOr(string calldata name, uint256 defaultValue) external returns (uint256);
}

VmScript constant vm = VmScript(address(uint160(uint256(keccak256("hevm cheat code")))));

contract DeploySepoliaTestNaira {
    address constant LENDER_DEFAULT = 0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78;

    function run() external returns (SepoliaTestNaira deployed) {
        address mintTo = vm.envOr("MINT_TO", LENDER_DEFAULT);
        uint256 mintAmount = vm.envOr("MINT_AMOUNT", uint256(100_000_000_000));
        vm.startBroadcast();
        deployed = new SepoliaTestNaira();
        deployed.mint(mintTo, mintAmount);
        vm.stopBroadcast();
    }
}
