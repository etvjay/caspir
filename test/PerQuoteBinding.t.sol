// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

// Per-quote binding tests — Phase 3, Task 3.2 (TDD: written before the
// binding checks in src/contracts/InvoiceCloseCelo.sol).
//
// Fork test: run from the repo root against the Anvil fork of Celo mainnet
// (chain 42220), which carries the real USDT/cNGN token contracts:
//   forge test --match-contract PerQuoteBindingTest \
//     --fork-url http://127.0.0.1:8545
// FFI is on via foundry.toml (ffi = true): each test generates a fresh
// real Groth16 proof via test/gen-proof.cjs (node + snarkjs), because
// the proof binds the EIP-712 quote digest, which depends on the
// deployed contract address. No --ffi flag is needed on the command.
//
// What the tests prove: close() is bound to ONE quote and ONE delegate,
// and every binding failure reverts with a distinct reason (fix round 1),
// so a revert proves the binding reason instead of sharing one generic
// Denied with every other guard.
// - Wrong quote hash: same proof, different quote digest -> WrongQuoteHash.
//   (Already enforced by the Task 4.1 quoteHi/quoteLo check; this test
//   pins that enforcement so a later change cannot drop it silently.)
// - Expired quote: fresh proof + fresh signatures for a past deadline
//   -> QuoteExpired. (NEW in 3.2: Task 4.1 never checked the deadline.)
// - Rotated-out Accept: the delegate source points at the NEW agent, the
//   Accept is signed by the OLD agent -> AcceptNotCurrentDelegate.
//   (NEW in 3.2: Task 4.1 accepted the agent signature parameter and
//   ignored it.)
// - Tampered dealBinding: signals[1] changed -> the verifier rejects the
//   proof -> InvalidProof. Pins the Poseidon binding behaviourally: the
//   circuit constrains dealBinding = Poseidon(tag, quoteHi, quoteLo), so
//   a valid proof already proves that equality; close() pins quoteHi/quoteLo
//   to the presented quote. See src/contracts/BINDING.md.
// - Positive rotation control: after rotation, an Accept from the CURRENT
//   delegate closes and pays the exact advance. Proves the delegate
//   check denies the rotated-out agent for the binding reason, not
//   because the close is misconfigured — this is the shape Task 5.1's
//   negative control needs.
// - Unset delegate source (fix round 1, fail-closed): a deployment with
//   no delegate source set reverts DelegateUnset — close() never closes
//   unbound. The Task 4.1 in-test deployments configure a source
//   mechanically in setUp; the fork deployment script requires AGENT_ID.
// - Registry read fails / returns zero (fix round 1): a configured
//   source whose registry read fails or returns address(0) also reverts
//   DelegateUnset — misconfiguration degrades to a revert, never to an
//   unbound close.
// - setDelegateSource validation (fix round 1): a no-code registry or
//   agentId 0 reverts InvalidDelegateSource, and a second call reverts
//   DelegateSourceAlreadySet — the source is one-time, so the governed
//   lender cannot re-point it to an address it controls. Agent
//   replacement needs no re-pointing: it changes the agent wallet inside
//   the registry for the same agentId.
//
// The "current delegate" here is a mock ERC-8004 registry: the real
// agent key (0xfae2…) must never appear in a test file, so the mock
// returns a chosen Anvil test account as the delegate and rotation is a
// mock.setDelegate() call. The fork deployment wires the real registry
// (0x8004A169FB4a3325136EB29fA0ceB6D2e539a432, agentId 10310) and
// currentDelegate() is verified against it by cast; see
// src/contracts/DEPLOYMENT.md.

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

// Test-only stand-in for the ERC-8004 Identity Registry: getAgentWallet
// returns whatever delegate the test sets, so rotation is one call and no
// real agent key is needed in this file.
contract MockIdentityRegistry {
    address public delegate;

    constructor(address initialDelegate) {
        delegate = initialDelegate;
    }

    function setDelegate(address d) external {
        delegate = d;
    }

    function getAgentWallet(uint256 /* agentId */) external view returns (address) {
        return delegate;
    }
}

// Test-only stand-in whose getAgentWallet always returns address(0): the
// registry read "succeeds" but yields no delegate.
contract ZeroDelegateRegistry {
    function getAgentWallet(uint256 /* agentId */) external view returns (address) {
        return address(0);
    }
}

// Test-only stand-in whose getAgentWallet always reverts: the registry
// read fails, so currentDelegate() falls through to address(0).
contract RevertingRegistry {
    function getAgentWallet(uint256 /* agentId */) external view returns (address) {
        revert("registry down");
    }
}

