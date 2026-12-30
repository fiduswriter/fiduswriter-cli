# Fidus Writer import testing

This directory holds a corpus of real-world scientific article submission
files (DOCX and ODT) and a harness that imports every file through the
standalone Rust `fidusconvert` binary (which embeds the same
`@fiduswriter/document` and `@fiduswriter/books` importer/exporter logic as the
former Node CLI), records failures/warnings, and measures text and structural
information loss. A second harness exports every successfully imported `.fidus`
document to both ODT and DOCX and validates that an external tool (Pandoc) can
read the produced files.

The harness invokes the `fidusconvert` binary directly (`scripts/worker.mjs`
and `scripts/export-worker.mjs`); conversion fixes belong in
`../fiduswriter-document-ts/`, `../fiduswriter-books-ts/` or `../fwtoolkit/`
and are compiled into the binary at build time by `cargo build`.

**Latest runs:** `citations-1` (1058 original/derived DOCX+ODT files; see
`reports/overview-citations-1.md`), `pandoc-doc` (331 legacy `.doc` files via
LibreOffice RTF → Pandoc JSON → Fidus `PandocImporter`; see
`reports/overview-pandoc-doc.md`), and `exports` (all imported files exported to
ODT+DOCX and read back with Pandoc; see `reports/export-overview-exports.md`).
The summary and remaining-limitations write-up is in `FINDINGS.md`.

## Corpus sources and attribution

- **PKP XML Markup Evaluation Corpus:** the `pkp-jats/`, `odt-derived/` and
  `doc-pandoc/` files are based on the corpus from
  https://pkp.sfu.ca/files/JATScorpus.7z. PKP released it as a shared community
  resource for reuse and redistribution; see the PKP announcement at
  https://pkp.sfu.ca/2016/04/18/the-xml-markup-evaluation-corpus/ (keep a link
  back to this announcement with redistributed copies).
