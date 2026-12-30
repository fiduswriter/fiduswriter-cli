# Installing fidusconvert (Rust standalone binary)

`fiduswriter-cli-rs` builds a single self-contained binary named
`fidusconvert`. It embeds QuickJS and the compiled JavaScript conversion
libraries, so the installed binary does **not** require Node.js at runtime.

## Build prerequisites

- Rust toolchain (edition 2021, Rust 1.87+)
- A C compiler (`cc`, `gcc`, or `clang`)
- Node.js and `pnpm` (build time only, for esbuild)
- Sibling checkouts of `fiduswriter-document-ts`, `fiduswriter-books-ts` and
  `fwtoolkit` next to this repository (or set `FIDUSWRITER_DOCUMENT_TS_DIR`,
  `FIDUSWRITER_BOOKS_TS_DIR`, `FWTOOLKIT_DIR`)

## Install from crates.io

```bash
cargo install fiduswriter-cli-rs
```

## Download prebuilt binaries

Prebuilt binaries and packages for Linux (`.tar.gz`, `.deb`, `.rpm`), macOS
(`.tar.gz`) and Windows (`.zip`), plus `SHA256SUMS` checksums, are published on
GitHub Releases:

https://github.com/fiduswriter/fiduswriter-cli/releases

Pushing a `v*` tag (matching the version in `Cargo.toml`) runs the Release
workflow on GitHub, builds all artifacts, and uploads them to the GitHub
Release page. A manual `workflow_dispatch` run from a branch builds and uploads
workflow artifacts without creating a GitHub Release.

## Build and install from source

```bash
git clone ssh://git@git.fiduswriter.org/fiduswriter/fiduswriter-cli.git
cd fiduswriter-cli
pnpm install
cargo build --release
sudo install -Dm755 target/release/fidusconvert /usr/local/bin/fidusconvert
```

The repository ships a prebuilt JS bundle under `prebuilt/bundle` and `build.rs`
automatically uses it when the sibling TypeScript checkouts or Node.js are not
available (for example when building the published crate). You can also
explicitly point at another bundle with
`FIDUS_PREBUILT_BUNDLE=/path/to/bundle cargo build --release`.

## Debian / Ubuntu

```bash
cd packaging/debian
./build.sh
sudo dpkg -i target/debian/fidusconvert_*.deb
```

## Arch Linux

```bash
cd packaging/arch
makepkg -si
```

## Verify installation

```bash
fidusconvert --version
fidusconvert --help
fidusconvert book --help
```

## Quick start

```bash
# Convert a .fidus file to DOCX
fidusconvert document.fidus output.docx

# Convert a DOCX file to .fidus format
fidusconvert input.docx output.fidus

# Convert between any supported formats with explicit format flags
fidusconvert --from docx --to latex input.docx output.latex.zip

# Convert with a custom citation style
fidusconvert -s chicago-author-date document.fidus output.html.zip

# Show information about a .fidus file
fidusconvert info document.fidus

# Convert a book (.fidusbook)
fidusconvert book book.fidusbook output.html.zip
```

## Supported formats

### Input formats
- `fidus` — Fidus Writer native format (`.fidus`)
- `docx` — Microsoft Word (Office Open XML, `.docx`)
- `odt` — OpenDocument Text (`.odt`)
- `pandoc` — Pandoc JSON (`.json`; extracted media in sibling/media directory is loaded)
- `html` — Fidus Writer HTML export (`.html` or `.html.zip`)

### Output formats
- `fidus` — Fidus Writer native format (`.fidus`)
- `docx` — Microsoft Word (Office Open XML, `.docx`)
- `odt` — OpenDocument Text (`.odt`)
- `latex` — LaTeX (`.latex.zip`)
- `html` — HTML (`.html.zip`)
- `epub` — EPUB e-book (`.epub`)
- `jats` — Journal Article Tag Suite (`.jats.zip`)
- `pandoc` — Pandoc JSON (`.pandoc.json.zip`)
- `tei` — TEI XML (`.tei.xml.zip`)
- `markdown` — Markdown (`.md.zip`)
- `typst` — Typst (`.typ.zip`)

Books (`.fidusbook` via the `book` subcommand) can be written as
`fidusbook`, DOCX, ODT, LaTeX (`.latex.zip`), HTML (`.html.zip`), EPUB and
JATS/BITS (`.jats.zip`).

Format is auto-detected from the file extension when `--from` / `--to` are
omitted. Use the flags when the extension is ambiguous or missing, or when
using `-` for stdin/stdout piping.
