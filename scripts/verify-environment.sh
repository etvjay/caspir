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

echo "== onchain spot check (read-only) =="
CODE=$(curl -s --max-time 20 https://forno.celo.org -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","method":"eth_getCode","params":["0x8004A169FB4a3325136EB29fA0ceB6D2e539a432","latest"],"id":1}' | python3 -c "import json,sys; print(json.load(sys.stdin)['result'])")
if [ -n "$CODE" ] && [ "$CODE" != "0x" ]; then echo "PASS: ERC-8004 Identity has code (${#CODE} hex chars)"; else echo "FAIL: ERC-8004 Identity code check"; FAIL=1; fi

echo "== result =="
if [ "$FAIL" -eq 0 ]; then echo "ALL CHECKS PASSED"; exit 0; else echo "SOME CHECKS FAILED"; exit 1; fi
