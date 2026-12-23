#!/usr/bin/env bash
# format-diff.sh — eslint --fix, then prettier --write, on exactly the files the diff changed.
#
# A file list built in the shell is fragile: zsh does not word-split `$FILES`, and bash's
# `mapfile` does not exist in zsh, so the list reaches eslint/prettier as one argument or
# as nothing. With no file argument both tools rewrite the whole repo. This script passes
# the list NUL-separated and refuses to run on an empty one.
#
# Usage: format-diff.sh <worktree> [<base-ref>]
# Exit 0 = formatted (or nothing to format). Lint errors eslint cannot fix are left for
# `pnpm lint` to report.
set -euo pipefail

WT="${1:?worktree path}"
BASE="${2:-origin/main}"

cd "$WT"
git add -N . 2>/dev/null || true

list="$(mktemp)"
trap 'rm -f "$list"' EXIT

git diff -z --name-only --diff-filter=d "$BASE" -- \
  'src/**/*.ts' 'src/**/*.tsx' 'cypress/**/*.ts' ':!src/generated/**' >"$list"

if [ ! -s "$list" ]; then
  echo "format-diff: no ts/tsx file in the diff — nothing to format"
  exit 0
fi

count="$(tr -cd '\0' <"$list" | wc -c | tr -d ' ')"

xargs -0 pnpm exec eslint --fix <"$list" || true
xargs -0 pnpm exec prettier --write --log-level warn <"$list"

echo "format-diff: formatted $count file(s)"
