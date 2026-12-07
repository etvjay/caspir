// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

// InvoiceCloseCelo tests — Phase 4, Task 4.1 (TDD: written before
// src/contracts/InvoiceCloseCelo.sol).
//
// Fork test: run from the repo root against the Anvil fork of Celo mainnet
// (chain 42220), which carries the real USDT/cNGN token contracts:
//   forge test --match-contract InvoiceCloseCeloTest \
//     --fork-url http://127.0.0.1:8545
// FFI is on via foundry.toml (ffi = true): each test generates a fresh
// real Groth16 proof via test/gen-proof.cjs (node + snarkjs), because
// the proof binds the EIP-712 quote digest, which depends on the
// deployed contract address. No --ffi flag is needed on the command.
//
// What the fork test proves: close() settles correctly GIVEN converted
// balances already in the contract (funded here directly with fork
// USDT/cNGN via the _dealToken storage-slot helper). It does NOT prove
// that is Task 4.2's job (the full settlement flow). The recipient here is
// an Anvil test account, NOT an independent recipient and NOT RECIPIENT-DEV.

import "../src/contracts/InvoiceCloseCelo.sol";
import "../src/proof/Groth16Verifier.sol";

// IERC20 is declared at file level in InvoiceCloseCelo.sol and reused here.

// Minimal cheatcode interface (no forge-std in this repo; libs are
// node_modules only). Only the cheatcodes this test uses.
interface Vm {
    function addr(uint256 privateKey) external returns (address);
    function sign(uint256 privateKey, bytes32 digest) external returns (uint8 v, bytes32 r, bytes32 s);
    function ffi(string[] calldata commandInput) external returns (bytes memory result);
    function prank(address msgSender) external;
    function expectRevert(bytes4 revertData) external;
    function record() external;
    function accesses(address target) external returns (bytes32[] memory readSlots, bytes32[] memory writeSlots);
    function store(address target, bytes32 slot, bytes32 value) external;
    function load(address target, bytes32 slot) external returns (bytes32 value);
}

Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

// Test-only stand-in for the ERC-8004 Identity Registry (same shape as
// in test/PerQuoteBinding.t.sol): getAgentWallet returns whatever delegate
// the test sets. Added in the Task 3.2 fix round: close() is fail-closed
// now, so the in-test deployment must configure a delegate source in
// setUp or every close reverts DelegateUnset. The delegate here is the
// agent test account, so the 4.1 closes keep exactly their old behaviour.
contract MockIdentityRegistry {
    address public delegate;

    constructor(address initialDelegate) {
        delegate = initialDelegate;
    }

    function getAgentWallet(uint256 /* agentId */) external view returns (address) {
        return delegate;
    }
}

