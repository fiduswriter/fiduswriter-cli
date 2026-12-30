#!/usr/bin/env node
// Import a single DOCX/ODT/Pandoc-JSON file through the standalone Rust
// `fidusconvert` binary and emit a detailed JSON result. Source probing and
// Fidus-document analysis remain independent of the conversion engine.
import {readFile, mkdir, stat, rm} from "node:fs/promises"
import {execFileSync, spawnSync} from "node:child_process"
import {dirname, join, basename} from "node:path"
import JSZip from "jszip"

import {probePandocAst} from "./probe-pandoc.mjs"
import {probeSource, tokenize, compareTokens} from "./probe-source.mjs"
import {analyzeFidus, compareFidusToSource} from "./analyze-fidus.mjs"
import {resolveFidusconvert, projectRoot} from "./cli-bin.mjs"

const inputPath = process.argv[2]
const fidusOutputPath = process.argv[3] || ""


async function main() {
    const started = Date.now()
    const isPandocJson = inputPath.toLowerCase().endsWith(".pandoc.json")
    const ext = isPandocJson ? "pandoc-json" : inputPath.toLowerCase().split(".").pop()
    const buffer = await readFile(inputPath)

    let source = null
    let sourceError = null
    let pandocDoc = null
    let pandocImages = {}
    let pandocImageTargets = 0
    let catdocText = ""
    let catdocError = null
    if (isPandocJson) {
        try {
            pandocDoc = JSON.parse(buffer.toString("utf8"))
            source = probePandocAst(pandocDoc)
        } catch (err) {
            sourceError = `${err?.name || "Error"}: ${err?.message || err}`
        }
        let meta = null
        try {
            meta = JSON.parse(await readFile(inputPath.replace(/\.pandoc\.json$/i, ".meta.json"), "utf8"))
        } catch {}
        const mediaDir = meta?.mediaDir || join(
            dirname(inputPath),
            "media",
            basename(inputPath).replace(/\.pandoc\.json$/i, "")
        )
        const targets = new Set()
        const collectTargets = n => {
            if (!n || typeof n !== "object") return
            if (Array.isArray(n)) { n.forEach(collectTargets); return }
            if (n.t === "Image" && Array.isArray(n.c?.[2])) {
                if (n.c[2][0]) targets.add(String(n.c[2][0]))
            }
            for (const v of Object.values(n)) collectTargets(v)
        }
        collectTargets(pandocDoc)
        pandocImageTargets = targets.size
        for (const target of targets) {
            const candidates = [
                join(mediaDir, target.replace(/^\.\//, "")),
                join(mediaDir, basename(target)),
                join(mediaDir, decodeURIComponent(basename(target)))
            ]
            for (const c of candidates) {
                try {
                    pandocImages[target] = new Blob([await readFile(c)])
                    break
                } catch {}
            }
        }
        if (meta?.visibleTextPath) {
            try {
                catdocText = await readFile(meta.visibleTextPath, "utf8")
            } catch (err) {
                catdocError = `${err?.name || "Error"}: ${err?.message || err}`
            }
        } else if (meta?.sourceDoc) {
            try {
                catdocText = execFileSync("catdoc", ["-u", meta.sourceDoc], {
                    encoding: "utf8",
                    timeout: 30000,
                    maxBuffer: 64 * 1024 * 1024,
                    stdio: ["ignore", "pipe", "ignore"],
                    env: {...process.env, TMPDIR: join(process.cwd(), ".cache")}
                })
            } catch (err) {
                catdocError = `${err?.name || "Error"}: ${err?.message || err}`
            }
        }
    } else {
        try {
            source = await probeSource(inputPath)
        } catch (err) {
            sourceError = `${err?.name || "Error"}: ${err?.message || err}`
        }
    }

    const binary = resolveFidusconvert()
    const tmpRoot = join(projectRoot, ".cache", "tmp")
    await mkdir(tmpRoot, {recursive: true})
    let actualFidusPath = fidusOutputPath
    let tempFidus = false
    if (!actualFidusPath) {
        const tmpDir = tmpRoot
        actualFidusPath = join(
            tmpDir,
            `import-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.fidus`
        )
        tempFidus = true
    } else {
        await mkdir(dirname(actualFidusPath), {recursive: true})
    }

    const fromFormat = isPandocJson ? "pandoc" : ext
    let importError = null
    let statusText = ""
    let ok = false
    let warnings = []
    try {
        const proc = spawnSync(
            binary,
            [
                "--from",
                fromFormat,
                "--to",
                "fidus",
                inputPath,
                actualFidusPath
            ],
            {
                encoding: "utf8",
                timeout: 120000,
                maxBuffer: 64 * 1024 * 1024,
                env: {
                    ...process.env,
                    TMPDIR: join(projectRoot, ".cache", "tmp")
                }
            }
        )
        const stderrLines = (proc.stderr || "")
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(Boolean)
        const statusIndex = stderrLines.findIndex(line =>
            line.startsWith("Converting ")
        )
        if (statusIndex >= 0) {
            stderrLines.splice(statusIndex, 1)
        }
        if (proc.error || proc.status !== 0) {
            importError = proc.error
                ? `${proc.error.name || "Error"}: ${proc.error.message || proc.error}`
                : stderrLines.join("; ") ||
                  `fidusconvert exited with status ${proc.status}`
            ok = false
            warnings = stderrLines
                .filter(line => !importError.includes(line))
                .map(line => `warn: ${line}`)
        } else {
            let outputSize = 0
            try {
                outputSize = (await stat(actualFidusPath)).size
            } catch {}
            if (outputSize > 0) {
                ok = true
                statusText = `${basename(inputPath)} successfully imported.`
                warnings = stderrLines.map(line => `warn: ${line}`)
            } else {
                importError = "Import succeeded but produced no .fidus file"
            }
        }
    } catch (err) {
        importError = `${err?.name || "Error"}: ${err?.message || err}`
        ok = false
    }

    let saveData = null
    let fidusAnalysis = null
    let comparison = null
    let endToEnd = null
    let fidusError = null
    if (ok) {
        try {
            const zip = await JSZip.loadAsync(await readFile(actualFidusPath))
            const documentText = await zip.file("document.json")?.async("string")
            const bibliographyText =
                (await zip.file("bibliography.json")?.async("string")) || "{}"
            const imagesText =
                (await zip.file("images.json")?.async("string")) || "{}"
            if (!documentText) {
                throw new Error("Import produced archive without document.json")
            }
            const docJson = JSON.parse(documentText)
            let content
            let comments
            if (docJson.type === "doc") {
                content = docJson
                comments = docJson.comments || {}
            } else {
                content = docJson.content
                comments = docJson.comments || {}
            }
            if (!content) {
                throw new Error("Import produced archive without document content")
            }
            const bibliography = JSON.parse(bibliographyText)
            const imageEntries = JSON.parse(imagesText)
            saveData = {content, comments, bibliography}
            fidusAnalysis = analyzeFidus({
                content,
                comments,
                bibliography,
                imageMeta: {images: imageEntries}
            })
            if (source && !sourceError) {
                comparison = compareFidusToSource(
                    saveData,
                    source,
                    source.texts
                )
                if (isPandocJson && catdocText) {
                    endToEnd = compareFidusToSource(
                        saveData,
                        {},
                        {
                            body: catdocText,
                            deleted: "",
                            comments: "",
                            headers: "",
                            footers: ""
                        }
                    )
                }
            }
        } catch (err) {
            fidusError = `${err?.name || "Error"}: ${err?.message || err}`
        }
    }
    if (tempFidus) {
        await rm(actualFidusPath, {force: true})
    }

    const result = {
        file: inputPath,
        basename: inputPath.split("/").pop(),
        format: ext,
        sizeBytes: buffer.length,
        ok: ok && !fidusError,
        importError,
        fidusError,
        statusText,
        durationMs: Date.now() - started,
        warnings,
        warningCount: warnings.length,
        sourceError,
        source: source ? {
            features: source.features,
            texts: {
                mainChars: (source.texts.main || "").length,
                bodyChars: (source.texts.body || "").length,
                notesChars: (source.texts.notes || "").length,
                commentsChars: (source.texts.comments || "").length,
                headersChars: (source.texts.headers || "").length,
                footersChars: (source.texts.footers || "").length,
                textboxesChars: (source.texts.textboxes || "").length,
                deletedChars: (source.texts.deleted || "").length
            }
        } : null,
        fidus: fidusAnalysis ? {features: fidusAnalysis.features} : null,
        pandocDiagnostics: isPandocJson ? {
            pandocImageTargets,
            pandocImagesLoaded: Object.keys(pandocImages).length,
            referenceSourceChars: catdocText.length,
            referenceKind: catdocText ? "visible-text" : "none",
            catdocError,
            conversionRecall: (catdocText && source) ? compareTokens(tokenize(catdocText), tokenize([source.texts.body || "", source.texts.meta || ""].join(" "))).recall : null,
            conversionMissingTokens: (catdocText && source) ? compareTokens(tokenize(catdocText), tokenize([source.texts.body || "", source.texts.meta || ""].join(" "))).missingTokens.slice(0, 10) : []
        } : undefined,
        endToEnd: endToEnd ? {
            sourceTokenCount: endToEnd.retained.sourceTokenCount,
            targetTokenCount: endToEnd.retained.targetTokenCount,
            retainedRecall: endToEnd.retained.recall,
            missingTokens: endToEnd.retained.missingTokens
        } : undefined,
        comparison: comparison ? {
            body: {
                sourceTokenCount: comparison.body.sourceTokenCount,
                targetTokenCount: comparison.body.targetTokenCount,
                matchedTokenCount: comparison.body.matchedTokenCount,
                recall: comparison.body.recall,
                missingTokenKinds: comparison.body.missingTokenKinds,
                missingTokens: comparison.body.missingTokens
            },
            contentOnly: {
                sourceTokenCount: comparison.contentOnly.sourceTokenCount,
                targetTokenCount: comparison.contentOnly.targetTokenCount,
                matchedTokenCount: comparison.contentOnly.matchedTokenCount,
                recall: comparison.contentOnly.recall,
                missingTokenKinds: comparison.contentOnly.missingTokenKinds,
                missingTokens: comparison.contentOnly.missingTokens
            },
            retained: {
                sourceTokenCount: comparison.retained.sourceTokenCount,
                targetTokenCount: comparison.retained.targetTokenCount,
                matchedTokenCount: comparison.retained.matchedTokenCount,
                recall: comparison.retained.recall,
                missingTokenKinds: comparison.retained.missingTokenKinds,
                missingTokens: comparison.retained.missingTokens
            },
            all: {
                sourceTokenCount: comparison.all.sourceTokenCount,
                targetTokenCount: comparison.all.targetTokenCount,
                matchedTokenCount: comparison.all.matchedTokenCount,
                recall: comparison.all.recall,
                missingTokenKinds: comparison.all.missingTokenKinds,
                missingTokens: comparison.all.missingTokens
            }
        } : null,
        fidusPath: fidusOutputPath || null
    }
    process.stdout.write(`\n__RESULT__${JSON.stringify(result)}\n`)
}

main().catch(err => {
    process.stderr.write(`WORKER_FATAL: ${err?.stack || err}\n`)
    process.exit(1)
})
