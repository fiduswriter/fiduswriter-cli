#!/usr/bin/env node
// Export one imported .fidus file to ODT and DOCX through the standalone Rust
// `fidusconvert` binary, then verify both outputs can be read by Pandoc.
import {readFile, mkdir, stat} from "node:fs/promises"
import {spawnSync} from "node:child_process"
import {dirname, join, basename} from "node:path"
import JSZip from "jszip"

import {flattenFidusText} from "./analyze-fidus.mjs"
import {projectRoot, resolveFidusconvert} from "./cli-bin.mjs"

const fidusPath = process.argv[2]
const outputStem = process.argv[3]
const inputRel = process.argv[4] || fidusPath
const inputCorpus = process.argv[5] || "unknown"
const inputLabel = process.argv[6] || "unknown"

function readWithPandoc(format, path, timeoutMs) {
    const tmpDir = join(projectRoot, ".cache", "tmp")
    const start = Date.now()
    const result = spawnSync("pandoc", ["-f", format, "-t", "plain", path], {
        encoding: "utf8",
        timeout: timeoutMs,
        maxBuffer: 128 * 1024 * 1024,
        env: {...process.env, TMPDIR: tmpDir}
    })
    const err = result.error
    const timedOut = err?.code === "ETIMEDOUT"
    const ok = !timedOut && !err && result.status === 0
    return {
        tool: "pandoc",
        ok,
        format,
        durationMs: Date.now() - start,
        textChars: (result.stdout || "").trim().length,
        error: timedOut
            ? `TIMEOUT after ${timeoutMs}ms`
            : err
              ? `${err.code || err.name || "Error"}: ${err.message || err}`
              : result.status !== 0
                ? `exit ${result.status}`
                : null,
        stderr: (result.stderr || "").trim().slice(0, 1000) || null
    }
}

async function readFidusInfo(path) {
    const zip = await JSZip.loadAsync(await readFile(path))
    const documentText = await zip.file("document.json")?.async("string")
    if (!documentText) {
        throw new Error("Missing document.json in .fidus file")
    }
    const docJson = JSON.parse(documentText)
    let content
    let settings
    if (docJson.type === "doc") {
        content = docJson
        settings = docJson.attrs || {}
    } else {
        content = docJson.content
        settings = docJson.settings || content?.attrs || {}
    }
    return {
        text: content ? flattenFidusText(content) : "",
        citationStyle: settings.citationstyle || "apa"
    }
}

function stripStatusLine(stderr) {
    const lines = String(stderr || "")
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean)
    const statusIndex = lines.findIndex(line => line.startsWith("Converting "))
    if (statusIndex >= 0) {
        lines.splice(statusIndex, 1)
    }
    return lines
}

async function exportOneFormat(
    format,
    fidusPath,
    outputPath,
    timeoutMs,
    fidusText,
    binary
) {
    await mkdir(dirname(outputPath), {recursive: true})
    const start = Date.now()
    let proc
    let spawnError = null
    try {
        proc = spawnSync(
            binary,
            ["--from", "fidus", "--to", format, fidusPath, outputPath],
            {
                encoding: "utf8",
                timeout: timeoutMs,
                maxBuffer: 64 * 1024 * 1024,
                env: {
                    ...process.env,
                    TMPDIR: join(projectRoot, ".cache", "tmp")
                }
            }
        )
    } catch (err) {
        spawnError = err
    }
    const durationMs = Date.now() - start
    const stderrLines = proc ? stripStatusLine(proc.stderr) : []

    let sizeBytes = 0
    try {
        sizeBytes = (await stat(outputPath)).size
    } catch {}

    let exportError = null
    if (spawnError) {
        exportError = `${spawnError?.name || "Error"}: ${spawnError?.message || spawnError}`
    } else if (proc.error) {
        exportError = `${proc.error.name || "Error"}: ${proc.error.message || proc.error}`
    } else if (proc.status !== 0) {
        exportError =
            stderrLines.join("\n") || `fidusconvert exited with status ${proc.status}`
    }

    const errors = []
    const warnings = proc && proc.status === 0 ? stderrLines : []
    const exportOk = !exportError && errors.length === 0 && sizeBytes > 0
    let reader = null
    if (exportOk) {
        reader = readWithPandoc(format, outputPath, timeoutMs)
        if (reader && fidusText && reader.ok && reader.textChars === 0) {
            reader.ok = false
            reader.error = "Pandoc read an empty document for non-empty source"
        }
    }
    return {
        ok: exportOk && Boolean(reader?.ok),
        outputPath,
        sizeBytes,
        durationMs,
        exportError,
        warnings,
        errors,
        reader
    }
}

async function main() {
    const timeoutMs = Number(process.env.EXPORT_TIMEOUT_MS || 120000)
    await mkdir(join(projectRoot, ".cache", "tmp"), {recursive: true})
    const binary = resolveFidusconvert()
    const fidusInfo = await readFidusInfo(fidusPath)

    const odtPath = `${outputStem}.odt`
    const docxPath = `${outputStem}.docx`
    await mkdir(dirname(odtPath), {recursive: true})

    const odt = await exportOneFormat(
        "odt",
        fidusPath,
        odtPath,
        timeoutMs,
        fidusInfo.text,
        binary
    )
    const docx = await exportOneFormat(
        "docx",
        fidusPath,
        docxPath,
        timeoutMs,
        fidusInfo.text,
        binary
    )
    odt.ok = odt.ok && Boolean(odt.reader?.ok)
    docx.ok = docx.ok && Boolean(docx.reader?.ok)

    const output = {
        fidusPath,
        rel: inputRel,
        basename: basename(fidusPath),
        corpus: inputCorpus,
        importLabel: inputLabel,
        fidusTextChars: fidusInfo.text.length,
        citationStyle: fidusInfo.citationStyle,
        ok: odt.ok && docx.ok,
        odt,
        docx
    }
    process.stdout.write(`\n__EXPORT_RESULT__${JSON.stringify(output)}\n`)
}

main().catch(err => {
    process.stderr.write(`EXPORT_WORKER_FATAL: ${err?.stack || err}\n`)
    process.exit(1)
})
