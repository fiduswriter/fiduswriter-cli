// Bridge between the Rust `fidusconvert` binary and Fidus Writer's TypeScript
// document/book libraries. Mirrors the conversion pipeline of
// fiduswriter-cli-ts/src/commands/convert.ts and convert-book.ts so that the
// exact same importers, exporters, schema transforms, and CSL logic run.
//
// NOTE: scripts/bundle.mjs builds js/prelude.js into a separate bundle and
// prepends it verbatim to this bundle's code so all web API globals exist before
// any library in this graph (fwtoolkit, jszip, bibliojson, prettier, …) runs.

import JSZip from "jszip"
import {Node as PMNode} from "prosemirror-model"
import {initSettings} from "fwtoolkit"

import {docSchema} from "@fiduswriter/document/schema/document/index"
import {FW_DOCUMENT_VERSION} from "@fiduswriter/document/schema"
import {
    generateDocxTemplate,
    generateOdtTemplate
} from "@fiduswriter/document/exporter/template"
import {DocxImporter} from "@fiduswriter/document/importer/docx"
import {OdtImporter} from "@fiduswriter/document/importer/odt"
import {PandocImporter} from "@fiduswriter/document/importer/pandoc"
import {HtmlImporter} from "@fiduswriter/document/importer/html"
import {ShrinkFidus} from "@fiduswriter/document/exporter/native/shrink"
import {ZipFidus} from "@fiduswriter/document/exporter/native/zip"
import {acceptAllNoInsertions} from "@fiduswriter/document/transform"

import {DOCXExporter} from "@fiduswriter/document/exporter/docx"
import {ODTExporter} from "@fiduswriter/document/exporter/odt"
import {LatexExporter} from "@fiduswriter/document/exporter/latex"
import {HTMLExporter} from "@fiduswriter/document/exporter/html"
import {EpubExporter} from "@fiduswriter/document/exporter/epub"
import {JATSExporter} from "@fiduswriter/document/exporter/jats"
import {PandocExporter} from "@fiduswriter/document/exporter/pandoc"
import {TEIExporter} from "@fiduswriter/document/exporter/tei"
import {MarkdownExporter} from "@fiduswriter/document/exporter/markdown"
import {TypstExporter} from "@fiduswriter/document/exporter/typst"

import {DOCXBookExporter} from "@fiduswriter/books/exporter/docx"
import {ODTBookExporter} from "@fiduswriter/books/exporter/odt"
import {LatexBookExporter} from "@fiduswriter/books/exporter/latex"
import {HTMLBookExporter} from "@fiduswriter/books/exporter/html"
import {EpubBookExporter} from "@fiduswriter/books/exporter/epub"
import {BITSBookExporter} from "@fiduswriter/books/exporter/bits"
import {NativeBookExporter} from "@fiduswriter/books/exporter/native"

import {readFidusBuffer} from "./fidus-reader.js"
import {readFidusBookBuffer} from "./fidus-book-reader.js"
import {loadCSL} from "./csl.js"
import {loadDocxTemplate, loadOdtTemplate} from "./templates.js"
import {getDefaultTemplate} from "./default-template.js"
import {InMemoryNativeImporterBackend} from "./importer-backend.js"

const native = globalThis.__native

let initialized = false

function resolveStaticUrl(path) {
    if (/^(https?:|file:|\/|data:)/i.test(path)) {
        return path
    }
    if (path.startsWith("css/document/")) {
        const key = "css/" + path.slice("css/document/".length)
        if (native.assetExists(key)) return "fidus-asset:" + key
        return path
    }
    if (path.startsWith("css/book.css")) {
        const key = "books/css/book.css"
        if (native.assetExists(key)) return "fidus-asset:" + key
        return path
    }
    const key = "static-libs/" + path
    if (native.assetExists(key)) return "fidus-asset:" + key
    return path
}

