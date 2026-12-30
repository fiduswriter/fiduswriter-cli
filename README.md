# fiduswriter-cli-rs (`fidusconvert`)

A standalone **Rust** command-line converter for [Fidus Writer](https://fiduswriter.org)
documents (`.fidus`) and books (`.fidusbook`), **without requiring Node.js at
runtime**. It replaces the retired TypeScript `@fiduswriter/cli`
(`fiduswriter-cli-ts`) package; this repository keeps that package's history.

## How it works

Instead of reimplementing document importers/exporters, this tool embeds a
JavaScript interpreter — **QuickJS** via [`rquickjs`](https://crates.io/crates/rquickjs) —
directly into a single Rust binary:

- At **build time**, `scripts/bundle.mjs` compiles the TypeScript sources of
  `fiduswriter-document-ts` (`@fiduswriter/document`) together with
  `@fiduswriter/books`, `fwtoolkit`, `citeproc-plus`, `jszip`, ProseMirror, and
  our bridge (`js/entry.js`) into a single self-contained JavaScript bundle using
  **esbuild**.
- At **build time**, `build.rs` embeds that bundle plus the static assets
  needed by HTML/EPUB export (MathLive CSS/fonts bundle, `document.css`, fallback
  fonts, `book.css`) and the default book templates (`Classic.docx`, `Free.odt`)
  straight into the executable.
- At **runtime**, Rust handles argument parsing (`clap`), format detection,
  stdin/stdout piping, ZIP inspection for `info`, file I/O, and QuickJS event-loop
  driving (promises, timers, jobs). All actual importing/exporting is executed by
  the same JavaScript libraries and pipeline as the former TypeScript CLI,
  running inside embedded QuickJS.
- Browser APIs that QuickJS lacks (`DOMParser`/`document`/`innerHTML`/CSS selector
  matching via `linkedom`, `Blob`/`File`/`FileReader`, `TextEncoder`/`TextDecoder`,
  `URL`, `fetch`/`Response`, `DecompressionStream`, timers, minimal `Intl`) are
  provided by two small prepended shim layers (`js/bootstrap.js` and
  `js/prelude.js`) backed where appropriate by native Rust functions (UTF-8,
  gzip/deflate via `flate2`, file/HTTP reads, SVG rasterization via `resvg`).
  ZIP DEFLATE compression/decompression also runs natively in Rust (`flate2`
  with the `zlib-rs` backend via `js/pako-native.js`), so binary-heavy
  HTML/EPUB/DOCX/ODT archives are built quickly without JIT.

The resulting binary runs on machines with **no Node.js, no npm packages, no
external templates/fonts, and no server**. `console` output and status messages
are routed to **stderr** so binary or Pandoc JSON output on stdout is never
polluted.

## Install

From crates.io:

```bash
cargo install fiduswriter-cli-rs
```

Prebuilt binaries and packages for Linux (`.tar.gz`, `.deb`, `.rpm`), macOS
(`.tar.gz`) and Windows (`.zip`), plus `SHA256SUMS`, are attached to
[GitHub releases](https://github.com/fiduswriter/fiduswriter-cli/releases)
(published automatically by CI on version tags such as `v0.1.32`).

## Build from source

Prerequisites **for building**:

- Rust toolchain (edition 2021, Rust 1.87+; tested with Rust 1.98).
- A C compiler (`cc`, `gcc`, or `clang`) — QuickJS is compiled from bundled C
  sources.
- Node.js (used **only at build time** to run esbuild) and `pnpm` (or `npm`).
- Sibling checkouts of `fiduswriter-document-ts`, `fiduswriter-books-ts`, and
  `fwtoolkit` next to this directory (override paths with the environment
  variables `FIDUSWRITER_DOCUMENT_TS_DIR`, `FIDUSWRITER_BOOKS_TS_DIR`,
  `FWTOOLKIT_DIR` if they live elsewhere).

```bash
pnpm install            # or: npm install
cargo build --release   # automatically runs esbuild via build.rs
```

The standalone binary is written to:

```
target/release/fidusconvert
```

Copy that single file anywhere; it needs no Node.js installation:

```bash
sudo install -Dm755 target/release/fidusconvert /usr/local/bin/fidusconvert
```

Minimal packaging recipes with no Node.js runtime dependency are in
`packaging/` (for Debian, `packaging/debian/build.sh` builds a `.deb` directly).

### Building on a machine that does not have Node.js

Node.js is only needed to run esbuild once. You can pre-generate the bundle on a
machine that has Node.js and then build the Rust binary on a Node-less machine:

```bash
# On a machine with Node.js:
pnpm install
node scripts/bundle.mjs build/bundle
# Produces build/bundle/bridge.js and build/bundle/assets/

# On a machine with ONLY Rust (no Node.js):
FIDUS_PREBUILT_BUNDLE=/path/to/build/bundle cargo build --release
```

## Usage

Usage is the same as the former TypeScript CLI:

```bash
# Convert a Fidus document (.fidus → DOCX)
fidusconvert document.fidus output.docx

# Convert with explicit formats
fidusconvert --from docx --to latex input.docx output.latex.zip

# Citation style, custom templates, JATS type, math, tracked changes
fidusconvert -s chicago-author-date document.fidus output.html.zip
fidusconvert --docx-template my-template.docx document.fidus output.docx
fidusconvert --jats-type book-part-wrapper document.fidus output.jats.zip
fidusconvert --math-output svg document.fidus output.html.zip
fidusconvert --tracked-changes include document.fidus output.docx

# Inspect a .fidus archive
fidusconvert info document.fidus

# Convert books (.fidusbook → docx/odt/latex/html/epub/jats/fidusbook)
fidusconvert book book.fidusbook output.docx
fidusconvert book book.fidusbook output.html.zip
```

### Pipe through stdin/stdout

Use `-` as the input or output path (pass `--from` and/or `--to` explicitly):

```bash
# Markdown → Pandoc JSON → Fidus Writer
pandoc -f markdown -t json input.md | fidusconvert --from pandoc --to fidus - output.fidus

# Fidus Writer → raw Pandoc JSON on stdout
fidusconvert --from fidus --to pandoc input.fidus - | pandoc -f json -t markdown

# .fidus → DOCX on stdout
fidusconvert --from fidus --to docx input.fidus - > output.docx
```

Status and log messages always go to stderr, keeping stdout clean for piping.

## Supported formats

Documents (`convert` or default action):

| Format | Read | Write | Extension |
|--------|:----:|:-----:|-----------|
| Fidus Writer | yes | yes | `.fidus` |
| DOCX | yes | yes | `.docx` |
| ODT | yes | yes | `.odt` |
| LaTeX | | yes | `.latex.zip` / `.tex` |
| HTML | yes (`.html` / `.html.zip`) | yes | `.html.zip` / `.html` |
| EPUB | | yes | `.epub` |
| JATS | | yes | `.jats.zip` |
| Pandoc JSON | yes | yes | `.json` / `.pandoc.json.zip` |
| TEI | | yes | `.tei.xml.zip` |
| Markdown | | yes | `.md.zip` |
| Typst | | yes | `.typ.zip` |

Books (`book` subcommand): reads `.fidusbook`; writes `.fidusbook`, DOCX, ODT,
LaTeX (`.latex.zip`), HTML (`.html.zip`), EPUB, and BITS/JATS (`.jats.zip`).

## Testing

The real-world corpus binaries in `tests/import-testing/corpus/` are tracked
with **Git LFS**. Install Git LFS and run `git lfs pull` to fetch them locally.
LFS objects are hosted on the canonical Forgejo server; from the GitHub mirror
(which only mirrors Git refs), fetch them with
`git -c lfs.url=https://git.fiduswriter.org/fiduswriter/fiduswriter-cli.git/info/lfs lfs pull origin`.

```bash
pnpm test                    # cargo tests + Node CLI tests + corpus smoke tests
pnpm run test:all            # also runs the full import + export corpus suite
```

- `tests/cli_test.rs`: Rust integration tests run the compiled `fidusconvert`
  binary (including with an empty `PATH` to prove no Node.js or external tools
  are needed) across document and book conversions, importers, piping, `info`,
  citation styles, tracked changes, math output, and error handling.
- `tests/node/`: the complete CLI test suite ported from the former TypeScript
  implementation (`tests/node/*.test.ts`, run with `tsx --test`; requires
  Pandoc). The helper runs the Rust binary directly instead of the old Node CLI.
- `tests/import-testing/`: the real-world manuscript corpus harness. Its workers
  invoke `fidusconvert` for imports and ODT/DOCX exports and validate outputs with
  Pandoc. `node tests/import-testing/scripts/run-tests.mjs` runs a fast smoke suite;
  `--full` runs the full 1388-file import + export suite. Corpus sources and
  attribution (including the PKP announcement link and IYPT copyright-status
  notice) are documented in `tests/import-testing/corpus/README.md`.

## License

AGPL-3.0-or-later. "Fidus Writer" is a registered trademark of Lund Info AB.
