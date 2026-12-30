#!/usr/bin/env node
// Aggregate export-results-<label>.json into export-overview-<label>.md and
// export-issues-<label>.json.
import {readFile, writeFile} from "node:fs/promises"
import {dirname, join, resolve} from "node:path"
import {fileURLToPath} from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(__dirname, "..")

function parseArgs(argv) {
    const args = {label: "exports"}
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === "--label") args.label = argv[++i]
        else {
            console.error(`Unknown argument: ${argv[i]}`)
            process.exit(1)
        }
    }
    return args
}

function pct(n, d) {
    return d ? `${((n / d) * 100).toFixed(1)}%` : "n/a"
}

function fmt(n, digits = 1) {
    return typeof n === "number" && Number.isFinite(n) ? n.toFixed(digits) : "n/a"
}

function normalizeMessage(msg) {
    return String(msg || "")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/\b\d{2,}\b/g, "<n>")
        .slice(0, 300)
}

function formatStatus(entry) {
    return entry?.ok ? "OK" : "failed"
}

function formatErrors(entry) {
    const parts = []
    if (!entry) return "missing result"
    if (entry.exportError) parts.push(entry.exportError)
    if (Array.isArray(entry.errors) && entry.errors.length) {
        parts.push(...entry.errors)
    }
    if (entry.reader && !entry.reader.ok) {
        parts.push(
            `Pandoc read failed: ${entry.reader.error || "unknown"}${entry.reader.stderr ? ` (${entry.reader.stderr})` : ""}`
        )
    }
    if (entry.ok === false && !parts.length) parts.push("unspecified failure")
    return parts.join("; ")
}

function normalizeWarnings(result) {
    const warnings = []
    for (const format of ["odt", "docx"]) {
        const entry = result[format]
        for (const w of entry?.warnings || []) warnings.push(`${format}: ${normalizeMessage(w)}`)
        for (const w of entry?.errors || []) warnings.push(`${format} error: ${normalizeMessage(w)}`)
    }
    return warnings
}

function buildIssues(results) {
    const issues = []
    for (const r of results) {
        const fileIssues = []
        for (const format of ["odt", "docx"]) {
            const entry = r[format]
            if (!entry?.ok) {
                fileIssues.push({
                    kind: "export_or_read_failure",
                    format,
                    detail: formatErrors(entry)
                })
            }
            for (const w of entry?.warnings || []) {
                fileIssues.push({kind: "warning", format, detail: normalizeMessage(w)})
            }
            for (const e of entry?.errors || []) {
                if (entry.ok) {
                    fileIssues.push({kind: "console_error", format, detail: normalizeMessage(e)})
                }
            }
        }
        if (r.workerError) {
            fileIssues.push({kind: "worker_error", detail: r.workerError})
        }
        if (fileIssues.length) {
            issues.push({
                rel: r.rel,
                basename: r.basename,
                corpus: r.corpus,
                importLabel: r.importLabel,
                fidusPath: r.fidusPath,
                ok: r.ok,
                odt: r.odt,
                docx: r.docx,
                workerError: r.workerError || null,
                workerStderr: r.workerStderr || null,
                issues: fileIssues
            })
        }
    }
    return issues
}