contract InvoiceCloseCeloTest {
    // Anvil default test keys — well-known, public, fork-only. Never real funds.
    uint256 constant LENDER_PK = 0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d;
    uint256 constant AGENT_PK = 0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6;
    uint256 constant RECIPIENT_PK = 0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a;

    address constant USDT = 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e;
    address constant CNGN = 0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f;

    // Fixture issuer (fixed test-vector secret from src/proof/proof.cjs).
    uint256 constant ISSUER_X = 14055244305785228081133285362552340461524792130245357136176820361743972525916;
    uint256 constant ISSUER_Y = 303932848471108007452083691844520979836913019261148595334393175411257875235;
    uint256 constant BUSINESS = 7;

    // Proof economics: face 200 cNGN, advance 160 cNGN = exactly 80% of face
    // (5 * 160,000,000 == 4 * 200,000,000). All token amounts are raw units
    // (6 decimals): 100 USDT in, 170 cNGN converted, 25 USDT excess.
    uint256 constant FACE = 200_000_000;
    uint64 constant ADVANCE = 160_000_000;
    uint256 constant AMOUNT_IN = 100_000_000;
    uint256 constant CNGN_FUNDED = 170_000_000;
    uint256 constant USDT_FUNDED = 25_000_000;

    // The live fork's agentId, for realism in the delegate-source wiring.
    // The mock registry ignores it; the fork deployment uses the real one.
    uint256 constant AGENT_ID = 10310;

    InvoiceCloseCelo settlement;
    address lender;
    address recipient;
    address agent;
    InvoiceCloseCelo.Terms terms;
    InvoiceCloseCelo.Signature lenderSig;
    InvoiceCloseCelo.Signature agentSig;
    InvoiceCloseCelo.Proof proof;
    uint256 tag;

    function setUp() public {
        lender = vm.addr(LENDER_PK);
        recipient = vm.addr(RECIPIENT_PK);
        agent = vm.addr(AGENT_PK);
        Groth16Verifier verifier = new Groth16Verifier();
        InvoiceCloseCelo.Config memory cfg = InvoiceCloseCelo.Config({
            governed: lender,
            payout: recipient,
            lenderSigner: lender,
            verifier: address(verifier),
            usdt: USDT,
            cngn: CNGN,
            issuerX: ISSUER_X,
            issuerY: ISSUER_Y,
            business: BUSINESS,
            maxInput: 1_000_000_000
        });
        settlement = new InvoiceCloseCelo(cfg);
        // Mechanical (Task 3.2 fix round 1): configure the delegate source
        // so the fail-closed close() enforces the Accept against the agent
        // test account — the 4.1 closes then keep exactly their old
        // behaviour. The mock registry is fixed (no rotation in this file).
        MockIdentityRegistry registry = new MockIdentityRegistry(agent);
        vm.prank(lender);
        settlement.setDelegateSource(address(registry), AGENT_ID);
        terms = InvoiceCloseCelo.Terms({
            amountIn: AMOUNT_IN,
            advance: ADVANCE,
            recipient: recipient,
            deadline: uint64(block.timestamp + 1 days),
            nonce: 1
        });
        _refreshQuote();
    }

    function testClosePaysExactAdvanceAndReturnsExcess() public {
        // Contract holds converted cNGN + lender USDT; recipient receives
        // exactly advance in cNGN, lender receives the USDT excess in the
        // same flow.
        _fund(CNGN_FUNDED, USDT_FUNDED);
        uint256 recipientBefore = IERC20(CNGN).balanceOf(recipient);
        uint256 lenderUsdtBefore = IERC20(USDT).balanceOf(lender);
        uint256 contractCngnBefore = IERC20(CNGN).balanceOf(address(settlement));
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertEq(IERC20(CNGN).balanceOf(recipient) - recipientBefore, ADVANCE, "recipient cNGN != advance");
        assertEq(IERC20(USDT).balanceOf(lender) - lenderUsdtBefore, USDT_FUNDED, "lender USDT excess not returned");
        assertEq(
            IERC20(CNGN).balanceOf(address(settlement)),
            contractCngnBefore - ADVANCE,
            "contract cNGN remainder wrong"
        );
        assertTrue(settlement.financed(tag), "tag not consumed");
        assertTrue(settlement.usedQuote(1), "nonce not consumed");
    }

    function testCloseRevertsWhenConvertedCngnBelowAdvance() public {
        // Converted cNGN below advance reverts the whole close — and must not
        // consume the tag/nonce, so the close can be retried after topping up.
        _fund(ADVANCE - 1, USDT_FUNDED);
        vm.expectRevert(InvoiceCloseCelo.PayoutFailed.selector);
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertTrue(!settlement.financed(tag), "failed close consumed tag");
        assertTrue(!settlement.usedQuote(1), "failed close consumed nonce");
    }

    function testCloseCannotReplaySameTagAndNonce() public {
        // Tag and nonce are consumed before external calls: a second close
        // with the same quote/proof reverts.
        _fund(CNGN_FUNDED, USDT_FUNDED);
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        vm.expectRevert(_err("TagAlreadyFinanced()"));
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
    }

    function testCloseRevertsWithWrongLenderSignature() public {
        // A quote signed by anyone other than lenderSigner (here: the agent)
        // must not authorise a close.
        bytes32 quote = settlement.quoteDigest(terms);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(AGENT_PK, quote);
        lenderSig = InvoiceCloseCelo.Signature(v, r, s);
        _fund(CNGN_FUNDED, USDT_FUNDED);
        vm.expectRevert(_err("WrongLenderSignature()"));
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertTrue(!settlement.financed(tag), "failed close consumed tag");
        assertTrue(!settlement.usedQuote(1), "failed close consumed nonce");
    }

    function testCloseRevertsWithTamperedProof() public {
        // Flipping one Groth16 proof element must fail verification.
        proof.a[0] = proof.a[0] + 1;
        _fund(CNGN_FUNDED, USDT_FUNDED);
        vm.expectRevert(_err("InvalidProof()"));
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertTrue(!settlement.financed(tag), "failed close consumed tag");
        assertTrue(!settlement.usedQuote(1), "failed close consumed nonce");
    }

    function testCloseRevertsWhenAdvanceDisagreesWithProof() public {
        // Terms advance changed after the proof was generated (the proof
        // binds advance 160 cNGN via signals[6] and the quote hi/lo
        // halves): re-sign the changed terms so the signature check passes
        // and only the proof binding can reject the close.
        terms.advance = ADVANCE + 1;
        _resignLender();
        _fund(CNGN_FUNDED, USDT_FUNDED);
        vm.expectRevert(_err("InvalidProof()"));
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertTrue(!settlement.financed(tag), "failed close consumed tag");
        assertTrue(!settlement.usedQuote(1), "failed close consumed nonce");
    }

    function testCloseRevertsForNonGovernedCaller() public {
        // Only the governed lender may call close(); any other caller
        // (here: the agent) is denied even with valid signatures/proof.
        _fund(CNGN_FUNDED, USDT_FUNDED);
        vm.expectRevert(InvoiceCloseCelo.Denied.selector);
        vm.prank(agent);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertTrue(!settlement.financed(tag), "failed close consumed tag");
        assertTrue(!settlement.usedQuote(1), "failed close consumed nonce");
    }

    function testCloseRevertsWhenAmountInExceedsMaxInput() public {
        // amountIn above maxInput (1,000,000,000 raw USDT) reverts. The
        // proof is regenerated for the changed terms and the quote
        // re-signed, so only the cap can reject the close — if the cap
        // were missing, this close would succeed.
        terms.amountIn = 1_000_000_001;
        _refreshQuote();
        _fund(CNGN_FUNDED, USDT_FUNDED);
        vm.expectRevert(InvoiceCloseCelo.Denied.selector);
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertTrue(!settlement.financed(tag), "failed close consumed tag");
        assertTrue(!settlement.usedQuote(1), "failed close consumed nonce");
    }

    // Fix-round RED: the distinct errors do not exist in the contract yet.
    // _err() computes the expected selector from the intended error
    // signature, so the suite compiles and these tests fail at runtime
    // (the close reverts Denied, not the specific reason) instead of
    // failing to compile. The GREEN commit switches each call site to
    // InvoiceCloseCelo.<Error>.selector once the contract declares them.
    function _err(string memory sig) internal pure returns (bytes4) {
        return bytes4(keccak256(bytes(sig)));
    }

    // Recompute the quote digest for the current terms, generate a fresh
    // proof bound to it, and re-sign quote + acceptance with the lender /
    // agent keys. Used when a test changes `terms` and needs everything
    // else valid, so only the check under test can reject the close.
    function _refreshQuote() internal {
        bytes32 quote = settlement.quoteDigest(terms);
        proof = _prove(FACE, BUSINESS, uint256(uint160(CNGN)), terms.advance, quote);
        tag = proof.signals[0];
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(LENDER_PK, quote);
        lenderSig = InvoiceCloseCelo.Signature(v, r, s);
        bytes32 acc = settlement.acceptanceDigest(quote, tag);
        (v, r, s) = vm.sign(AGENT_PK, acc);
        agentSig = InvoiceCloseCelo.Signature(v, r, s);
    }

    // Re-sign the current terms with the lender key only (proof untouched).
    // Used when a test changes `terms` after proof generation so the
    // signature check passes and only the proof binding can reject.
    function _resignLender() internal {
        bytes32 quote = settlement.quoteDigest(terms);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(LENDER_PK, quote);
        lenderSig = InvoiceCloseCelo.Signature(v, r, s);
    }

    function _fund(uint256 cngnAmount, uint256 usdtAmount) internal {
        _dealToken(CNGN, address(settlement), cngnAmount);
        _dealToken(USDT, address(settlement), usdtAmount);
    }

    // ERC20 deal (forge has no native deal(address,address,uint256)
    // cheatcode in 1.10.1): find the balanceOf slot by recording the storage
    // reads of a balanceOf call, then overwrite it. A candidate slot is only
    // tried if it currently holds the balance value, and is restored if
    // writing it does not move the balance — so no other storage is disturbed.
    function _dealToken(address token, address to, uint256 amount) internal {
        uint256 before = IERC20(token).balanceOf(to);
        vm.record();
        IERC20(token).balanceOf(to);
        (bytes32[] memory reads,) = vm.accesses(token);
        for (uint256 i = reads.length; i > 0; i--) {
            bytes32 slot = reads[i - 1];
            if (vm.load(token, slot) != bytes32(before)) continue;
            bytes32 prev = vm.load(token, slot);
            vm.store(token, slot, bytes32(amount));
            if (IERC20(token).balanceOf(to) == amount) return;
            vm.store(token, slot, prev);
        }
        revert("deal: balance slot not found");
    }

    // Generate a real Groth16 proof for (face, business, asset, advance, quote)
    // via node + snarkjs (test/gen-proof.cjs). The proof binds the EIP-712
    // quote digest, so it must be generated after deployment, per test.
    function _prove(uint256 face, uint256 business, uint256 asset, uint64 advance, bytes32 quote)
        internal
        returns (InvoiceCloseCelo.Proof memory p)
    {
        string[] memory cmd = new string[](7);
        cmd[0] = "node";
        cmd[1] = "test/gen-proof.cjs";
        cmd[2] = _toString(face);
        cmd[3] = _toString(business);
        cmd[4] = _toString(asset);
        cmd[5] = _toString(advance);
        cmd[6] = _toHex(quote);
        bytes memory out = vm.ffi(cmd);
        // forge hex-decodes 0x-prefixed ffi stdout, so `out` is already the
        // raw 544-byte ABI encoding (verified: out.length == 544).
        (uint256[2] memory a, uint256[2][2] memory b, uint256[2] memory c, uint256[9] memory signals) =
            abi.decode(out, (uint256[2], uint256[2][2], uint256[2], uint256[9]));
        p = InvoiceCloseCelo.Proof(a, b, c, signals);
    }

    function _toHex(bytes32 v) internal pure returns (string memory) {
        bytes16 chars = "0123456789abcdef";
        bytes memory out = new bytes(66);
        out[0] = "0";
        out[1] = "x";
        for (uint256 i = 0; i < 32; i++) {
            out[2 + i * 2] = chars[uint8(v[i]) >> 4];
            out[3 + i * 2] = chars[uint8(v[i]) & 0xf];
        }
        return string(out);
    }

    function _toString(uint256 v) internal pure returns (string memory) {
        if (v == 0) return "0";
        bytes memory b;
        while (v > 0) {
            b = abi.encodePacked(bytes1(uint8(48 + (v % 10))), b);
            v /= 10;
        }
        return string(b);
    }

    function assertEq(uint256 a, uint256 b, string memory message) internal pure {
        require(a == b, string(abi.encodePacked(message, ": ", _toString(a), " != ", _toString(b))));
    }

    function assertTrue(bool cond, string memory message) internal pure {
        require(cond, message);
    }
}
