#!/usr/bin/env bash
# Build an RPM binary package from the Cargo release binary. Requires rpmbuild
# (package `rpm` on Debian/Ubuntu, `rpm-build` on Fedora/RHEL/Rocky/openSUSE).
set -euo pipefail

cd "$(dirname "$0")/../.."
VERSION=$(grep -m1 '^version =' Cargo.toml | sed 's/.*"\(.*\)"/\1/')
ARCH=$(uname -m)

if [ "${SKIP_BUILD:-0}" != "1" ]; then
    cargo build --release
fi

TOPDIR="$PWD/target/rpm/topdir"
STAGE="$PWD/target/rpm/stage/fidusconvert-${VERSION}"
rm -rf "$TOPDIR" "$STAGE"
mkdir -p "$TOPDIR/SOURCES" "$TOPDIR/BUILD" "$TOPDIR/RPMS" "$TOPDIR/SRPMS" "$STAGE"
install -m755 target/release/fidusconvert "$STAGE/fidusconvert"
install -m644 README.md INSTALL.md LICENSE "$STAGE/"

tar -C "$PWD/target/rpm/stage" -czf "$TOPDIR/SOURCES/fidusconvert-${VERSION}.tar.gz" "fidusconvert-${VERSION}"

mkdir -p "$TOPDIR/rpmdb" "$PWD/target/rpm/build-tmp"
rpmbuild -bb --nodeps \
    --define "version $VERSION" \
    --define "arch $ARCH" \
    --define "debug_package %{nil}" \
    --define "_topdir $TOPDIR" \
    --define "_dbpath $TOPDIR/rpmdb" \
    --define "_builddir $PWD/target/rpm/build-tmp" \
    packaging/rpm/fidusconvert.spec

find "$TOPDIR/RPMS" -name '*.rpm' -type f
