#!/usr/bin/env bash
# Re-verify the scoped-celo environment on Celo Sepolia (testnet).
# Read-only; exits non-zero on any failure.
# Analogous to scripts/verify-environment.sh (Celo mainnet) but against
# Celo Sepolia, chain 11142220, RPC https://celo-sepolia.drpc.org.
# Usage: bash scripts/verify-environment-sepolia.sh   (run from ~/workspace/scoped-celo)
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RPC="https://celo-sepolia.drpc.org"
CAST="$HOME/.foundry/bin/cast"
FAIL=0
check() { # check <name> <command...>
  local name="$1"; shift
  if "$@" >/dev/null 2>&1; then echo "PASS: $name"; else echo "FAIL: $name"; FAIL=1; fi
}
expect() { # expect <name> <expected-substring> <command...>
  local name="$1" want="$2"; shift 2
  local out; out="$("$@" 2>&1)" || { echo "FAIL: $name (command failed)"; FAIL=1; return; }
  if [[ "$out" == *"$want"* ]]; then echo "PASS: $name"; else echo "FAIL: $name (got: $out)"; FAIL=1; fi
}

AGENT_WALLET="0xfae2217eD9EE42d12Ba27B75d796908dD8FaAA17"
OWNER="0x32DBeA56742A41fBAE70252DCd46847720086c69"
LENDER="0x9Be6a6f6f4429429Dd40148FC84D369F88f96F78"
RECIPIENT_DEV="0xC933D26230F9D2124b315b037c71d7DC7271EFBF"
REGISTRY="0x8004A818BFB912233c491871b3d84c89A494BD9e"
SELF_REGISTRY="0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379"
SEPOLIA_USDT="0xd077A400968890Eacc75cdc901F0356c943e4fDb"
TNGN="0x3D9B49d4730eB8882c793d7750187B74eE26fb88"
VERIFIER="0xe1b0A5055Cb5cc1fdA68B7ed90a34567b5d83486"
SETTLEMENT="0x3C870b25b07d7B1f6CeBDe9Bb7EdB2436FC29b4C"
AGENT_ID=1252

echo "== toolchain =="
expect "node 24" "v24" node --version
expect "npm" "10." npm --version
expect "python3" "3.12" python3 --version
expect "git" "2." git --version
expect "foundry cast" "1.10.1" "$CAST" --version
expect "circom 2.2.3" "2.2.3" "$ROOT/.local/bin/circom" --version
check "workspace venv python" "$ROOT/.venv/bin/python" --version

echo "== workspace deps =="
check "snarkjs 0.7.6 installed" python3 -c "import json; assert json.load(open('$ROOT/node_modules/snarkjs/package.json'))['version'] == '0.7.6'"
check "altana sdk installed" test -d "$ROOT/node_modules/@altananetwork/sdk"
check "self sdk installed" test -d "$ROOT/node_modules/@selfxyz/agent-sdk"
check "viem installed" test -d "$ROOT/node_modules/viem"

echo "== sepolia rpc =="
expect "chainId 11142220" "11142220" timeout 60 "$CAST" chain-id --rpc-url "$RPC"
BLOCK=$(timeout 60 "$CAST" block-number --rpc-url "$RPC" 2>&1) || { echo "FAIL: block number readable (command failed)"; FAIL=1; BLOCK=""; }
if [[ "$BLOCK" =~ ^[0-9]+$ ]] && [ "$BLOCK" -gt 40000000 ]; then echo "PASS: block number readable ($BLOCK)"; else echo "FAIL: block number readable (got: $BLOCK)"; FAIL=1; fi

echo "== onchain code (read-only, Celo Sepolia) =="
for spec in \
  "ERC-8004 Identity Registry|$REGISTRY" \
  "SelfAgentRegistry|$SELF_REGISTRY" \
  "Sepolia USDT|$SEPOLIA_USDT" \
  "TNGN stand-in|$TNGN" \
  "Groth16 verifier|$VERIFIER" \
  "InvoiceCloseCelo settlement|$SETTLEMENT" ; do
  label="${spec%%|*}"; addr="${spec##*|}"
  CODE=$(curl -s --max-time 60 "$RPC" -H 'Content-Type: application/json' -d "{\"jsonrpc\":\"2.0\",\"method\":\"eth_getCode\",\"params\":[\"$addr\",\"latest\"],\"id\":1}" | python3 -c "import json,sys; print(json.load(sys.stdin)['result'])" 2>/dev/null)
  if [ -n "$CODE" ] && [ "$CODE" != "0x" ]; then echo "PASS: code at $label ($addr) (${#CODE} hex chars)"; else echo "FAIL: no code at $label ($addr)"; FAIL=1; fi
done