- **IYPT Proceedings Book archive:** the `iypt/` files were copied from
  https://archive.iypt.org/iypt_book/. The IYPT FAQ
  (https://archive.iypt.org/faq/) states that IYPT is not aware of the
  copyright status of many of these documents. See `corpus/iypt/README.md`;
  rights holders can request removal via mail@fiduswriter.org.

## Layout

```
tests/import-testing/
├── corpus/                    # downloaded real-world corpora (see corpus/README.md)
│   ├── pkp-jats/              # 498 original DOCX author manuscripts + paired JATS XML
│   ├── iypt/                  # 64 original DOCX + 1 original ODT submission/revision files
│   ├── odt-derived/           # 495 ODT conversions of the PKP DOCX files (LibreOffice)
│   └── doc-pandoc/            # 331 .doc files -> LibreOffice RTF -> Pandoc JSON + media
├── scripts/
│   ├── probe-source.mjs       # independent source inspector (DOCX/ODT: JSZip + fast-xml-parser)
│   ├── probe-pandoc.mjs       # independent source inspector for Pandoc JSON AST
│   ├── convert-doc-pandoc.mjs # LibreOffice .doc -> RTF -> Pandoc JSON batch converter
│   ├── analyze-fidus.mjs      # imported Fidus doc inspector + token comparison
│   ├── cli-bin.mjs            # locates the Rust fidusconvert binary
│   ├── worker.mjs             # imports one file via fidusconvert, emits JSON
│   ├── run-corpus.mjs         # worker pool over corpus, writes results-*.json
│   ├── report.mjs             # aggregates results into overview-*.md / issues-*.json
│   ├── export-worker.mjs      # exports one .fidus to ODT+DOCX, validates with Pandoc
│   ├── run-exports.mjs        # export worker pool over successfully imported files
│   ├── report-exports.mjs     # aggregates export results into export-overview-*.md
│   └── run-tests.mjs          # testsuite entry point (smoke by default, --full)
├── reports/
│   ├── overview-citations-1.md     # latest human-readable import report
│   ├── issues-citations-1.json     # compact per-problem file list
│   ├── results-citations-1.json    # full per-file import result data
│   ├── overview-pandoc-doc.md      # legacy .doc via Pandoc import report
│   ├── issues-pandoc-doc.json
│   ├── results-pandoc-doc.json
│   ├── export-overview-exports.md  # ODT/DOCX export + Pandoc readability report
│   ├── export-issues-exports.json  # per-file export problems (empty when all pass)
│   ├── export-results-exports.json # full per-file export result data
│   ├── overview-baseline.md   # original pre-fix import report
│   ├── issues-baseline.json
│   └── results-baseline.json
├── out/fidus/citations-1/          # latest imported .fidus files (for inspecting/diffing)
├── out/fidus/pandoc-doc/           # imported .fidus files from the derived `.doc` corpus
├── out/export/exports/             # exported ODT+DOCX files from the export test
└── FINDINGS.md                # prioritized summary of what cannot yet be imported
```

## Running

The large manuscript binary files under `corpus/` are stored with **Git LFS**.
Install Git LFS on your machine (`git lfs install`) before cloning or run
`git lfs pull` after checkout so the real files (not pointer text files) are
present in `corpus/`.

The harness expects the Rust `fidusconvert` binary to be built in the repository
root (`cargo build`, or `cargo build --release` from `../..`). The helper looks
for `<repo>/target/debug/fidusconvert`, then `<repo>/target/release/fidusconvert`;
override with `FIDUSCONVERT_BIN=/path/to/fidusconvert`. Node dependencies
(`jszip`, `fast-xml-parser`, `tsx`) come from the root `package.json`
(`pnpm install` at the repository root). Pandoc is required to validate ODT
and DOCX exports.

From the repository root:

```bash
# Quick smoke suite (selected corpus files; what `pnpm test` runs)
pnpm run test:import-testing

# Full import + export corpus suite
pnpm run test:import-testing:full
```

Or run the harness scripts directly from this directory:

```bash
cd tests/import-testing

# Import a single file and print the JSON analysis
node scripts/worker.mjs corpus/iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v1.docx /tmp/out.fidus

# Import the whole corpus (12 parallel worker processes)
node scripts/run-corpus.mjs --label baseline --workers 12

# Generate Markdown + JSON reports from the results
node scripts/report.mjs --label baseline
```

Useful `run-corpus.mjs` options:

```text
--corpus <dir>       corpus root (default: ./corpus)
--label <name>       run/report label (default: latest)
--workers <n>        parallel worker processes (default: 6)
--timeout-ms <ms>    per-file timeout (default: 120000)
--limit <n>          only first n sorted files
--include <substr>   filter paths containing substr (repeatable)
--exclude <substr>   exclude paths containing substr (repeatable)
--resume             reuse entries already in results-<label>.json
--no-write-fidus     do not write .fidus files
```

Examples:

```bash
# Only the IYPT archive
node scripts/run-corpus.mjs --corpus corpus/iypt --label iypt --workers 8
node scripts/report.mjs --label iypt

# Re-run after a fix, skipping unchanged/processed files from the same label
node scripts/run-corpus.mjs --label baseline --workers 12 --resume
node scripts/report.mjs --label baseline
```

## Testing legacy `.doc` files through Pandoc

```bash
# 1. Convert all 331 .doc files (LibreOffice RTF + visible text, then Pandoc JSON)
node scripts/convert-doc-pandoc.mjs --lo-workers 6 --pandoc-workers 10

# 2. Import the derived Pandoc JSON corpus through Fidus's PandocImporter
node scripts/run-corpus.mjs --corpus corpus/doc-pandoc --label pandoc-doc --workers 10
node scripts/report.mjs --label pandoc-doc
```

`worker.mjs` recognizes `*.pandoc.json`: it probes the Pandoc AST
(`probe-pandoc.mjs`), invokes `fidusconvert --from pandoc --to fidus` (the
binary loads extracted images from the input directory or
`media/<stem>/` automatically), and records both the Pandoc-JSON→Fidus stage
recall and the end-to-end visible `.doc` text recall (LibreOffice UTF-8 `.txt`
→ Fidus). The `.doc` files themselves remain untested directly; only this
derived RTF→Pandoc path is measured. See `corpus/README.md` and
`reports/overview-pandoc-doc.md`.

## Testing export of imported documents

`run-exports.mjs` is the second corpus test: it takes every successfully
imported `.fidus` file from the import result files (`results-citations-1.json`
and `results-pandoc-doc.json` by default), exports it to **both ODT and DOCX**
through the Rust `fidusconvert` binary (tracked changes resolved by default),
and then verifies each output can be read by an external tool, **Pandoc**:

```bash
# Export all imported .fidus files to ODT + DOCX and validate with Pandoc
node scripts/run-exports.mjs --label exports --workers 10
node scripts/report-exports.mjs --label exports
```

Options:

```text
--results <path>     results JSON from run-corpus (repeatable;
                     default reports/results-citations-1.json + results-pandoc-doc.json)
--label <name>       output label (default: exports)
--workers <n>        parallel export workers (default: 8)
--timeout-ms <ms>    per-file export/Pandoc timeout (default: 120000)
--limit <n>          only export first n files
--include <substr>   only include relative paths containing substr (repeatable)
--exclude <substr>   exclude relative paths containing substr (repeatable)
```

Each file passes only if:

- ODT and DOCX export both complete without throwing;
- no `console.error` messages are emitted during export (warnings are reported);
- a non-empty output file is written; and
- `pandoc -f odt -t plain` / `pandoc -f docx -t plain` exits 0 and extracts
  text (an empty Pandoc read for a non-empty source counts as a failure).

Outputs are written under `out/export/<label>/<corpus>/` and the summary is
`reports/export-overview-<label>.md` (per-file problems, if any, are in
`reports/export-issues-<label>.json`).

Latest result (`exports`, with `bibliojson@4.2.1`): **1388/1388 (100%)** of
imported documents exported to both ODT and DOCX and read back by Pandoc; 0
failures, 2 non-fatal `merror` warnings on two IYPT docs.

## What is measured

For every input, a worker process:

1. Runs an independent source probe (`probe-source.mjs`) that parses the
   OOXML/ODF package directly with `jszip` + `fast-xml-parser`:
   - visible body text (excluding math, field instructions and tracked-change
     fallbacks, including text boxes that are part of the story), plus
     footnotes/endnotes, comments, headers/footers, tracked-change text;
   - feature counts: headings, tables, images/media, footnotes/endnotes,
     equations, comments, tracked insertions/deletions, citation fields, list
     items, hyperlinks, text boxes/frames, header/footer parts, charts,
     SmartArt, OLE objects.
2. Runs `fidusconvert --from <docx|odt|pandoc> --to fidus` (the standalone
   Rust binary embedding `@fiduswriter/document`'s importers), captures stderr
   warnings/errors, and records success/failure and duration.
3. Inspects the imported Fidus document:
   - counts node types and marks (headings, paragraphs, tables, images,
     equations, footnotes, comments, citations, tracked changes, lists,
     links, etc.);
   - checks that image references resolve to actual images in the image DB;
   - extracts imported text and comments.
4. Compares source and imported text as lowercase alphanumeric token
   multisets (`body recall`, plus `all` including comments/headers/footers
   for diagnostics) and stores the most-missing token samples.

`report.mjs` aggregates these into:

- success/failure counts per corpus and per error message;
- feature preservation matrix (how many files containing a feature keep it);
- warning frequency (with file examples);
- text-recall distribution and worst files;
- issue flags (`import_failed`, `invalid_input_file`, `text_loss*`,
  `headings_missing`/`headings_inflated`, `tables_*`, `images_*`,
  `footnotes_endnotes_*`, `equations_*`, `comments_*`, `tracked_changes_*`,
  `citation_fields_*`, `lists_*`, `hyperlinks_*`, `headers_footers_dropped`,
  `textboxes_present`, `charts_present`, `smartart_present`,
  `ole_objects_present`, `has_warnings`, etc.);
- `overview-<label>.md` for humans and `issues-<label>.json` for tooling.

### Caveats

- Token recall is a loss signal, not an exact semantic score. Subscript/
  superscript concatenation, field-code text, math conversion or whitespace
  differences can shift it slightly even when visible text survived.
- Some counts are not 1:1 (split/merged tables, list normalization, a
  word-processor style becoming several Fidus nodes). Feature counts are
  indicators; examples in the report and `FINDINGS.md` should be inspected
  before declaring a bug.
- The `odt-derived` corpus is produced by converting the PKP DOCX files with
  LibreOffice headless. It is a large, honest ODT importer stress set with
  real article content, but it is not original author ODT formatting. 3 of
  the 498 conversions failed in LibreOffice and are not in the corpus.
- One IYPT DOCX file in the upstream archive is corrupt/truncated and is
  reported as `invalid_input_file`, not as an importer bug.

## Testing against a local library build

The Rust binary compiles directly from the sibling TypeScript source
directories (`../fiduswriter-document-ts/src`, `../fiduswriter-books-ts/src`,
`../fwtoolkit/src`) at build time. After changing those libraries:

```bash
cd ../..                    # repository root
cargo build                 # re-runs scripts/bundle.mjs and re-embeds the bundle
cd tests/import-testing
node scripts/run-corpus.mjs --label my-label --workers 12
node scripts/report.mjs --label my-label
```

For faster full-corpus runs, build the optimized binary
(`cargo build --release`) and set `FIDUSCONVERT_BIN=../target/release/fidusconvert`.

### BiblioJSON version used for citation parsing

The `citations-1` corpus run was made against the local pre-release BiblioJSON
checkout (`/home/johannes/src/BiblioJSON`) containing the new citation formats.
That support has been published to npm as **`bibliojson` 4.2.0** and updated
to **`bibliojson` 4.2.1** (tag `v4.2.1`, adding BibLaTeX exporter fixes).
The Rust binary's build-time bundle resolves `bibliojson` 4.2.1 from the
sibling `fiduswriter-document-ts/node_modules`. The historical reports in
`reports/` were generated from the earlier Node CLI runs; rerun the suite with
`pnpm run test:import-testing:full` to refresh them from the Rust binary.
