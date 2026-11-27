#!/usr/bin/env bash
# Installe le hook pre-commit versionne dans .git/hooks (idempotent).
set -euo pipefail
ROOT="$(git rev-parse --show-toplevel)"
mkdir -p "$ROOT/.git/hooks"
cp "$ROOT/.githooks/pre-commit" "$ROOT/.git/hooks/pre-commit"
chmod +x "$ROOT/.git/hooks/pre-commit"
echo "hook pre-commit installe depuis .githooks/pre-commit"