function makeMarkdown({label, generatedAt, data, results, issues}) {
    const lines = []
    const push = s => lines.push(s)
    const failures = results.filter(r => !r.ok)
    const odtOk = results.filter(r => r.odt?.ok).length
    const docxOk = results.filter(r => r.docx?.ok).length
    const warningFiles = results.filter(r => normalizeWarnings(r).length > 0).length
    const warningCount = results.reduce((sum, r) => sum + normalizeWarnings(r).length, 0)
    const exportDurations = results.flatMap(r =>
        ["odt", "docx"].map(f => r[f]?.durationMs).filter(v => typeof v === "number")
    )
    const readDurations = results.flatMap(r =>
        ["odt", "docx"].map(f => r[f]?.reader?.durationMs).filter(v => typeof v === "number")
    )
    const avg = arr => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0)

    push(`# Fidus Writer export test report (\`${label}\`)`)
    push("")
    push(`Generated: ${generatedAt}`)
    push("")
    push(
        "Every successfully imported `.fidus` file was exported to **ODT** and **DOCX** using the standalone Rust `fidusconvert` binary (embedded `@fiduswriter/document` exporters, tracked changes resolved by default). Each exported file was then read by **Pandoc** (`pandoc -f odt -t plain` / `pandoc -f docx -t plain`) to verify that an external tool can parse it."
    )
    push("")
    push("## Summary")
    push("")
    push("| Corpus | Files | Both formats OK | ODT export+read OK | DOCX export+read OK | Failures | Warning files | Warnings |")
    push("|---|---:|---:|---:|---:|---:|---:|---:|")
    const byCorpus = new Map()
    for (const r of results) {
        const c = r.corpus || "unknown"
        if (!byCorpus.has(c)) byCorpus.set(c, [])
        byCorpus.get(c).push(r)
    }
    for (const [corpus, list] of [...byCorpus.entries()].sort()) {
        push(
            `| ${corpus} | ${list.length} | ${list.filter(r => r.ok).length} | ${
                list.filter(r => r.odt?.ok).length
            } | ${list.filter(r => r.docx?.ok).length} | ${
                list.filter(r => !r.ok).length
            } | ${list.filter(r => normalizeWarnings(r).length).length} | ${list.reduce(
                (sum, r) => sum + normalizeWarnings(r).length,
                0
            )} |`
        )
    }
    push(
        `| **All** | **${results.length}** | **${results.filter(r => r.ok).length}** | **${odtOk}** | **${docxOk}** | **${failures.length}** | **${warningFiles}** | **${warningCount}** |`
    )
    push("")
    push(`- Success rate (both formats exported and Pandoc-readable): **${pct(results.filter(r => r.ok).length, results.length)}**`)
    push(`- Mean export time per format: **${fmt(avg(exportDurations))} ms**; mean Pandoc read time: **${fmt(avg(readDurations))} ms**`)
    push(`- Input result files: ${(data.resultSources || []).map(s => `\`${s}\``).join(", ")}`)
    push("")

    push("## Export / external-read failures")
    push("")
    if (!failures.length) {
        push("None. All exported ODT and DOCX files were produced without errors and read successfully by Pandoc.")
    } else {
        push("| File | Corpus | ODT | DOCX | Details |")
        push("|---|---|---|---|---|")
        for (const r of failures.slice(0, 100)) {
            const details = []
            if (r.workerError) details.push(r.workerError)
            for (const format of ["odt", "docx"]) {
                if (!r[format]?.ok) details.push(`${format}: ${formatErrors(r[format])}`)
            }
            push(
                `| ${r.rel} | ${r.corpus} | ${formatStatus(r.odt)} | ${formatStatus(
                    r.docx
                )} | ${details.join("; ").replace(/\|/g, "\\|").slice(0, 500)} |`
            )
        }
        if (failures.length > 100) push(`... and ${failures.length - 100} more (see issues JSON).`)
    }
    push("")

    push("## Warnings")
    push("")
    const warningCounts = new Map()
    for (const r of results) {
        for (const w of normalizeWarnings(r)) {
            warningCounts.set(w, (warningCounts.get(w) || 0) + 1)
        }
    }
    if (!warningCounts.size) {
        push("No console warnings or errors were emitted during export.")
    } else {
        push("| Warning | Count |")
        push("|---|---:|")
        for (const [w, count] of [...warningCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 50)) {
            push(`| ${w.replace(/\|/g, "\\|")} | ${count} |`)
        }
    }
    push("")

    push("## Exported feature counts")
    push("")
    push("Totals across all exported files (read from the Pandoc plain-text pass for text length; sizes from the written files):")
    push("")
    const totalOdtBytes = results.reduce((sum, r) => sum + (r.odt?.sizeBytes || 0), 0)
    const totalDocxBytes = results.reduce((sum, r) => sum + (r.docx?.sizeBytes || 0), 0)
    const totalFidusChars = results.reduce((sum, r) => sum + (r.fidusTextChars || 0), 0)
    const totalOdtChars = results.reduce((sum, r) => sum + (r.odt?.reader?.textChars || 0), 0)
    const totalDocxChars = results.reduce((sum, r) => sum + (r.docx?.reader?.textChars || 0), 0)
    push("| Metric | ODT | DOCX |")
    push("|---|---:|---:|")
    push(`| Total exported size (bytes) | ${totalOdtBytes} | ${totalDocxBytes} |`)
    push(`| Total Pandoc-extracted characters | ${totalOdtChars} | ${totalDocxChars} |`)
    push(`| Imported .fidus text characters (reference total) | ${totalFidusChars} | ${totalFidusChars} |`)
    push("")

    push("## Notes")
    push("")
    push("- The `out/export/<label>/` tree contains the generated `.odt` and `.docx` files for inspection.")
    push("- Pandoc is used as the independent reader for both ODT and DOCX. It validates ZIP/XML structure and parses the document; failure details include Pandoc stderr.")
    push("- Export uses default `fidusconvert` behavior: templates generated from document content, tracked changes resolved, and the document's citation style (or `apa` fallback) loaded through `citeproc-plus`.")
    push("- Some imported documents contain citation nodes with partial bibliography metadata (RefWorks/Bookends) or fields whose rendered text is retained outside bibliography entries; export tests check that export succeeds/readability, not citation-style rendering fidelity.")
    push("")
    return lines.join("\n")
}

async function main() {
    const args = parseArgs(process.argv.slice(2))
    const resultsPath = join(projectRoot, "reports", `export-results-${args.label}.json`)
    const data = JSON.parse(await readFile(resultsPath, "utf8"))
    const results = data.results || []
    const issues = buildIssues(results)
    const generatedAt = new Date().toISOString()
    const md = makeMarkdown({label: args.label, generatedAt, data, results, issues})
    const mdPath = join(projectRoot, "reports", `export-overview-${args.label}.md`)
    const issuesPath = join(projectRoot, "reports", `export-issues-${args.label}.json`)
    await writeFile(mdPath, md)
    await writeFile(
        issuesPath,
        JSON.stringify(
            {
                label: args.label,
                generatedAt,
                totalFiles: results.length,
                exportedBothOk: results.filter(r => r.ok).length,
                failed: results.filter(r => !r.ok).length,
                issues
            },
            null,
            2
        )
    )
    console.error(`Wrote ${mdPath.replace(projectRoot + "/", "")} and ${issuesPath.replace(projectRoot + "/", "")}`)
    if (results.some(r => !r.ok)) {
        process.exitCode = 1
    }
}

main().catch(err => {
    console.error(err)
    process.exit(1)
})