echo "== token metadata =="
expect "Sepolia USDT name Tether USD" "Tether USD" timeout 60 "$CAST" call "$SEPOLIA_USDT" "name()(string)" --rpc-url "$RPC"
expect "Sepolia USDT decimals 6" "6" timeout 60 "$CAST" call "$SEPOLIA_USDT" "decimals()(uint8)" --rpc-url "$RPC"
expect "TNGN name Sepolia Test Naira" "Sepolia Test Naira" timeout 60 "$CAST" call "$TNGN" "name()(string)" --rpc-url "$RPC"
expect "TNGN symbol TNGN" "TNGN" timeout 60 "$CAST" call "$TNGN" "symbol()(string)" --rpc-url "$RPC"
expect "TNGN decimals 6" "6" timeout 60 "$CAST" call "$TNGN" "decimals()(uint8)" --rpc-url "$RPC"

echo "== ERC-8004 registry readbacks (agentId 1252) =="
expect "registry name AgentIdentity" "AgentIdentity" timeout 60 "$CAST" call "$REGISTRY" "name()(string)" --rpc-url "$RPC"
expect "ownerOf(1252) = agent wallet" "$AGENT_WALLET" timeout 60 "$CAST" call "$REGISTRY" "ownerOf(uint256)(address)" "$AGENT_ID" --rpc-url "$RPC"
expect "getAgentWallet(1252) = agent wallet" "$AGENT_WALLET" timeout 60 "$CAST" call "$REGISTRY" "getAgentWallet(uint256)(address)" "$AGENT_ID" --rpc-url "$RPC"
# tokenURI(1252) must equal the data: URI of disk agent.json, byte-identical
# (same construction as src/identity/register.cjs publishedAgentJsonUrl()).
EXPECTED_URI=$(node -e "const fs=require('fs');const doc=JSON.parse(fs.readFileSync('$ROOT/src/identity/agent.json','utf8'));console.log('data:application/json;base64,'+Buffer.from(JSON.stringify(doc)).toString('base64'))")
# cast call prints a string return value wrapped in double quotes; strip them.
ACTUAL_URI=$(timeout 60 "$CAST" call "$REGISTRY" "tokenURI(uint256)(string)" "$AGENT_ID" --rpc-url "$RPC" 2>&1 | sed 's/^"//; s/"$//')
if [ "$ACTUAL_URI" = "$EXPECTED_URI" ]; then echo "PASS: tokenURI(1252) == disk agent.json data URI (${#ACTUAL_URI} chars)"; else echo "FAIL: tokenURI(1252) != disk agent.json (got ${#ACTUAL_URI} chars, want ${#EXPECTED_URI})"; FAIL=1; fi

echo "== settlement config readbacks =="
expect "delegateRegistry = Sepolia ERC-8004 registry" "$REGISTRY" timeout 60 "$CAST" call "$SETTLEMENT" "delegateRegistry()(address)" --rpc-url "$RPC"
expect "delegateAgentId = 1252" "1252" timeout 60 "$CAST" call "$SETTLEMENT" "delegateAgentId()(uint256)" --rpc-url "$RPC"
expect "currentDelegate() = agent wallet" "$AGENT_WALLET" timeout 60 "$CAST" call "$SETTLEMENT" "currentDelegate()(address)" --rpc-url "$RPC"

echo "== wallet balances (informational; pass = RPC read succeeds) =="
for spec in "owner|$OWNER" "lender|$LENDER" "agent|$AGENT_WALLET" "recipient-dev|$RECIPIENT_DEV"; do
  label="${spec%%|*}"; addr="${spec##*|}"
  BAL=$(timeout 60 "$CAST" balance "$addr" --rpc-url "$RPC" 2>&1) || { echo "FAIL: balance read $label"; FAIL=1; continue; }
  echo "PASS: $label Sepolia CELO balance $BAL"
done
for spec in "recipient-dev TNGN|$RECIPIENT_DEV" "lender TNGN|$LENDER" "settlement TNGN|$SETTLEMENT"; do
  label="${spec%%|*}"; addr="${spec##*|}"
  BAL=$(timeout 60 "$CAST" call "$TNGN" "balanceOf(address)(uint256)" "$addr" --rpc-url "$RPC" 2>&1) || { echo "FAIL: TNGN balance read $label"; FAIL=1; continue; }
  echo "PASS: $label = $BAL raw"
done
USDT_LENDER=$(timeout 60 "$CAST" call "$SEPOLIA_USDT" "balanceOf(address)(uint256)" "$LENDER" --rpc-url "$RPC" 2>&1) || { echo "FAIL: Sepolia USDT balance read lender"; FAIL=1; USDT_LENDER="?"; }
echo "PASS: lender Sepolia USDT = $USDT_LENDER raw"
USDT_OWNER=$(timeout 60 "$CAST" call "$SEPOLIA_USDT" "balanceOf(address)(uint256)" "$OWNER" --rpc-url "$RPC" 2>&1) || { echo "FAIL: Sepolia USDT balance read owner"; FAIL=1; USDT_OWNER="?"; }
echo "PASS: owner Sepolia USDT = $USDT_OWNER raw"

echo "== result =="
if [ "$FAIL" -eq 0 ]; then echo "ALL CHECKS PASSED"; exit 0; else echo "SOME CHECKS FAILED"; exit 1; fi
