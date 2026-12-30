#!/usr/bin/env bash
# Minimal Debian binary package builder producing a package with NO Node.js
# runtime dependency. Uses an already-built binary or builds with Cargo.
set -euo pipefail

cd "$(dirname "$0")/../.."
VERSION=$(grep -m1 '^version =' Cargo.toml | sed 's/.*"\(.*\)"/\1/')
ARCH=$(dpkg --print-architecture 2>/dev/null || echo amd64)
PKG_DIR="target/debian/fidusconvert_${VERSION}_${ARCH}"

if [ "${SKIP_BUILD:-0}" != "1" ]; then
    cargo build --release
fi

rm -rf "$PKG_DIR"
mkdir -p "$PKG_DIR/DEBIAN" "$PKG_DIR/usr/bin" "$PKG_DIR/usr/share/doc/fidusconvert"
install -m755 target/release/fidusconvert "$PKG_DIR/usr/bin/fidusconvert"
install -m644 LICENSE "$PKG_DIR/usr/share/doc/fidusconvert/copyright"
install -m644 README.md "$PKG_DIR/usr/share/doc/fidusconvert/README.md"

# Compute runtime dependencies for the binary package (shlibs:Depends without
# debhelper: the binary links against libc and optionally libgcc_s).
GLIBC_MIN=$(objdump -T "$PKG_DIR/usr/bin/fidusconvert" | grep -oE 'GLIBC_[0-9]+\.[0-9]+' | sed 's/GLIBC_//' | sort -Vu | tail -1)
SHLIBS="libc6 (>= ${GLIBC_MIN})"
if objdump -p "$PKG_DIR/usr/bin/fidusconvert" | grep -q 'libgcc_s\.so\.1'; then
    SHLIBS="$SHLIBS, libgcc-s1"
fi

SIZE=$(du -sk "$PKG_DIR" | cut -f1)
cat > "$PKG_DIR/DEBIAN/control" <<EOF
Package: fidusconvert
Version: $VERSION
Section: utils
Priority: optional
Architecture: $ARCH
Maintainer: Johannes Wilm <mail@johanneswilm.org>
Depends: $SHLIBS
Installed-Size: $SIZE
Homepage: https://fiduswriter.org
Description: Standalone Fidus Writer command-line document converter
 fidusconvert converts between Fidus Writer (.fidus) documents and books
 (.fidusbook) and formats including DOCX, ODT, LaTeX, HTML, EPUB, JATS/BITS,
 TEI, Markdown, Typst, and Pandoc JSON.
 .
 This package embeds the QuickJS JavaScript interpreter and the
 conversion libraries, so it runs without Node.js.
EOF

dpkg-deb --build --root-owner-group "$PKG_DIR"
echo "Built ${PKG_DIR}.deb"
