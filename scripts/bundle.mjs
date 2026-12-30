/**
 * Compile the Fidus Writer TypeScript conversion libraries and our bridge into
 * a single self-contained JavaScript bundle (IIFE) plus a small set of static
 * assets. Invoked by Cargo's build.rs (into $OUT_DIR) or manually via
 * `pnpm run build:js` (into build/bundle for local testing).
 */

import * as esbuild from "esbuild"
import fs from "node:fs"
import path from "node:path"
import zlib from "node:zlib"
import {fileURLToPath} from "node:url"

const projectDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    ".."
)

const outDir = path.resolve(
    process.argv[2] ||
        process.env.OUT_DIR ||
        path.join(projectDir, "build", "bundle")
)
fs.mkdirSync(outDir, {recursive: true})

function resolveDir(envName, defaultRel) {
    const dir = process.env[envName]
        ? path.resolve(process.env[envName])
        : path.resolve(projectDir, defaultRel)
    if (!fs.existsSync(dir)) {
        throw new Error(
            `Required sibling directory ${dir} not found (set ${envName} to override)`
        )
    }
    return dir
}

const docDir = resolveDir("FIDUSWRITER_DOCUMENT_TS_DIR", "../fiduswriter-document-ts")
const booksDir = resolveDir("FIDUSWRITER_BOOKS_TS_DIR", "../fiduswriter-books-ts")
const fwtoolkitDir = resolveDir("FWTOOLKIT_DIR", "../fwtoolkit")

function findSourceFile(baseDir, sub) {
    const candidates = !sub
        ? ["index.ts", "index.js"]
        : [
              `${sub}.ts`,
              `${sub}/index.ts`,
              `${sub}.js`,
              `${sub}/index.js`
          ]
    for (const cand of candidates) {
        const full = path.join(baseDir, cand)
        if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            return full
        }
    }
    return null
}