function ensureInit() {
    if (initialized) return
    initSettings({
        apiUrl: url => url,
        getCsrfToken: () => "",
        gettext: msgid => msgid,
        staticUrl: resolveStaticUrl,
        interpolate: fmt => fmt
    })
    initialized = true
}

const TRACK_CAPABLE_FORMATS = ["html", "epub", "docx", "odt"]
const ALWAYS_RESOLVE_FORMATS = [
    "latex",
    "jats",
    "pandoc",
    "tei",
    "markdown",
    "typst"
]

function mathOutputFromOptions(options) {
    const value = options.mathOutput || "mathml"
    if (value !== "mathml" && value !== "svg") {
        throw new Error(
            `Invalid --math-output value "${value}". Use "mathml" or "svg".`
        )
    }
    return value
}

function trackedChangesFromOptions(options) {
    const value = options.trackedChanges || "resolve"
    if (value !== "resolve" && value !== "include") {
        throw new Error(
            `Invalid --tracked-changes value "${value}". Use "resolve" or "include".`
        )
    }
    return value
}

function resolveDocTrackedChanges(doc) {
    const pmDoc = PMNode.fromJSON(docSchema, doc.content)
    const resolved = acceptAllNoInsertions(pmDoc)
    return {...doc, content: resolved.toJSON()}
}

function htmlConverterOptions(options, trackedChanges) {
    const converterOptions = {}
    if (mathOutputFromOptions(options) === "svg") {
        converterOptions.mathOutput = "svg"
    }
    if (trackedChanges === "include") {
        converterOptions.trackChanges = true
    }
    return converterOptions
}

/**
 * Run an exporter instance whose `download(blob)` method has been replaced by a
 * capture callback, and return the output bytes as a Uint8Array.
 */
async function runExporterToBytes(exporter) {
    let captured = null
    exporter.download = blob => {
        captured = blob
        return Promise.resolve(blob)
    }
    const result = await exporter.init()
    if (!captured && result instanceof Blob) {
        captured = result
    }
    if (!captured) {
        throw new Error("Exporter did not produce any output")
    }
    return new Uint8Array(await captured.arrayBuffer())
}

async function exportFromFidusBuffer(
    fidusBytes,
    inputLabel,
    toFormat,
    options
) {
    const {
        doc: readDoc,
        bibDB,
        imageDB
    } = await readFidusBuffer(fidusBytes, inputLabel)
    const styleToUse =
        options.style || readDoc.settings.citationstyle || "apa"
    const {csl, styleName} = await loadCSL(styleToUse)
    const trackedChanges = trackedChangesFromOptions(options)
    const shouldResolveTrackedChanges =
        ALWAYS_RESOLVE_FORMATS.includes(toFormat) ||
        (TRACK_CAPABLE_FORMATS.includes(toFormat) &&
            trackedChanges === "resolve")
    const doc = shouldResolveTrackedChanges
        ? resolveDocTrackedChanges(readDoc)
        : readDoc
    doc.settings.citationstyle = styleName
    const updated = new Date()

    switch (toFormat) {
        case "fidus": {
            const shrinker = new ShrinkFidus(doc, imageDB, bibDB)
            const {
                doc: shrunkDoc,
                shrunkImageDB,
                shrunkBibDB,
                httpIncludes
            } = await shrinker.init()
            const zipper = new ZipFidus(
                doc.id,
                shrunkDoc,
                shrunkImageDB,
                shrunkBibDB,
                httpIncludes,
                true,
                false,
                undefined
            )
            const blob = await zipper.init()
            return new Uint8Array(await blob.arrayBuffer())
        }
        case "docx": {
            const templateBlob = options.docxTemplate
                ? await loadDocxTemplate(options.docxTemplate)
                : await generateDocxTemplate(doc.content)
            const exporter = new DOCXExporter(
                doc,
                "",
                bibDB,
                imageDB,
                csl,
                templateBlob
            )
            return runExporterToBytes(exporter)
        }
        case "odt": {
            const templateBlob = options.odtTemplate
                ? await loadOdtTemplate(options.odtTemplate)
                : await generateOdtTemplate(doc.content)
            const exporter = new ODTExporter(
                doc,
                "",
                bibDB,
                imageDB,
                csl,
                templateBlob
            )
            return runExporterToBytes(exporter)
        }
        case "latex":
            return runExporterToBytes(
                new LatexExporter(doc, bibDB, imageDB, updated)
            )
        case "html":
            return runExporterToBytes(
                new HTMLExporter(
                    doc,
                    bibDB,
                    imageDB,
                    csl,
                    updated,
                    [],
                    htmlConverterOptions(options, trackedChanges)
                )
            )
        case "epub":
            return runExporterToBytes(
                new EpubExporter(
                    doc,
                    bibDB,
                    imageDB,
                    csl,
                    updated,
                    [],
                    htmlConverterOptions(options, trackedChanges)
                )
            )
        case "jats":
            return runExporterToBytes(
                new JATSExporter(
                    doc,
                    bibDB,
                    imageDB,
                    csl,
                    updated,
                    options.jatsType || "article"
                )
            )
        case "pandoc":
            return runExporterToBytes(
                new PandocExporter(doc, bibDB, imageDB, csl, updated)
            )
        case "tei":
            return runExporterToBytes(
                new TEIExporter(doc, bibDB, imageDB, csl, updated)
            )
        case "markdown":
            return runExporterToBytes(
                new MarkdownExporter(doc, bibDB, imageDB, updated)
            )
        case "typst":
            return runExporterToBytes(
                new TypstExporter(doc, bibDB, imageDB, updated)
            )
        default:
            throw new Error(`Export to ${toFormat} is not supported`)
    }
}

