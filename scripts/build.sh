#!/usr/bin/env bash
# Build the standalone fidusconvert binary (installs build-time JS bundler deps
# if missing, then builds with Cargo).
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -d node_modules/esbuild ]; then
    if command -v pnpm >/dev/null 2>&1; then
        pnpm install
    else
        npm install
    fi
fi

cargo build --release "$@"
echo "Built: $(pwd)/target/release/fidusconvert"
