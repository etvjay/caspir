// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

// InvoiceCloseCelo — settlement contract for the Scoped-on-Celo build
// (Phase 4, Task 4.1). Port of the settlement logic of
// resources/scoped/repo/invoice-financing/InvoiceClose.sol (Sepolia).
//
// What changed vs Sepolia:
// - Chain is Celo mainnet, chain ID 42220 (EIP-712 domain uses
//   block.chainid, so this falls out on the Anvil fork / mainnet).
// - NO Uniswap swap step: the USDT -> cNGN conversion is executed BEFORE
//   close() by the Altana session key through Textile's LimitOrderReactor
//   (0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3), and close() settles from
//   the contract's already-converted cNGN balance. The Uniswap route is
//   dead on Celo (no USDT/cNGN pool; USDT/USDC pools have zero liquidity)
//   — see src/contracts/POOL_PROBE.md. Do not re-add a swap step here.
// - The payout token bound in the proof (public signal 5, `asset`) is cNGN,
//   not USDC.
// - No ENS registry / subregistry: there is no InvoiceRegistry on Celo.
//   The delegate source for the agent Accept is the ERC-8004 Identity
//   Registry (configured per deployment via setDelegateSource, Task 3.2);
//   the Altana session (Task 3.1) scopes WHO may call, not WHICH quote
//   or WHICH agent may close — see src/contracts/BINDING.md.
//
// What close() does, in order:
//  1. Settlement-integrity checks (governed caller, payout recipient,
//     non-zero advance / amountIn, amountIn cap, quote not expired,
//     tag + nonce unused).
//  2. Lender-signature check: EIP-712 Quote must recover to lenderSigner.
//  3. Agent-acceptance check: the EIP-712 Accept must recover to the
//     CURRENT delegate — the ERC-8004 agent wallet for the configured
//     agentId, read live from the Identity Registry (see currentDelegate
//     and setDelegateSource). Fail-closed: when no delegate source is
//     configured, or the registry read fails or returns zero,
//     currentDelegate() is address(0) and close() reverts DelegateUnset
//     (see the fail-closed note below).
//  4. Groth16 check against the Phase 1 verifier: issuer, business, asset
//     (cNGN), advance, and the quote hi/lo halves must match the proof's
//     public signals (signals [tag, dealBinding, issuerX, issuerY,
//     business, asset, advance, quoteHi, quoteLo]); the proof binds the
//     advance to this quote via dealBinding, and the verifier constrains
//     dealBinding = Poseidon(tag, quoteHi, quoteLo) inside the circuit.
//  5. Converted-cNGN check: the contract's cNGN balance must cover the
//     advance, else the whole close reverts (PayoutFailed) WITHOUT
//     consuming the tag/nonce, so it can be retried after topping up.
//  6. Tag + nonce are consumed BEFORE any external call.
//  7. Payout: exactly `advance` cNGN to the recipient, and the contract's
//     whole USDT balance — the unspent excess (the spent portion never
//     entered the contract; the session key forwards only unspent USDT
//     with the converted cNGN) — back to the lender (msg.sender) in the
//     same flow.
//
// Fail-closed when the delegate source is unset (Task 3.2 fix round 1):
// currentDelegate() returns address(0) when no (registry, agentId) has
// been configured, or when the registry read fails or returns zero — and
// close() then reverts DelegateUnset. There is no unbound close: a
// deployment that never calls setDelegateSource, or one whose registry
// is misconfigured, cannot settle anything. The Task 4.1 in-test
// deployments configure a source mechanically in setUp, and the fork
// Deployment.s.sol reverts without AGENT_ID. See src/contracts/BINDING.md.
// Do not present a close as fully bound until Task 5.1's negative control
// passes on the configured deployment.
//
// Verifier built from a fixture-only zkey (single-operator setup), not a
// trusted setup — never use this contract, or its verifier, for real
// financing. Local Anvil fork only; no mainnet, no real funds.
contract InvoiceCloseCelo {
    uint256 private constant HALF_ORDER = 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0;
    bytes32 private constant QUOTE = keccak256("Quote(uint256 amountIn,uint64 advance,address recipient,uint64 deadline,uint256 nonce)");
    bytes32 private constant ACCEPT = keccak256("Accept(bytes32 quote,uint256 invoiceTag)");
    bytes32 private constant DOMAIN = keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");

    struct Terms {
        uint256 amountIn;
        uint64 advance;
        address recipient;
        uint64 deadline;
        uint256 nonce;
    }
    struct Signature {
        uint8 v;
        bytes32 r;
        bytes32 s;
    }
    struct Proof {
        uint256[2] a;
        uint256[2][2] b;
        uint256[2] c;
        uint256[9] signals;
    }
    struct Config {
        address governed;
        address payout;
        address lenderSigner;
        address verifier;
        address usdt;
        address cngn;
        uint256 issuerX;
        uint256 issuerY;
        uint256 business;
        uint256 maxInput;
    }

    Config private config;
    mapping(uint256 => bool) public financed;
    mapping(uint256 => bool) public usedQuote;

    // Delegate source (Task 3.2, fix round 1): the ERC-8004 Identity
    // Registry address and agentId whose agent wallet is the current
    // delegate. Set exactly once by the governed lender via
    // setDelegateSource() — one-time, so the governed lender cannot
    // re-point it to an address it controls after deployment; read live
    // by currentDelegate(), so an agent replacement (setAgentWallet on
    // the registry) rotates the delegate with no contract change and no
    // re-pointing. Zero registry means "no source configured" — close()
    // reverts DelegateUnset in that state; see the fail-closed note in
    // the header and BINDING.md.
    address public delegateRegistry;
    uint256 public delegateAgentId;

    error Denied();
    error PayoutFailed();
    // Distinct binding failures (Task 3.2 fix round 1): a revert proves
    // the binding reason instead of sharing one generic Denied.
    error DelegateUnset();
    error QuoteExpired();
    error AcceptNotCurrentDelegate();
    error WrongQuoteHash();
    error NonceAlreadyUsed();
    error TagAlreadyFinanced();
    error WrongLenderSignature();
    error InvalidProof();
    error InvalidDelegateSource();
    error DelegateSourceAlreadySet();

    event Financed(uint256 indexed tag, bytes32 indexed quote, address indexed recipient, uint256 advance);
    event DelegateSourceSet(address indexed registry, uint256 indexed agentId);

    constructor(Config memory cfg) {
        require(
            cfg.governed != address(0) && cfg.payout != address(0) && cfg.lenderSigner != address(0)
                && cfg.verifier != address(0) && cfg.usdt != address(0) && cfg.cngn != address(0)
        );
        require(
            cfg.verifier.code.length != 0 && cfg.usdt.code.length != 0 && cfg.cngn.code.length != 0
        );
        config = cfg;
    }

    function quoteDigest(Terms calldata t) public view returns (bytes32) {
        return _typed(keccak256(abi.encode(QUOTE, t.amountIn, t.advance, t.recipient, t.deadline, t.nonce)));
    }

    function acceptanceDigest(bytes32 quote, uint256 tag) public view returns (bytes32) {
        return _typed(keccak256(abi.encode(ACCEPT, quote, tag)));
    }

    // Configure the delegate source. Only the governed lender may call it:
    // the lender is already trusted to sign quotes and call close(), and
    // the delegate source is deployment configuration, not per-close data.
    // One-time (fix round 1): once set, any further call reverts
    // DelegateSourceAlreadySet. Re-pointing is what would let the governed
    // lender collapse the two-party requirement to lender-only (set the
    // delegate to an address it controls, then close with an Accept it
    // signed itself), so it is not permitted at all. A legitimate
    // re-registration under a new agentId is NOT a reason to re-point:
    // agent replacement changes the agent wallet inside the ERC-8004
    // registry for the SAME agentId (setAgentWallet), which
    // currentDelegate() reads live — the registry + agentId pair this
    // source points at never changes. A deployment that genuinely needs a
    // different registry/agentId must be redeployed.
    // Validated: the registry must have code (a no-code/EOA address makes
    // every currentDelegate() read return zero) and agentId must be
    // non-zero, else InvalidDelegateSource.
    function setDelegateSource(address registry, uint256 agentId) external {
        if (msg.sender != config.governed) revert Denied();
        if (delegateRegistry != address(0)) revert DelegateSourceAlreadySet();
        if (agentId == 0 || registry.code.length == 0) revert InvalidDelegateSource();
        delegateRegistry = registry;
        delegateAgentId = agentId;
        emit DelegateSourceSet(registry, agentId);
    }

    // The current delegate: the ERC-8004 agent wallet for the configured
    // agentId, read live from the registry. Returns address(0) when no
    // source is configured, or when the registry read fails (unknown
    // agentId, no code at the registry) — close() then reverts
    // DelegateUnset (fail-closed when unset; see header and BINDING.md).
    function currentDelegate() public view returns (address) {
        if (delegateRegistry == address(0)) return address(0);
        try IIdentityRegistry(delegateRegistry).getAgentWallet(delegateAgentId) returns (address wallet) {
            return wallet;
        } catch {
            return address(0);
        }
    }

    function close(Terms calldata t, Signature calldata lender, Signature calldata agent, Proof calldata p)
        external
    {
        if (
            msg.sender != config.governed || t.recipient != config.payout || t.advance == 0 || t.amountIn == 0
                || t.amountIn > config.maxInput
        ) revert Denied();
        if (block.timestamp >= t.deadline) revert QuoteExpired();
        if (financed[p.signals[0]]) revert TagAlreadyFinanced();
        if (usedQuote[t.nonce]) revert NonceAlreadyUsed();
        bytes32 quote = quoteDigest(t);
        if (_recover(quote, lender) != config.lenderSigner) revert WrongLenderSignature();
        // Per-quote binding (Task 3.2, fix round 1): the Accept must
        // recover to the current delegate. Fail-closed: when no delegate
        // source is configured, or the registry read fails or returns
        // zero, delegate is address(0) and the close reverts
        // DelegateUnset — there is no unbound close. See the header and
        // BINDING.md.
        address delegate = currentDelegate();
        if (delegate == address(0)) revert DelegateUnset();
        if (_recover(acceptanceDigest(quote, p.signals[0]), agent) != delegate) {
            revert AcceptNotCurrentDelegate();
        }
        // Public signals: [0] tag, [1] dealBinding, [2] issuerX, [3] issuerY,
        // [4] business, [5] asset (cNGN), [6] advance, [7] quoteHi, [8] quoteLo.
        // The verifier itself constrains dealBinding = Poseidon(tag, quoteHi, quoteLo).
        if (p.signals[7] != uint256(quote) >> 128 || p.signals[8] != uint128(uint256(quote))) {
            revert WrongQuoteHash();
        }
        if (
            p.signals[2] != config.issuerX || p.signals[3] != config.issuerY || p.signals[4] != config.business
                || p.signals[5] != uint160(config.cngn) || p.signals[6] != t.advance
                || !IVerifier(config.verifier).verifyProof(p.a, p.b, p.c, p.signals)
        ) revert InvalidProof();
        if (IERC20(config.cngn).balanceOf(address(this)) < t.advance) revert PayoutFailed();
        // Consume tag + nonce BEFORE any external call (reentrancy guard by
        // construction: a re-entered close() for the same tag/nonce reverts TagAlreadyFinanced).
        financed[p.signals[0]] = true;
        usedQuote[t.nonce] = true;
        _payout(t);
        emit Financed(p.signals[0], quote, t.recipient, t.advance);
    }

    function _payout(Terms calldata t) private {
        IERC20 cngn = IERC20(config.cngn);
        IERC20 usdt = IERC20(config.usdt);
        if (!cngn.transfer(t.recipient, t.advance)) revert PayoutFailed();
        uint256 usdtBal = usdt.balanceOf(address(this));
        if (usdtBal > 0 && !usdt.transfer(msg.sender, usdtBal)) revert PayoutFailed();
    }

    function _typed(bytes32 hash) private view returns (bytes32) {
        bytes32 domain = keccak256(
            abi.encode(DOMAIN, keccak256("InvoiceClose"), keccak256("1"), block.chainid, address(this))
        );
        return keccak256(abi.encodePacked("\x19\x01", domain, hash));
    }

    function _recover(bytes32 digest, Signature calldata sig) private pure returns (address) {
        if (uint256(sig.s) > HALF_ORDER) return address(0);
        return ecrecover(digest, sig.v, sig.r, sig.s);
    }
}

interface IIdentityRegistry {
    function getAgentWallet(uint256 agentId) external view returns (address);
}

interface IVerifier {
    function verifyProof(uint256[2] calldata a, uint256[2][2] calldata b, uint256[2] calldata c, uint256[9] calldata signals)
        external
        view
        returns (bool);
}

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}
