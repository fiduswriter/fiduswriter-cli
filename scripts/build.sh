#!/usr/bin/env bash
# Build the standalone fidusconvert binary (installs build-time JS bundler deps
# if missing, then builds with Cargo).
set -euo pipefail

cd "$(dirname "$0")/.."

# Only install Node bundler dependencies when building the JS bundle from
# sibling TypeScript sources; prebuilt bundles need only Cargo.
if [ -z "${FIDUS_PREBUILT_BUNDLE:-}" ] \
    && [ ! -d node_modules/esbuild ] \
    && [ -n "${FIDUSWRITER_DOCUMENT_TS_DIR:-}" -o -d ../fiduswriter-document-ts/src ]; then
    if command -v pnpm >/dev/null 2>&1; then
        pnpm install
    else
        npm install
    fi
fi

cargo build --release "$@"
echo "Built: $(pwd)/target/release/fidusconvert"
