# AGENTS.md — fiduswriter-cli-rs

Rust implementation of the Fidus Writer CLI, replacing the retired TypeScript
`fiduswriter-cli-ts` (`@fiduswriter/cli`) package. The binary is named
`fidusconvert`.

## Architecture

- **No Node.js at runtime.** The binary embeds **QuickJS** via `rquickjs` (0.15)
  and runs the actual TypeScript conversion libraries from
  `fiduswriter-document-ts` and `fiduswriter-books-ts`.
- **Build-time compilation of TypeScript:**
  - `build.rs` runs `node scripts/bundle.mjs $OUT_DIR` (unless
    `FIDUS_PREBUILT_BUNDLE` is set) and embeds `$OUT_DIR/bridge.js` plus the
    staged static assets (`css/`, `static-libs/zip/mathlive_style.zip`,
    `templates/Classic.docx`, `templates/Free.odt`) via `include_bytes!` into a
    generated `embedded_assets.rs` table.
  - `scripts/bundle.mjs` uses **esbuild** (`platform: "browser"`,
    `format: "iife"`) to compile directly from sibling **TypeScript source**
    directories (`../fiduswriter-document-ts/src`, `../fiduswriter-books-ts/src`,
    `../fwtoolkit/src`) via `onResolve` plugins — not prebuilt npm `dist/`.
    It also:
    - aliases `mathlive` to `mathlive-ssr.min.mjs` (DOM-free SSR build);
    - replaces `tools/svg` with `js/svg.js` (native `resvg` rasterization);
    - inlines `citeproc-plus` `.gz` CSL chunks as `{gz: "<base64>"}` (browser
      catalog, so `process` must stay undefined/`versions.node` falsy at runtime
      so `citeproc-plus` never takes its `node:fs` path);
    - stubs `node:*` and `readable-stream` imports;
    - aliases `jszip` to `jszip/lib/index.js` (NOT the prebundled `jszip.min.js`)
      and `pako` to `js/pako-native.js`, which delegates deflate/inflate to Rust
      `flate2` (`zlib-rs`) via `__native.compress`/`__native.decompress`.
      Do not switch back to `jszip/dist/jszip.min.js`: it inlines pure-JS pako,
      which is ~8x slower in interpreter-only QuickJS (HTML/EPUB zips carrying
      2.7 MB of fallback fonts took ~10 s instead of ~1.5 s).
- **Three-part concatenated bundle (`scripts/bundle.mjs`):**
  1. `js/bootstrap.js` — raw JS **with no `import`/`export`**, prepended verbatim
     first so `console` (stderr only — never stdout!), `TextEncoder`/`TextDecoder`
     (Rust UTF-8), timers (`__tickTimers` / `__nextTimerDelay`), `performance`,
     and minimal `Intl` (`NumberFormat`/`ListFormat`/`DateTimeFormat`) exist
     before any bundled module code runs (`linkedom`→`cssomnom` instantiates
     `new Intl.NumberFormat(...)` at module top level, and esbuild's IIFE module
     init order does NOT guarantee `import "./prelude.js"` first runs first).
  2. `prelude` bundle — `js/prelude.js` built with esbuild into its own IIFE and
     concatenated second. Installs `Blob`/`File`/`FileReader`, `URL`/
     `URLSearchParams`, `Headers`/`Response`, `DecompressionStream` (inflated in
     Rust via `flate2`), `fetch` (handles `fidus-asset:` virtual assets, `file:`,
     `data:`, `blob:`, `http(s):` via ureq, and empty 200 stubs for unresolved
     relative URLs like `runWithStubbedAssets` in `fiduswriter-cli-ts`), and DOM
     globals from `linkedom` (`window`, `document`, `HTMLElement`, `DOMParser`,
     `XMLSerializer`, etc.). `linkedom` gives `innerHTML` HTML parsing and
     `.matches()` CSS selector matching needed by ProseMirror's `DOMParser`.
     `globalThis.Document` is intentionally **left unset** so MathJax's
     `ensureMathJax()` picks `liteAdaptor` rather than `browserAdaptor`.
  3. Main bridge bundle — `js/entry.js` built with esbuild into its own IIFE and
     concatenated last.
