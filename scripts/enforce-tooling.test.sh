#!/usr/bin/env bash
#
# Regression tests for .agents/hooks/enforce-tooling.sh.
# Run: bash scripts/enforce-tooling.test.sh
# Feeds hook JSON on stdin and asserts the exit code (2 = blocked, 0 = allowed).

HOOK="$(cd "$(dirname "$0")/.." && pwd)/.agents/hooks/enforce-tooling.sh"
failures=0

expect() {
  local want="$1" cmd="$2" payload got
  payload=$(python3 -c 'import json,sys; print(json.dumps({"tool_input":{"command":sys.argv[1]}}))' "$cmd")
  echo "$payload" | "$HOOK" >/dev/null 2>&1
  got=$?
  if [[ "$got" != "$want" ]]; then
    echo "FAIL (want $want, got $got): $cmd"
    failures=$((failures + 1))
  fi
}

# Blocked
expect 2 "npm install"
expect 2 "yarn add foo"
expect 2 "npx jest"
expect 2 "vitest run"
expect 2 "cd x && npm install"
expect 2 "bash -c 'npm install'"
expect 2 'sh -c "yarn add x"'
expect 2 "zsh -lc 'npx foo'"
expect 2 "pnpm exec vitest"
expect 2 "pnpm exec vitest run"
expect 2 "pnpm dlx vitest"
expect 2 "pnpm add -D vitest"

# Allowed
expect 0 "pnpm test"
expect 0 "pnpm install"
expect 0 "pnpm exec jest"
expect 0 "echo npmrc"
expect 0 "./node_modules/.bin/foo"
expect 0 "git commit -m 'npm install fix'"
expect 0 "bash -c 'pnpm test'"
expect 0 "grep -c 'npm install' README.md"
expect 0 'rg -c "vitest" src'
expect 0 "git commit -c 'npx'"

if [[ "$failures" -ne 0 ]]; then
  echo "$failures test(s) failed"
  exit 1
fi
echo "enforce-tooling: all tests passed"
