#!/usr/bin/env bash
# Minimal Debian package builder producing a binary package with NO Node.js
# runtime dependency. Requires dpkg-deb and a built release binary.
set -euo pipefail

cd "$(dirname "$0")/../.."
VERSION=$(grep -m1 '^version =' Cargo.toml | sed 's/.*"\(.*\)"/\1/')
ARCH=$(dpkg --print-architecture 2>/dev/null || echo amd64)
PKG_DIR="target/debian/fidusconvert_${VERSION}_${ARCH}"

./scripts/build.sh

rm -rf "$PKG_DIR"
mkdir -p "$PKG_DIR/DEBIAN" "$PKG_DIR/usr/bin" "$PKG_DIR/usr/share/doc/fidusconvert"
install -Dm755 target/release/fidusconvert "$PKG_DIR/usr/bin/fidusconvert"
install -m644 LICENSE "$PKG_DIR/usr/share/doc/fidusconvert/copyright"
install -m644 README.md "$PKG_DIR/usr/share/doc/fidusconvert/README.md"

SIZE=$(du -sk "$PKG_DIR" | cut -f1)
sed -e '1,/^$/d' packaging/debian/control \
    | sed "s/^Package: fidusconvert/Package: fidusconvert\nInstalled-Size: $SIZE\nArchitecture: $ARCH/" \
    > "$PKG_DIR/DEBIAN/control"

dpkg-deb --build "$PKG_DIR"
echo "Built ${PKG_DIR}.deb"
