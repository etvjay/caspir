#!/usr/bin/env bash
# Re-verify the scoped-celo environment. Read-only; exits non-zero on any failure.
# Usage: bash scripts/verify-environment.sh   (run from ~/workspace/scoped-celo)
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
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

echo "== toolchain =="
expect "node 24" "v24" node --version
expect "npm" "10." npm --version
expect "python3" "3.12" python3 --version
expect "git" "2." git --version
expect "foundry cast" "1.10.1" "$HOME/.foundry/bin/cast" --version
expect "circom 2.2.3" "2.2.3" "$ROOT/.local/bin/circom" --version
check "workspace venv python" "$ROOT/.venv/bin/python" --version

echo "== workspace deps =="
check "snarkjs 0.7.6 installed" python3 -c "import json; assert json.load(open('$ROOT/node_modules/snarkjs/package.json'))['version'] == '0.7.6'"
check "altana sdk installed" test -d "$ROOT/node_modules/@altananetwork/sdk"
check "self sdk installed" test -d "$ROOT/node_modules/@selfxyz/agent-sdk"
check "viem installed" test -d "$ROOT/node_modules/viem"
check "uniswap v3 sdk installed" test -d "$ROOT/node_modules/@uniswap/v3-sdk"

echo "== scoped source =="
check "scoped repo present" test -d "$ROOT/resources/scoped/repo/.git"
expect "scoped commit ad8351a" "ad8351a43a37f59e9817c257e79bc207b5394668" git -C "$ROOT/resources/scoped/repo" rev-parse HEAD
check "scoped deps installed" test -d "$ROOT/resources/scoped/repo/node_modules/@uniswap/v3-sdk"

echo "== docs & plan =="
for f in docs/superpowers/plans/2026-12-06-scoped-celo-unified.md ENVIRONMENT.md resources/INVENTORY.md resources/scoped/INVENTORY.md resources/celo-skills/INVENTORY.md resources/onchain/VERIFICATION.md resources/toolchain/TOOLCHAIN.md resources/loops/page.md resources/altana/altana-docs.md resources/erc8004/erc8004-docs.md resources/textile/textile-docs.md resources/x402/x402-docs.md; do
  check "file present: $f" test -s "$ROOT/$f"
done

echo "== onchain checks (read-only, Celo mainnet) =="
# All 12 addresses from resources/INVENTORY.md. Each must have deployed code.
for spec in \
  "ERC-8004 Identity|0x8004A169FB4a3325136EB29fA0ceB6D2e539a432" \
  "ERC-8004 Reputation|0x8004BAa17C55a88189AE136b182e5fdA19dE9b63" \
  "SelfAgentRegistry|0xaC3DF9ABf80d0F5c020C06B04Cced27763355944" \
  "Uniswap v3 Factory|0xAfE208a311B21f13EF87E33A90049fC17A7acDEc" \
  "Uniswap v3 SwapRouter02|0x5615CDAb10dc425a742d643d949a7F474C01abc4" \
  "Uniswap v3 QuoterV2|0x82825d0554fA07f7FC52Ab63c961F330fdEFa8E8" \
  "Uniswap UniversalRouter|0x643770E279d5D0733F21d6DC03A8efbABf3255B4" \
  "Permit2|0x000000000022D473030F116dDEE9F6B43aC78BA3" \
  "Uniswap NonfungiblePositionManager|0x3d79EdAaBC0EaB6F08ED885C05Fc0B014290D95A" \
  "USDT|0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e" \
  "cNGN|0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f" \
  "Textile LimitOrderReactor|0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3" ; do
  label="${spec%%|*}"; addr="${spec##*|}"
  CODE=$(curl -s --max-time 20 https://forno.celo.org -H 'Content-Type: application/json' -d "{\"jsonrpc\":\"2.0\",\"method\":\"eth_getCode\",\"params\":[\"$addr\",\"latest\"],\"id\":1}" | python3 -c "import json,sys; print(json.load(sys.stdin)['result'])" 2>/dev/null)
  if [ -n "$CODE" ] && [ "$CODE" != "0x" ]; then echo "PASS: code at $label ($addr) (${#CODE} hex chars)"; else echo "FAIL: no code at $label ($addr)"; FAIL=1; fi
done

echo "== result =="
if [ "$FAIL" -eq 0 ]; then echo "ALL CHECKS PASSED"; exit 0; else echo "SOME CHECKS FAILED"; exit 1; fi