contract PerQuoteBindingTest {
    // Anvil default test keys — well-known, public, fork-only. Never real funds.
    uint256 constant LENDER_PK = 0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d;
    uint256 constant AGENT_PK = 0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6;
    uint256 constant RECIPIENT_PK = 0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a;
    // Fixed stand-in for the rotated-in agent. Not an Anvil account — only
    // vm.sign/vm.addr use it, so no funds are ever needed.
    uint256 constant NEW_AGENT_PK =
        0x1111111111111111111111111111111111111111111111111111111111111111;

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

    MockIdentityRegistry registry;
    InvoiceCloseCelo settlement;
    InvoiceCloseCelo unboundSettlement;
    address lender;
    address recipient;
    address agent;
    address newAgent;
    uint256 agentPk;
    InvoiceCloseCelo.Terms terms;
    InvoiceCloseCelo.Signature lenderSig;
    InvoiceCloseCelo.Signature agentSig;
    InvoiceCloseCelo.Proof proof;
    uint256 tag;

    function setUp() public {
        lender = vm.addr(LENDER_PK);
        recipient = vm.addr(RECIPIENT_PK);
        agent = vm.addr(AGENT_PK);
        newAgent = vm.addr(NEW_AGENT_PK);
        agentPk = AGENT_PK;
        registry = new MockIdentityRegistry(agent);
        settlement = _freshSettlement();
        // Second deployment with NO delegate source set: the fail-closed
        // control. Same config, different address (hence different EIP-712
        // domain, hence its own proof + signatures in that test).
        unboundSettlement = _freshSettlement();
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

    function testCloseRevertsForWrongQuoteHash() public {
        // Same proof, different quote digest: change the terms and re-sign
        // with the lender so the signature check passes and only the
        // proof's quote binding can reject the close.
        terms.amountIn = AMOUNT_IN + 1;
        _resignLender();
        _fund(CNGN_FUNDED, USDT_FUNDED);
        vm.expectRevert(_err("WrongQuoteHash()"));
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertTrue(!settlement.financed(tag), "failed close consumed tag");
        assertTrue(!settlement.usedQuote(1), "failed close consumed nonce");
    }

    function testCloseRevertsForExpiredQuote() public {
        // Fresh proof + fresh signatures for terms whose deadline is
        // already past: the ONLY check that can reject this close is the
        // deadline. If the deadline check were missing, this close would
        // succeed and pay the advance on an expired quote.
        terms.deadline = uint64(block.timestamp - 1);
        _refreshQuote();
        _fund(CNGN_FUNDED, USDT_FUNDED);
        vm.expectRevert(_err("QuoteExpired()"));
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertTrue(!settlement.financed(tag), "failed close consumed tag");
        assertTrue(!settlement.usedQuote(1), "failed close consumed nonce");
    }

    function testCloseRevertsWhenAcceptIsNotCurrentDelegate() public {
        // Rotate the delegate to the new agent, but present an Accept
        // signed by the rotated-out (old) agent. The quote, proof, lender
        // signature and funding are all valid, so only the delegate check
        // can reject this close.
        registry.setDelegate(newAgent);
        _resignAgent();
        _fund(CNGN_FUNDED, USDT_FUNDED);
        vm.expectRevert(_err("AcceptNotCurrentDelegate()"));
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertTrue(!settlement.financed(tag), "failed close consumed tag");
        assertTrue(!settlement.usedQuote(1), "failed close consumed nonce");
    }

    function testCloseSucceedsAfterRotationWithCurrentDelegate() public {
        // Positive control for the test above: same rotation, but the
        // Accept is signed by the CURRENT delegate. The close must
        // succeed and pay the exact advance — proving the revert above is
        // the binding reason, not a misconfigured allowlist or delegate
        // source. This is the shape Task 5.1's negative control needs.
        registry.setDelegate(newAgent);
        agentPk = NEW_AGENT_PK;
        _resignAgent();
        _fund(CNGN_FUNDED, USDT_FUNDED);
        uint256 recipientBefore = IERC20(CNGN).balanceOf(recipient);
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertEq(IERC20(CNGN).balanceOf(recipient) - recipientBefore, ADVANCE, "recipient cNGN != advance");
        assertTrue(settlement.financed(tag), "tag not consumed");
        assertTrue(settlement.usedQuote(1), "nonce not consumed");
    }

    function testCloseRevertsForTamperedDealBinding() public {
        // Flip the proof's dealBinding signal: the Groth16 verifier must
        // reject the proof, because the circuit constrains dealBinding =
        // Poseidon(tag, quoteHi, quoteLo). This pins the Poseidon binding
        // behaviourally without an on-chain Poseidon implementation.
        proof.signals[1] = proof.signals[1] + 1;
        _fund(CNGN_FUNDED, USDT_FUNDED);
        vm.expectRevert(_err("InvalidProof()"));
        vm.prank(lender);
        settlement.close(terms, lenderSig, agentSig, proof);
        assertTrue(!settlement.financed(tag), "failed close consumed tag");
        assertTrue(!settlement.usedQuote(1), "failed close consumed nonce");
    }

    function testCloseRevertsWhenDelegateSourceUnset() public {
        // Fail-closed (fix round 1): a deployment with no delegate source
        // set must revert DelegateUnset, not close unbound. Before the
        // fix this close succeeded (fail-open): the Accept is signed by
        // an arbitrary key that is no delegate anywhere, yet nothing was
        // configured to check it against.
        assertEq(unboundSettlement.currentDelegate(), address(0), "unbound deployment has a delegate");
        (
            InvoiceCloseCelo.Terms memory t,
            InvoiceCloseCelo.Signature memory lSig,
            InvoiceCloseCelo.Signature memory aSig,
            InvoiceCloseCelo.Proof memory p
        ) = _prepareValidClose(unboundSettlement);
        vm.expectRevert(_err("DelegateUnset()"));
        vm.prank(lender);
        unboundSettlement.close(t, lSig, aSig, p);
        assertTrue(!unboundSettlement.financed(p.signals[0]), "failed close consumed tag");
        assertTrue(!unboundSettlement.usedQuote(1), "failed close consumed nonce");
    }

    function testCloseRevertsWhenRegistryReadReturnsZero() public {
        // The source is configured, but the registry returns address(0)
        // for the agentId: currentDelegate() is zero, so close() must
        // revert DelegateUnset rather than close unbound.
        InvoiceCloseCelo target = _freshSettlement();
        // Deploy the bad registry BEFORE the prank: vm.prank applies to
        // the very next call, and a contract creation would consume it.
        ZeroDelegateRegistry bad = new ZeroDelegateRegistry();
        vm.prank(lender);
        target.setDelegateSource(address(bad), AGENT_ID);
        assertEq(target.currentDelegate(), address(0), "zero-returning registry must yield zero delegate");
        (
            InvoiceCloseCelo.Terms memory t,
            InvoiceCloseCelo.Signature memory lSig,
            InvoiceCloseCelo.Signature memory aSig,
            InvoiceCloseCelo.Proof memory p
        ) = _prepareValidClose(target);
        vm.expectRevert(_err("DelegateUnset()"));
        vm.prank(lender);
        target.close(t, lSig, aSig, p);
        assertTrue(!target.financed(p.signals[0]), "failed close consumed tag");
        assertTrue(!target.usedQuote(1), "failed close consumed nonce");
    }

    function testCloseRevertsWhenRegistryReadFails() public {
        // Same, but the registry call reverts: currentDelegate() catches
        // it and returns address(0), so close() must revert DelegateUnset.
        InvoiceCloseCelo target = _freshSettlement();
        // Deploy the bad registry BEFORE the prank: vm.prank applies to
        // the very next call, and a contract creation would consume it.
        RevertingRegistry bad = new RevertingRegistry();
        vm.prank(lender);
        target.setDelegateSource(address(bad), AGENT_ID);
        assertEq(target.currentDelegate(), address(0), "failing registry read must yield zero delegate");
        (
            InvoiceCloseCelo.Terms memory t,
            InvoiceCloseCelo.Signature memory lSig,
            InvoiceCloseCelo.Signature memory aSig,
            InvoiceCloseCelo.Proof memory p
        ) = _prepareValidClose(target);
        vm.expectRevert(_err("DelegateUnset()"));
        vm.prank(lender);
        target.close(t, lSig, aSig, p);
        assertTrue(!target.financed(p.signals[0]), "failed close consumed tag");
        assertTrue(!target.usedQuote(1), "failed close consumed nonce");
    }

    function testSetDelegateSourceRevertsForNoCodeRegistry() public {
        // An EOA (no code) as the registry must be rejected: a no-code
        // registry makes every currentDelegate() read return zero, which
        // would silently unbind every close — or, fail-closed, brick the
        // deployment. Either way the setter must not accept it.
        address noCode = address(0x000000000000000000000000000000000000dEaD);
        vm.expectRevert(_err("InvalidDelegateSource()"));
        vm.prank(lender);
        unboundSettlement.setDelegateSource(noCode, AGENT_ID);
    }

    function testSetDelegateSourceRevertsForZeroAgentId() public {
        // agentId 0 is never a registered agent; accepting it would make
        // the source point at nothing.
        vm.expectRevert(_err("InvalidDelegateSource()"));
        vm.prank(lender);
        unboundSettlement.setDelegateSource(address(registry), 0);
    }

    function testSetDelegateSourceRevertsOnSecondCall() public {
        // One-time (fix round 1): the source is already set in setUp, so
        // any further call reverts — including a re-point to a different
        // registry, which is what would let the governed lender collapse
        // the two-party requirement to lender-only. Agent replacement
        // needs no re-pointing: it changes the agent wallet inside the
        // registry for the same agentId (see BINDING.md §5).
        MockIdentityRegistry other = new MockIdentityRegistry(newAgent);
        vm.expectRevert(_err("DelegateSourceAlreadySet()"));
        vm.prank(lender);
        settlement.setDelegateSource(address(other), AGENT_ID);
        assertEq(settlement.delegateRegistry(), address(registry), "second set must not re-point the source");
        assertEq(settlement.delegateAgentId(), AGENT_ID, "second set must not change the agentId");
    }

    // Fix-round RED: the distinct errors do not exist in the contract yet.
    // _err() computes the expected selector from the intended error
    // signature, so the suite compiles and these tests fail at runtime
    // (the close succeeds / the setter accepts) instead of failing to
    // compile. The GREEN commit switches each call site to
    // InvoiceCloseCelo.<Error>.selector once the contract declares them.
    function _err(string memory sig) internal pure returns (bytes4) {
        return bytes4(keccak256(bytes(sig)));
    }

    // Deploy a fresh settlement with the standard test config (same
    // values as setUp). Used for the registry-failure tests, which need
    // their own deployment per bad registry.
    function _freshSettlement() internal returns (InvoiceCloseCelo) {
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
        return new InvoiceCloseCelo(cfg);
    }

    // Build a fully valid close (fresh terms, fresh proof, lender + agent
    // signatures, contract funded) for an arbitrary deployment, without
    // calling close(). The caller sets the revert expectation and calls
    // close() itself, so expectRevert applies to the close and nothing
    // earlier.
    function _prepareValidClose(InvoiceCloseCelo target)
        internal
        returns (
            InvoiceCloseCelo.Terms memory t,
            InvoiceCloseCelo.Signature memory lSig,
            InvoiceCloseCelo.Signature memory aSig,
            InvoiceCloseCelo.Proof memory p
        )
    {
        t = InvoiceCloseCelo.Terms({
            amountIn: AMOUNT_IN,
            advance: ADVANCE,
            recipient: recipient,
            deadline: uint64(block.timestamp + 1 days),
            nonce: 1
        });
        bytes32 quote = target.quoteDigest(t);
        p = _prove(FACE, BUSINESS, uint256(uint160(CNGN)), t.advance, quote);
        uint256 localTag = p.signals[0];
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(LENDER_PK, quote);
        lSig = InvoiceCloseCelo.Signature(v, r, s);
        bytes32 acc = target.acceptanceDigest(quote, localTag);
        (v, r, s) = vm.sign(AGENT_PK, acc);
        aSig = InvoiceCloseCelo.Signature(v, r, s);
        _dealToken(CNGN, address(target), CNGN_FUNDED);
        _dealToken(USDT, address(target), USDT_FUNDED);
    }

    // Recompute the quote digest for the current terms, generate a fresh
    // proof bound to it, and re-sign quote + acceptance with the lender /
    // current agent keys. Used when a test changes `terms` and needs
    // everything else valid, so only the check under test can reject.
    function _refreshQuote() internal {
        bytes32 quote = settlement.quoteDigest(terms);
        proof = _prove(FACE, BUSINESS, uint256(uint160(CNGN)), terms.advance, quote);
        tag = proof.signals[0];
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(LENDER_PK, quote);
        lenderSig = InvoiceCloseCelo.Signature(v, r, s);
        _resignAgent();
    }

    // Re-sign the current terms with the lender key only (proof untouched).
    function _resignLender() internal {
        bytes32 quote = settlement.quoteDigest(terms);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(LENDER_PK, quote);
        lenderSig = InvoiceCloseCelo.Signature(v, r, s);
    }

    // Re-sign the acceptance with the current agent key only (proof and
    // lender signature untouched). The agent key is `agentPk`, so a test
    // rotates by changing `agentPk` (and the mock delegate) then calling
    // this.
    function _resignAgent() internal {
        bytes32 quote = settlement.quoteDigest(terms);
        bytes32 acc = settlement.acceptanceDigest(quote, tag);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(agentPk, acc);
        agentSig = InvoiceCloseCelo.Signature(v, r, s);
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

    function assertEq(address a, address b, string memory message) internal pure {
        require(a == b, message);
    }

    function assertTrue(bool cond, string memory message) internal pure {
        require(cond, message);
    }
}
