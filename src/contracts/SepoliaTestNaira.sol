// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

// SepoliaTestNaira — STAND-IN ERC-20 for the cNGN leg on Celo Sepolia ONLY.
// Task S1b. There is no cNGN on Sepolia, so the Sepolia settlement retry
// deploys this labelled stand-in instead. It is NOT cNGN, NOT USDT, and
// NOT a real stablecoin: name "Sepolia Test Naira", symbol "TNGN",
// 6 decimals. A Sepolia close settles in stand-in TNGN, not real cNGN.
// Mint is restricted to the deployer/owner. Never use on mainnet, never
// present as a real asset. Self-contained minimal ERC-20 (no dependencies).
contract SepoliaTestNaira {
    string public constant name = "Sepolia Test Naira";
    string public constant symbol = "TNGN";
    uint8 public constant decimals = 6;

    address public immutable owner;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    error OnlyOwner();

    constructor() {
        owner = msg.sender;
    }

    // Owner-only mint (deployer/owner only). The S1b deployment mints
    // 100,000 TNGN (100,000,000,000 raw) to the lender.
    function mint(address to, uint256 amount) external {
        if (msg.sender != owner) revert OnlyOwner();
        require(to != address(0));
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(to != address(0));
        require(balanceOf[msg.sender] >= amount);
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(to != address(0));
        require(balanceOf[from] >= amount);
        require(allowance[from][msg.sender] >= amount);
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }
}