async function htmlImageFiles(inputPath, inputDir) {
    const bytes = native.readFile(inputPath)
    const html = new TextDecoder().decode(new Uint8Array(bytes))
    const files = {}
    const srcRegex = /<img[^>]+src="([^"]+)"/gi
    let match
    const baseDir = (inputDir || "").replace(/\/+$/, "")
    while ((match = srcRegex.exec(html)) !== null) {
        const src = match[1]
        if (
            !src ||
            src.startsWith("data:") ||
            /^[a-z][a-z0-9+.-]*:\/\//i.test(src) ||
            files[src]
        ) {
            continue
        }
        try {
            const decoded = decodeURIComponent(src).replace(/^\/+/, "")
            const fullPath = baseDir ? `${baseDir}/${decoded}` : decoded
            if (native.fileExists(fullPath)) {
                files[src] = new Blob([native.readFile(fullPath)])
            }
        } catch {
            // Leave resolution to the fetch path, as in fiduswriter-cli-ts.
        }
    }
    return files
}

async function importToFidusBytes(inputBytes, fromFormat, inputPath, inputDir) {
    const file = new Blob([inputBytes])
    const user = {id: 1, name: "CLI User", username: "cli"}
    const template = getDefaultTemplate()
    const getTemplate = async () => template

    const backend = new InMemoryNativeImporterBackend()
    let result

    switch (fromFormat) {
        case "docx": {
            const importer = new DocxImporter(file, user, "/cli-import/", "default", {
                getTemplate,
                nativeBackend: backend
            })
            result = await importer.init()
            break
        }
        case "odt": {
            const importer = new OdtImporter(file, user, "/cli-import/", "default", {
                getTemplate,
                nativeBackend: backend
            })
            result = await importer.init()
            break
        }
        case "pandoc": {
            const importBibliography = async () => ({db: {}})
            // Mirror `fiduswriter-cli-ts` CLI import: a Pandoc JSON file may
            // reference extracted images relative to the input file (or in
            // `<inputDir>/media/<stem>/`, the layout produced by
            // `pandoc --extract-media`). Load those files so images survive.
            const files = {}
            if (inputPath) {
                try {
                    const pandocJson = JSON.parse(
                        new TextDecoder().decode(new Uint8Array(inputBytes))
                    )
                    const targets = new Set()
                    const collectTargets = node => {
                        if (!node || typeof node !== "object") return
                        if (Array.isArray(node)) {
                            node.forEach(collectTargets)
                            return
                        }
                        if (
                            node.t === "Image" &&
                            Array.isArray(node.c?.[2]) &&
                            node.c[2][0]
                        ) {
                            targets.add(String(node.c[2][0]))
                        }
                        for (const value of Object.values(node)) {
                            collectTargets(value)
                        }
                    }
                    collectTargets(pandocJson)
                    const baseName = p =>
                        String(p || "").replace(/\\/g, "/").split("/").pop() ||
                        ""
                    const stem = baseName(inputPath)
                        .replace(/\.pandoc\.json$/i, "")
                        .replace(/\.json$/i, "")
                    const baseDir = (inputDir || "").replace(/\/+$/, "")
                    const images = {}
                    for (const target of targets) {
                        const clean = target.replace(/^\.\//, "")
                        const targetName = baseName(clean)
                        const candidates = []
                        if (baseDir) {
                            candidates.push(`${baseDir}/${clean}`)
                            candidates.push(
                                `${baseDir}/media/${stem}/${clean}`
                            )
                            candidates.push(
                                `${baseDir}/media/${stem}/${targetName}`
                            )
                        } else {
                            candidates.push(clean)
                        }
                        for (const candidate of candidates) {
                            try {
                                if (native.fileExists(candidate)) {
                                    images[target] = new Blob([
                                        native.readFile(candidate)
                                    ])
                                    break
                                }
                            } catch {
                                // Try the next candidate location.
                            }
                        }
                    }
                    if (Object.keys(images).length) {
                        files.images = images
                    }
                } catch {
                    // Non-JSON input is handled by PandocImporter's own error.
                }
            }
            const importer = new PandocImporter(
                file,
                user,
                "/cli-import/",
                "default",
                {
                    getTemplate,
                    importBibliography,
                    nativeBackend: backend,
                    files
                }
            )
            result = await importer.init()
            break
        }
        case "html": {
            let importFile = file
            const files = {}
            const isZip =
                inputBytes.byteLength >= 2 &&
                inputBytes[0] === 0x50 &&
                inputBytes[1] === 0x4b
            if (isZip) {
                const zip = await JSZip.loadAsync(inputBytes)
                const htmlEntry = zip.file("document.html")
                if (htmlEntry) {
                    importFile = new Blob([await htmlEntry.async("string")], {
                        type: "text/html"
                    })
                    const images = {}
                    const imagePromises = []
                    zip.forEach((path, entry) => {
                        if (entry.dir || !path.startsWith("images/")) {
                            return
                        }
                        imagePromises.push(
                            entry
                                .async("arraybuffer")
                                .then(imageBuffer => {
                                    images[path] = new Blob([imageBuffer])
                                })
                        )
                    })
                    await Promise.all(imagePromises)
                    files.images = images
                    const bibEntry = zip.file("bibliography.bib")
                    if (bibEntry) {
                        files.bibliography =
                            await bibEntry.async("string")
                    }
                }
            } else if (inputPath) {
                files.images = await htmlImageFiles(inputPath, inputDir)
            }
            const importer = new HtmlImporter(
                importFile,
                user,
                "/cli-import/",
                "default",
                {
                    getTemplate,
                    nativeBackend: backend,
                    files
                }
            )
            result = await importer.init()
            break
        }
        default:
            throw new Error(`Import from ${fromFormat} is not supported`)
    }

    if (!result.ok) {
        throw new Error(`Import failed: ${result.statusText}`)
    }
    if (!backend.lastOutputBytes) {
        throw new Error("Import produced no document archive")
    }
    return backend.lastOutputBytes
}

async function convert(inputBytes, inputPath, inputDir, fromFormat, toFormat, optionsJson) {
    ensureInit()
    const options = JSON.parse(optionsJson || "{}")

    trackedChangesFromOptions(options)

    let fidusBytes
    if (fromFormat === "fidus") {
        fidusBytes = inputBytes
    } else {
        fidusBytes = await importToFidusBytes(
            inputBytes,
            fromFormat,
            inputPath || "",
            inputDir || ""
        )
    }
    const label = inputPath || fidusBytes.length.toString()
    const outBytes = await exportFromFidusBuffer(
        fidusBytes,
        label,
        toFormat,
        options
    )
    return outBytes
}

const CLI_USER = {id: 1, name: "CLI User", username: "cli"}

async function convertBook(inputBytes, toFormat, optionsJson) {
    ensureInit()
    const options = JSON.parse(optionsJson || "{}")

    const {book, documentList} = await readFidusBookBuffer(inputBytes)
    if (documentList.length === 0) {
        throw new Error("The book has no chapters to export.")
    }

    const originalStyle = options.style
    const styleToUse =
        options.style ||
        documentList[0].settings.citationstyle ||
        "apa"
    const {csl, styleName} = await loadCSL(styleToUse)
    if (originalStyle && styleName !== originalStyle) {
        console.error(
            `Unknown citation style "${originalStyle}". Falling back to the default style "${styleName}".`
        )
    }
    documentList.forEach(doc => {
        doc.settings.citationstyle = styleName
    })

    const now = new Date()
    const nowSeconds = Math.floor(now.getTime() / 1000)

    switch (toFormat) {
        case "fidusbook": {
            const exporter = new NativeBookExporter(
                docSchema,
                book,
                CLI_USER,
                documentList,
                nowSeconds
            )
            return runExporterToBytes(exporter)
        }
        case "docx": {
            const templateBlob = await loadDocxTemplate(options.docxTemplate)
            const sentinel = "fidusbook-cli-template://docx"
            globalThis.__registerFetchOverride(
                sentinel,
                templateBlob
            )
            const exporter = new DOCXBookExporter(
                docSchema,
                csl,
                book,
                CLI_USER,
                documentList,
                nowSeconds
            )
            exporter.templateUrl = sentinel
            return runExporterToBytes(exporter)
        }
        case "odt": {
            const templateBlob = await loadOdtTemplate(options.odtTemplate)
            const sentinel = "fidusbook-cli-template://odt"
            globalThis.__registerFetchOverride(
                sentinel,
                templateBlob
            )
            const exporter = new ODTBookExporter(
                docSchema,
                csl,
                book,
                CLI_USER,
                documentList,
                nowSeconds
            )
            exporter.templateUrl = sentinel
            return runExporterToBytes(exporter)
        }
        case "latex": {
            const exporter = new LatexBookExporter(
                docSchema,
                book,
                CLI_USER,
                documentList,
                nowSeconds
            )
            return runExporterToBytes(exporter)
        }
        case "html": {
            const exporter = new HTMLBookExporter(
                docSchema,
                csl,
                [],
                book,
                CLI_USER,
                documentList,
                nowSeconds,
                true,
                {relativeUrls: true}
            )
            return runExporterToBytes(exporter)
        }
        case "epub": {
            const exporter = new EpubBookExporter(
                docSchema,
                csl,
                [],
                book,
                CLI_USER,
                documentList,
                nowSeconds
            )
            return runExporterToBytes(exporter)
        }
        case "jats": {
            const exporter = new BITSBookExporter(
                docSchema,
                csl,
                book,
                CLI_USER,
                documentList,
                nowSeconds
            )
            return runExporterToBytes(exporter)
        }
        default:
            throw new Error(`Export to ${toFormat} is not supported`)
    }
}

globalThis.__fidusBridge = {
    fwVersion: FW_DOCUMENT_VERSION,
    convert,
    convertBook
}