- **Bridge (`js/entry.js`):**
  - Mirrors `fiduswriter-cli-ts/src/commands/convert.ts` and `convert-book.ts`:
    imports non-`.fidus` inputs into an in-memory `.fidus` zip via
    `InMemoryNativeImporterBackend` (same archive structure as
    `FilesystemNativeImporterBackend`, `type: "uint8array"`), then reads that
    back with `readFidusBuffer` (port of `fidus-reader.ts`) and runs the real
    `DOCXExporter`/`ODTExporter`/etc. Exporter `.download(blob)` is overridden
    per instance to capture output bytes into Rust without touching disk.
  - Rust drives JS promises manually in `src/engine/mod.rs`: loop over
    `promise.result()`, `ctx.drain_jobs()`, and cached `Function` handles for
    `__tickTimers()` and `__nextTimerDelay()`. Yield immediately (no sleep) when
    a timer is already due; only sleep when a future timer is pending. Do not use
    `ctx.drain_jobs()` errors to abort the main promise — background orphan
    rejections are logged to stderr and ignored.
  - Native bindings are passed to JS on `globalThis.__native` (free functions
    with explicit `<'js>` lifetimes — closures returning `ArrayBuffer<'_>`/
    `Object<'_>` fail lifetime inference with `Function::new`). Never call
    `runtime.*` methods that lock the runtime RefCell from inside
    `context.with(|ctx| ...)` (e.g. `runtime.is_job_pending()`) — it panics with
    `RefCell already borrowed`; use `ctx` / `Function` handles only.
  - QuickJS `max_stack_size` is set to 6 MB (must stay below the OS thread stack
    size of 8 MB).

## Build and test

```bash
pnpm install                # installs esbuild + linkedom + Node test dependencies
cargo build --release       # compiles JS bundle and embeds it via build.rs
pnpm test                   # cargo tests + Node CLI tests + corpus smoke tests
pnpm run test:rust          # Rust integration tests (target/debug/fidusconvert)
pnpm run test:ts            # Node CLI test suite ported from the old TS CLI (target/debug/fidusconvert)
pnpm run test:import-testing       # corpus smoke suite
pnpm run test:import-testing:full  # full 1388-file import + export corpus suite
pnpm run test:all           # all of the above, including the full corpus suite

# After editing js/ files or sibling TS sources:
cargo build                 # build.rs re-runs scripts/bundle.mjs on js/ changes
```

To rebuild only the JS bundle without Cargo:
`node scripts/bundle.mjs build/bundle`.

The Node CLI tests live in `tests/node/` and run the compiled binary directly
(`tests/node/helpers/cli.ts` / `tests/node/convert.test.ts` resolve
`target/debug/fidusconvert`, or `FIDUSCONVERT_BIN` if set). The
`tests/import-testing/` folder is the corpus harness (`scripts/worker.mjs` and
`scripts/export-worker.mjs` invoke `fidusconvert` directly) together with the
derived PKP/DOCX/ODT/Pandoc corpora and reports. Its generated `.cache/`, `out/`
and `work/` folders are gitignored.

## Conventions

- Keep CLI concerns (arg parsing, format detection, stdin/stdout, ZIP `info`,
  exit codes, error messages) in Rust under `src/`.
- Keep conversion logic in JS libraries (`@fiduswriter/document`,
  `@fiduswriter/books`); do not reimplement importers/exporters in Rust.
- Status and console output must go to **stderr** so binary/Pandoc stdout piping
  stays clean (`--to pandoc -` emits raw `document.json` extracted from the zip).
- `--version` must print only the bare semver (e.g. `0.1.31`), matching
  commander output asserted by `fiduswriter-cli-ts` tests.