function dirResolverPlugin(name, pkgRegex, srcDir) {
    return {
        name,
        setup(build) {
            build.onResolve({filter: pkgRegex}, args => {
                const m = pkgRegex.exec(args.path)
                const sub = m[1] ? m[1].replace(/^\//, "") : ""
                const resolved = findSourceFile(srcDir, sub)
                if (!resolved) {
                    throw new Error(
                        `Cannot resolve ${args.path} in ${srcDir} (subpath "${sub}")`
                    )
                }
                return {path: resolved}
            })
        }
    }
}

const docSrc = path.join(docDir, "src")

const stubPlugin = {
    name: "standalone-stubs",
    setup(build) {
        // Node built-ins must never be required at runtime in our embedded
        // interpreter. They may appear in dead browser-unreachable branches
        // (e.g. citeproc-plus's process.versions.node branch), so replace them
        // with stubs that only throw if actually called.
        build.onResolve({filter: /^node:/}, args => ({
            path: args.path,
            namespace: "node-stub"
        }))
        build.onLoad({filter: /.*/, namespace: "node-stub"}, args => ({
            contents: `
const msg = "Node.js builtin ${args.path} is not available in the standalone fidusconvert binary";
const handler = { get(_t, prop) {
    if (prop === "__esModule") return false;
    if (prop === "default") return module.exports;
    return function() { throw new Error(msg + " (" + String(prop) + ")"); };
}};
module.exports = new Proxy({}, handler);
`,
            loader: "js"
        }))

        // jszip optionally requires readable-stream for Node stream output;
        // returning an empty object disables that optional path cleanly.
        build.onResolve({filter: /^readable-stream$/}, () => ({
            path: "readable-stream",
            namespace: "rs-stub"
        }))
        build.onLoad({filter: /.*/, namespace: "rs-stub"}, () => ({
            contents: "module.exports = {};",
            loader: "js"
        }))

        // DOM-free server-side build of MathLive for convertLatexToMathMl.
        build.onResolve({filter: /^mathlive$/}, () => ({
            path: path.join(
                docDir,
                "node_modules/mathlive/mathlive-ssr.min.mjs"
            )
        }))

        // Use native resvg rasterization for SVG images in DOCX/ODT.
        build.onResolve({filter: /tools\/svg(\.js)?$/}, async args => {
            if (!args.importer.startsWith(docSrc)) return null
            return {path: path.join(projectDir, "js/svg.js")}
        })
    }
}

// Inline CSL style/locale chunks: citeproc-plus's browser catalog imports chunk
// `.gz` files whose default export has the form `{ gz: "<base64>" }` (matching
// citeproc-plus's own browser rollup bundling). Keeping them compressed keeps
// the embedded bundle ~40 MB smaller; decompression runs on demand in Rust.
const gzInlinePlugin = {
    name: "gz-inline-base64",
    setup(build) {
        build.onResolve({filter: /\.gz$/}, args => {
            const resolved = path.isAbsolute(args.path)
                ? args.path
                : path.resolve(args.resolveDir, args.path)
            return {path: resolved, namespace: "gz-inline"}
        })
        build.onLoad({filter: /.*/, namespace: "gz-inline"}, args => {
            const raw = fs.readFileSync(args.path)
            const b64 = raw.toString("base64")
            return {
                contents: `export default { gz: ${JSON.stringify(b64)} };`,
                loader: "js"
            }
        })
    }
}

const dedupeAlias = {
    // Use jszip's modular lib (not prebundled jszip.min.js) so its `require("pako")`
    // resolves to our native flate2-backed pako replacement below.
    jszip: path.join(docDir, "node_modules/jszip/lib/index.js"),
    pako: path.join(projectDir, "js/pako-native.js")
}
for (const pkg of [
    "prosemirror-model",
    "prosemirror-state",
    "prosemirror-transform",
    "prosemirror-view",
    "prosemirror-commands",
    "prosemirror-history",
    "prosemirror-keymap",
    "prosemirror-schema-basic",
    "prosemirror-schema-list",
    "prosemirror-tables",
    "prosemirror-gapcursor",
    "citeproc-plus",
    "bibliojson",
    "fast-xml-parser",
    "fast-deep-equal",
    "orderedmap"
]) {
    const p = path.join(docDir, "node_modules", pkg)
    if (fs.existsSync(p)) {
        dedupeAlias[pkg] = p
    }
}

const commonBuildOptions = {
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: "es2022",
    minifyWhitespace: true,
    minifySyntax: true,
    minifyIdentifiers: true,
    keepNames: true,
    legalComments: "none",
    define: {
        "process.env.NODE_ENV": '"production"',
        "import.meta.url": '"file:///fidus-bridge.js"'
    }
}

// Build the environment prelude separately and prepend it verbatim so it is
// guaranteed to run before any library module in the main bundle, independent of
// bundler module-initialization ordering.
const preludeResult = await esbuild.build({
    ...commonBuildOptions,
    entryPoints: [path.join(projectDir, "js/prelude.js")],
    logLevel: "info"
})

const result = await esbuild.build({
    ...commonBuildOptions,
    entryPoints: [path.join(projectDir, "js/entry.js")],
    alias: dedupeAlias,
    nodePaths: [
        path.join(docDir, "node_modules"),
        path.join(booksDir, "node_modules"),
        path.join(projectDir, "node_modules")
    ],
    plugins: [
        dirResolverPlugin(
            "fidus-document-src",
            /^@fiduswriter\/document(\/.*)?$/,
            docSrc
        ),
        dirResolverPlugin(
            "fidus-books-src",
            /^@fiduswriter\/books(\/.*)?$/,
            path.join(booksDir, "src")
        ),
        dirResolverPlugin(
            "fwtoolkit-src",
            /^fwtoolkit(\/.*)?$/,
            path.join(fwtoolkitDir, "src")
        ),
        stubPlugin,
        gzInlinePlugin
    ],
    metafile: true,
    logLevel: "info"
})

const bootstrapText = fs.readFileSync(
    path.join(projectDir, "js/bootstrap.js"),
    "utf8"
)

fs.writeFileSync(
    path.join(outDir, "bridge.js"),
    bootstrapText +
        "\n;\n" +
        preludeResult.outputFiles[0].text +
        "\n;\n" +
        result.outputFiles[0].text
)
fs.writeFileSync(
    path.join(outDir, "metafile.json"),
    JSON.stringify(result.metafile, null, 2)
)

// Stage embedded static assets under their bridge asset keys.
function stageAsset(srcFile, key) {
    if (!fs.existsSync(srcFile)) {
        throw new Error(`Missing static asset ${srcFile}`)
    }
    const dest = path.join(outDir, "assets", key)
    fs.mkdirSync(path.dirname(dest), {recursive: true})
    fs.copyFileSync(srcFile, dest)
}

stageAsset(
    path.join(docDir, "css/document.css"),
    "css/document.css"
)
stageAsset(
    path.join(booksDir, "css/book.css"),
    "books/css/book.css"
)
stageAsset(
    path.join(docDir, "static-libs/zip/mathlive_style.zip"),
    "static-libs/zip/mathlive_style.zip"
)
stageAsset(
    path.join(
        docDir,
        "static-libs/css/libs/mathlive/mathlive.css"
    ),
    "static-libs/css/libs/mathlive/mathlive.css"
)
for (const font of [
    "LibertinusSerif-Regular.ttf",
    "LibertinusSerif-Bold.ttf",
    "LibertinusSerif-Italic.ttf",
    "LibertinusSerif-BoldItalic.ttf",
    "JetBrainsMono-Regular.ttf",
    "JetBrainsMono-Bold.ttf"
]) {
    stageAsset(
        path.join(docDir, "css/fonts", font),
        `css/fonts/${font}`
    )
}
stageAsset(
    path.join(projectDir, "templates/Classic.docx"),
    "templates/Classic.docx"
)
stageAsset(
    path.join(projectDir, "templates/Free.odt"),
    "templates/Free.odt"
)

const bridgeSize = fs.statSync(path.join(outDir, "bridge.js")).size
console.log(
    `Bundle written to ${path.join(outDir, "bridge.js")} (${(bridgeSize / 1024 / 1024).toFixed(2)} MB)`
)
