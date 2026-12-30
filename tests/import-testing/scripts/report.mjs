#!/usr/bin/env node
// Aggregate results-<label>.json into an overview report (Markdown + JSON).
import {readFile, writeFile} from "node:fs/promises"
import {dirname, join, resolve} from "node:path"
import {fileURLToPath} from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(__dirname, "..")

function parseArgs(argv) {
    const args = {label: "latest"}
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === "--label") args.label = argv[++i]
    }
    return args
}

function median(values) {
    if (!values.length) return 0
    const s = [...values].sort((a, b) => a - b)
    const mid = Math.floor(s.length / 2)
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

function avg(values) {
    if (!values.length) return 0
    return values.reduce((a, b) => a + b, 0) / values.length
}

function pct(n, d) {
    return d ? `${((n / d) * 100).toFixed(1)}%` : "n/a"
}

function fmt(n, digits = 3) {
    return typeof n === "number" && Number.isFinite(n) ? n.toFixed(digits) : "n/a"
}

function normalizeMessage(msg) {
    let s = String(msg || "")
        .replace(/\s+/g, " ")
        .trim()
    // Collapse verbose "unhandled node <w:tag ...>" warnings to their element name.
    const unhandled = s.match(/^((?:warn|error):\s*unhandled node)\s*<([A-Za-z0-9_:-]+)/i)
    if (unhandled) {
        s = `${unhandled[1]} <${unhandled[2]}>`
    }
    s = s
        .replace(/\b\d{2,}\b/g, "<n>")
        .slice(0, 300)
    return s
}

function primaryComparison(result) {
    return result.comparison?.retained || result.comparison?.body || null
}

function primaryRecall(result) {
    const c = primaryComparison(result)
    return typeof c?.recall === "number" ? c.recall : null
}

function primaryMissingTokens(result) {
    return primaryComparison(result)?.missingTokens || []
}

function getSourceImageCount(result) {
    const s = result.source?.features
    if (!s) return 0
    // Count referenced images rather than all media files/Pictures entries:
    // headers, themes and unused media are not part of the document body.
    if (result.format === "odt") return s.images || 0
    return s.inlineImages || 0
}

function featureDefs(result) {
    const s = result.source?.features || {}
    const f = result.fidus?.features || {}
    const isOdt = result.format === "odt"
    return [
        {key: "headings", label: "Headings", src: s.headings || 0, fid: (f.headings || 0) + (f.titles || 0)},
        {key: "tables", label: "Tables", src: s.tables || 0, fid: f.tables || 0},
        {key: "images", label: "Images", src: getSourceImageCount(result), fid: f.imageFiles || 0},
        {key: "footnotes_endnotes", label: "Footnotes/endnotes", src: (s.footnotes || 0) + (s.endnotes || 0), fid: f.footnotes || 0},
        {key: "equations", label: "Equations / math objects", src: s.equations || 0, fid: f.equations || 0},
        {key: "comments", label: "Comments / annotations", src: s.comments || 0, fid: f.comments || 0},
        {key: "tracked_changes", label: "Tracked insertions/deletions", src: (s.insertions || 0) + (s.deletions || 0), fid: (f.insertions || 0) + (f.deletions || 0)},
        {key: "citation_fields", label: "Citation fields", src: s.citationFields || 0, fid: f.citations || 0},
        {key: "lists", label: "List items", src: s.listItems || 0, fid: f.listItems || 0},
        {key: "hyperlinks", label: "Hyperlinks", src: s.hyperlinks || 0, fid: f.links || 0},
        {key: "textboxes", label: "Text boxes / frames", src: s.textBoxes || s.textboxes || 0, fid: null},
        {key: "headers_footers", label: "Header/footer parts", src: (s.headerFiles || 0) + (s.footerFiles || 0) + (s.headerComponents || 0) + (s.footerComponents || 0), fid: null},
        {key: "charts", label: "Charts", src: s.charts || 0, fid: null},
        {key: "smartart", label: "SmartArt", src: s.smartArt || 0, fid: null},
        {key: "ole_objects", label: "Embedded OLE objects", src: s.oleObjects || s.embeddedObjectFiles || 0, fid: null}
    ]
}

function buildFlags(result) {
    const flags = []
    if (!result.ok) {
        const err = String(result.importError || result.fidusError || "")
        if (/corrupt|end of central directory|not a (valid )?zip|invalid zip|zip archive/i.test(err)) {
            flags.push("invalid_input_file")
        } else {
            flags.push("import_failed")
        }
        return flags
    }
    const c = primaryComparison(result)
    if (c) {
        if (c.sourceTokenCount > 0 && c.recall === 0) flags.push("text_empty")
        else if (c.recall < 0.9) flags.push("text_loss_severe")
        else if (c.recall < 0.98) flags.push("text_loss")
        else if (c.recall < 0.995) flags.push("text_loss_minor")
    }
    if (result.fidus?.features?.missingImageRefs > 0) flags.push("dangling_image_refs")
    for (const fd of featureDefs(result)) {
        if (fd.fid === null) {
            if (fd.src > 0) {
                if (fd.key === "textboxes") flags.push("textboxes_present")
                if (fd.key === "headers_footers") flags.push("headers_footers_dropped")
                if (fd.key === "charts") flags.push("charts_present")
                if (fd.key === "smartart") flags.push("smartart_present")
                if (fd.key === "ole_objects") flags.push("ole_objects_present")
            }
            continue
        }
        if (fd.src > 0 && fd.fid === 0) flags.push(`${fd.key}_missing`)
        else if (fd.src > 0 && fd.fid < fd.src) flags.push(`${fd.key}_partial`)
        if (fd.key === "headings" && fd.fid > fd.src * 1.5 + 2) flags.push("headings_inflated")
    }
    if (result.warnings?.length) flags.push("has_warnings")
    return [...new Set(flags)]
}

function groupCounts(items, keyFn) {
    const map = new Map()
    for (const item of items) {
        const key = keyFn(item)
        if (!key) continue
        if (!map.has(key)) map.set(key, {key, count: 0, examples: []})
        const entry = map.get(key)
        entry.count++
        if (entry.examples.length < 5) entry.examples.push(item.rel || item.file)
    }
    return [...map.values()].sort((a, b) => b.count - a.count)
}

function compactResult(r) {
    return {
        rel: r.rel,
        basename: r.basename,
        format: r.format,
        corpus: r.corpus,
        ok: r.ok,
        importError: r.importError || null,
        fidusError: r.fidusError || null,
        warningCount: r.warningCount || 0,
        warnings: r.warnings || [],
        durationMs: r.durationMs,
        sourceTokenCount: primaryComparison(r)?.sourceTokenCount ?? null,
        targetTokenCount: primaryComparison(r)?.targetTokenCount ?? null,
        retainedRecall: r.comparison?.retained?.recall ?? r.comparison?.body?.recall ?? null,
        bodyRecall: r.comparison?.body?.recall ?? null,
        contentOnlyRecall: r.comparison?.contentOnly?.recall ?? null,
        allRecall: r.comparison?.all?.recall ?? null,
        missingTokens: primaryMissingTokens(r).slice(0, 8),
        sourceFeatures: r.source?.features || null,
        fidusFeatures: r.fidus?.features || null,
        sourceTextDiagnostics: r.source?.texts || null,
        flags: buildFlags(r)
    }
}

function makeMarkdown({label, generatedAt, results, extraMeta}) {
    const lines = []
    const push = s => lines.push(s)
    const okResults = results.filter(r => r.ok)
    const failed = results.filter(r => !r.ok)
    const byCorpus = new Map()
    for (const r of results) {
        const c = r.corpus || "unknown"
        if (!byCorpus.has(c)) byCorpus.set(c, [])
        byCorpus.get(c).push(r)
    }

    push(`# Fidus Writer import test report (\`${label}\`)`)
    push("")
    push(`Generated: ${generatedAt}`)
    push("")
    push("Engine: standalone Rust `fidusconvert` binary (embeds `@fiduswriter/document` " +
        (extraMeta.documentVersion || "unknown") + ", `fiduswriter-cli-rs` " +
        (extraMeta.cliVersion || "unknown") + ")")
    push("")
    push("## Summary")
    push("")
    push("| Corpus | Files | Imported OK | Failed | Success | Mean text recall (body + bibliography) | Median recall | Files with warnings |")
    push("|---|---:|---:|---:|---:|---:|---:|---:|")
    for (const [corpus, list] of [...byCorpus.entries()].sort()) {
        const ok = list.filter(r => r.ok)
        const recalls = ok.map(r => primaryRecall(r)).filter(v => typeof v === "number")
        const warned = list.filter(r => (r.warningCount || 0) > 0).length
        push(`| ${corpus} | ${list.length} | ${ok.length} | ${list.length - ok.length} | ${pct(ok.length, list.length)} | ${fmt(avg(recalls), 4)} | ${fmt(median(recalls), 4)} | ${warned} |`)
    }
    {
        const ok = results.filter(r => r.ok)
        const recalls = ok.map(r => primaryRecall(r)).filter(v => typeof v === "number")
        const warned = results.filter(r => (r.warningCount || 0) > 0).length
        push(`| **All** | **${results.length}** | **${ok.length}** | **${failed.length}** | **${pct(ok.length, results.length)}** | **${fmt(avg(recalls), 4)}** | **${fmt(median(recalls), 4)}** | **${warned}** |`)
    }
    push("")
    push("Recall compares lowercase alphanumeric tokens extracted independently from the source file (body + foot/endnotes) with tokens in the imported Fidus document plus its bibliography database (reference-list paragraphs that the importer moves into `bibliography.json` therefore count as retained). It is a loss indicator, not a strict accuracy score: formula subscripts or field-code text can lower it slightly even when the visible text survived.")
    push("")
    push("### Corpus composition")
    push("")
    const hasPandocDoc = results.some(r => r.format === "pandoc-json")
    push(hasPandocDoc
        ? "- **pkp-jats** — 498 original author `.docx` manuscripts from the PKP XML Markup Evaluation Corpus (paired with JATS XML output; source and attribution: https://pkp.sfu.ca/2016/04/18/the-xml-markup-evaluation-corpus/). One upstream DOCX is a corrupt/truncated archive. Legacy `.doc` files are tested via the derived `doc-pandoc` corpus."
        : "- **pkp-jats** — 498 original author `.docx` manuscripts from the PKP XML Markup Evaluation Corpus (paired with JATS XML output; source and attribution: https://pkp.sfu.ca/2016/04/18/the-xml-markup-evaluation-corpus/). 331 legacy `.doc` files in the same archive are not imported directly by Fidus Writer's DOCX filter. One upstream DOCX is a corrupt/truncated archive.")
    push("- **iypt** — 64 original `.docx` and 1 original `.odt` files from the IYPT Proceedings Book submission archive (submissions, revisions, reviewer answers; copyright status unclear per https://archive.iypt.org/faq/ — see `corpus/iypt/README.md`). One upstream DOCX is a corrupt/truncated archive.")
    push("- **odt-derived** — 495 `.odt` files produced by converting the PKP `.docx` files with LibreOffice headless (3 of 498 conversions failed in LibreOffice). These are *derived* ODT files, not original author ODT submissions; they exercise the ODT importer on the same real-world article content.")
    if (hasPandocDoc) {
        push("- **doc-pandoc** — 331 legacy binary `.doc` files from the PKP corpus converted through LibreOffice RTF and Pandoc `rtf`→`json` extraction, then imported via Fidus's `PandocImporter` (same path as `@fiduswriter/pandoc`). Derived test artifacts, not original author files. See `corpus/doc-pandoc/README.md` and `corpus/doc-pandoc/conversion-summary.json`.")
    }
    push("")
    if (results.some(r => r.endToEnd)) {
        push("")
        push("### Pandoc JSON import stage vs. original `.doc` end-to-end recall")
        push("")
        push("`Pandoc import stage recall` compares Pandoc JSON AST text against the imported Fidus document (measures Fidus `PandocImporter` loss). `Conversion recall` compares LibreOffice visible UTF-8 text from the original `.doc` against Pandoc JSON text (LibreOffice RTF + Pandoc RTF reader stage, excluding hidden field-code instructions). `End-to-end .doc recall` compares that visible `.doc` text against imported Fidus content + bibliography.")
        push("")
        push("| Corpus | Files | Imported OK | Mean Pandoc import stage recall | Mean conversion recall (`.doc` → Pandoc JSON) | Mean end-to-end `.doc` recall | Median end-to-end recall | End-to-end < 0.90 |")
        push("|---|---:|---:|---:|---:|---:|---:|---:|")
        for (const [corpus, list] of [...byCorpus.entries()].sort()) {
            const stage = list.map(r => primaryRecall(r)).filter(v => typeof v === "number")
            const conv = list.map(r => r.pandocDiagnostics?.conversionRecall).filter(v => typeof v === "number")
            const e2e = list.map(r => r.endToEnd?.retainedRecall).filter(v => typeof v === "number")
            push(`| ${corpus} | ${list.length} | ${list.filter(r => r.ok).length} | ${fmt(avg(stage), 4)} | ${fmt(avg(conv), 4)} | ${fmt(avg(e2e), 4)} | ${fmt(median(e2e), 4)} | ${e2e.filter(v => v < 0.9).length} |`)
        }
    }
    push("")
    push("See `corpus/README.md` for source URLs, licenses and download notes.")
    push("")

    // Feature preservation matrix
    push("## Feature preservation matrix")
    push("")
    push("For each feature the table shows: files whose source contains it / files where the imported Fidus document still contains at least one instance (any) / files where the imported count is at least the source count (full) / files where the imported count is 0 (lost). Some counts are not 1:1 (e.g. split tables, merged headings), so treat “partial” as a signal to inspect examples.")
    push("")
    push("| Feature | Files with feature | Preserved (any) | Preserved (>= source) | Lost (0) | Partial | Examples lost/partial |")
    push("|---|---:|---:|---:|---:|---:|---|")
    const defsKeys = []
    {
        const dummy = results[0] || {}
        for (const fd of featureDefs({format: "docx", source: {features: {}}, fidus: {features: {}}})) defsKeys.push(fd.key)
    }
    for (const key of defsKeys) {
        const present = []
        let any = 0, full = 0, lost = 0, partial = 0
        const examples = []
        let hasDirectCounter = true
        for (const r of okResults) {
            if (!r.source?.features) continue
            const def = featureDefs(r).find(d => d.key === key)
            if (!def || def.src <= 0) continue
            present.push(r)
            if (def.fid === null) {
                hasDirectCounter = false
                if (examples.length < 3) examples.push(r.rel)
                continue
            }
            if (def.fid > 0) any++
            if (def.fid >= def.src) full++
            if (def.fid === 0) {
                lost++
                if (examples.length < 3) examples.push(r.rel)
            } else if (def.fid < def.src) {
                partial++
                if (examples.length < 3) examples.push(`${r.rel} (${def.fid}/${def.src})`)
            }
        }
        const label = featureDefs({format: "docx", source: {features: {}}, fidus: {features: {}}}).find(d => d.key === key).label
        if (!hasDirectCounter) {
            push(`| ${label} | ${present.length} | n/a | n/a | n/a | n/a | No direct Fidus counter; see examples and text recall/warnings |`)
        } else {
            push(`| ${label} | ${present.length} | ${any} | ${full} | ${lost} | ${partial} | ${examples.join("<br>") || ""} |`)
        }
    }
    push("")

    // Failures
    push("## Import failures")
    push("")
    if (!failed.length) {
        push("None. Every file in the corpus imported without throwing an error.")
    } else {
        const groups = groupCounts(failed, r => normalizeMessage(r.importError || r.fidusError || "unknown error"))
        push("| Error | Files | Examples |")
        push("|---|---:|---|")
        for (const g of groups) push(`| ${g.key.replace(/\|/g, "\\|")} | ${g.count} | ${g.examples.join("<br>")} |`)
        push("")
        push("### Failing files")
        push("")
        push("| File | Format | Error |")
        push("|---|---|---|")
        for (const r of failed.slice(0, 100)) {
            push(`| ${r.rel} | ${r.format} | ${(r.importError || r.fidusError || "").replace(/\|/g, "\\|").slice(0, 200)} |`)
        }
        if (failed.length > 100) push(`| … and ${failed.length - 100} more (see issues JSON) | | |`)
    }
    push("")

    // Warnings
    push("## Importer warnings")
    push("")
    const warningEntries = []
    for (const r of results) {
        for (const w of r.warnings || []) warningEntries.push({message: w, rel: r.rel})
    }
    if (!warningEntries.length) {
        push("No console warnings were emitted.")
    } else {
        const groups = groupCounts(warningEntries, w => normalizeMessage(w.message))
        push("| Warning | Invocations | Files (examples) |")
        push("|---|---:|---|")
        const byKey = new Map()
        for (const w of warningEntries) {
            const k = normalizeMessage(w.message)
            if (!byKey.has(k)) byKey.set(k, new Set())
            byKey.get(k).add(w.rel)
        }
        for (const g of groups) {
            push(`| ${g.key.replace(/\|/g, "\\|")} | ${g.count} | ${[...(byKey.get(g.key) || [])].slice(0, 4).join("<br>")} |`)
        }
    }
    push("")

    // Text recall distribution
    push("## Text preservation")
    push("")
    const recalls = okResults.map(r => primaryRecall(r)).filter(v => typeof v === "number")
    const buckets = [
        ["1.000 (exact token match)", recalls.filter(v => v >= 0.999999).length],
        ["0.995–0.999 (minor)", recalls.filter(v => v < 0.999999 && v >= 0.995).length],
        ["0.98–0.995", recalls.filter(v => v < 0.995 && v >= 0.98).length],
        ["0.90–0.98", recalls.filter(v => v < 0.98 && v >= 0.9).length],
        ["< 0.90", recalls.filter(v => v < 0.9).length],
        ["0 (no body text imported)", recalls.filter(v => v === 0).length]
    ]
    push("| Recall bucket | Files |")
    push("|---|---:|")
    for (const [name, count] of buckets) push(`| ${name} | ${count} |`)
    push("")
    push("### Worst text-recall files")
    push("")
    const worst = okResults
        .filter(r => typeof primaryRecall(r) === "number")
        .sort((a, b) => primaryRecall(a) - primaryRecall(b))
        .slice(0, 40)
    push("| File | Format | Recall | Missing token samples | Flags |")
    push("|---|---|---:|---|---|")
    for (const r of worst) {
        const missing = primaryMissingTokens(r)
            .slice(0, 6)
            .map(m => `${m.token}×${m.missing}`)
            .join(", ")
        push(`| ${r.rel} | ${r.format} | ${fmt(primaryRecall(r), 4)} | ${missing.replace(/\|/g, "\\|")} | ${buildFlags(r).join(", ")} |`)
    }
    push("")

    // Flag summary
    push("## Issue / loss flag summary")
    push("")
    push("| Flag | Files | Examples |")
    push("|---|---:|---|")
    const byFlag = new Map()
    for (const r of results) {
        for (const fl of buildFlags(r)) {
            if (!byFlag.has(fl)) byFlag.set(fl, [])
            byFlag.get(fl).push(r.rel)
        }
    }
    for (const [flag, files] of [...byFlag.entries()].sort((a, b) => b[1].length - a[1].length)) {
        push(`| ${flag} | ${files.length} | ${files.slice(0, 4).join("<br>")} |`)
    }
    push("")

    // Per feature examples/details
    push("## Details by loss category")
    push("")
    const categories = [
        ["import_failed", "Files that failed to import"],
        ["invalid_input_file", "Files whose input archive is corrupt/invalid"],
        ["text_empty", "Files that imported but produced no body text"],
        ["text_loss_severe", "Severe text loss (recall < 0.90)"],
        ["text_loss", "Noticeable text loss (recall < 0.98)"],
        ["headings_missing", "Heading structure lost"],
        ["headings_inflated", "Headings over-detected (paragraphs turned into headings)"],
        ["tables_missing", "Tables lost"],
        ["tables_partial", "Some tables lost/merged"],
        ["images_missing", "Images lost"],
        ["images_partial", "Some images lost"],
        ["footnotes_endnotes_missing", "Footnotes/endnotes lost"],
        ["footnotes_endnotes_partial", "Some footnotes/endnotes lost"],
        ["equations_missing", "Equations lost"],
        ["equations_partial", "Some equations lost"],
        ["comments_missing", "Comments lost"],
        ["comments_partial", "Some comments lost"],
        ["tracked_changes_missing", "Tracked changes lost"],
        ["citation_fields_missing", "Citation fields lost"],
        ["lists_missing", "List formatting lost"],
        ["lists_partial", "Some list formatting lost"],
        ["hyperlinks_missing", "Hyperlinks lost"],
        ["dangling_image_refs", "Dangling image references in imported document"],
        ["has_warnings", "Files that emitted importer warnings"],
        ["headers_footers_dropped", "Files with headers/footers (not imported)"],
        ["textboxes_present", "Files with text boxes / frames"],
        ["charts_present", "Files with charts"],
        ["smartart_present", "Files with SmartArt"],
        ["ole_objects_present", "Files with OLE/embedded objects"]
    ]
    for (const [flag, title] of categories) {
        const files = results.filter(r => buildFlags(r).includes(flag))
        if (!files.length) continue
        push(`### ${title} (${files.length} files)`)
        push("")
        if (flag === "import_failed" || flag === "invalid_input_file" || flag === "has_warnings") {
            push("| File | Details |")
            push("|---|---|")
            for (const r of files.slice(0, 25)) {
                const detail = (flag === "import_failed" || flag === "invalid_input_file")
                    ? (r.importError || r.fidusError || "")
                    : (r.warnings || []).slice(0, 3).join("; ")
                push(`| ${r.rel} | ${String(detail).replace(/\|/g, "\\|").slice(0, 240)} |`)
            }
        } else if (flag === "headings_inflated") {
            push("| File | Source headings → Fidus headings |")
            push("|---|---|")
            for (const r of files.slice(0, 25)) {
                const s = r.source?.features?.headings ?? 0
                const f = r.fidus?.features?.headings ?? 0
                push(`| ${r.rel} | ${s} → ${f} |`)
            }
        } else if (flag.startsWith("text_loss") || flag === "text_empty") {
            push("| File | Recall | Missing token samples |")
            push("|---|---:|---|")
            for (const r of files.slice(0, 25)) {
                const missing = primaryMissingTokens(r).slice(0, 6).map(m => `${m.token}×${m.missing}`).join(", ")
                push(`| ${r.rel} | ${fmt(primaryRecall(r), 4)} | ${missing.replace(/\|/g, "\\|")} |`)
            }
        } else {
            push("| File | Source → Fidus counts |")
            push("|---|---|")
            const fdKey = flag.replace(/_(missing|partial)$/, "")
            for (const r of files.slice(0, 25)) {
                const def = featureDefs(r).find(d => d.key === fdKey || (fdKey === "footnotes_endnotes" && d.key === "footnotes_endnotes"))
                push(`| ${r.rel} | ${def ? `${def.src} → ${def.fid === null ? "n/a" : def.fid}` : flag} |`)
            }
        }
        if (files.length > 25) push(`… and ${files.length - 25} more (see issues JSON).`)
        push("")
    }

    push("## Notes on interpretation")
    push("")
    push("- “Text recall” measures text tokens retained in the Fidus document plus its bibliography database. Structural/semantic losses (headings, tables, images, equations, citations, comments, tracked changes, text boxes, headers/footers, charts, OLE objects) are reported by the feature matrix and flags.")
    push("- The source probe parses OOXML/ODF independently from the importer, so a missing feature means the source really contains that construct; it does not mean the importer is guaranteed to be able to represent it in Fidus Writer.")
    push("- Token recall can be slightly below 1.0 because of subscript/superscript concatenation, field-code text or whitespace handling in either the probe or the importer; inspect missing-token samples before treating a small delta as data loss.")
    push("")
    return lines.join("\n")
}

async function main() {
    const args = parseArgs(process.argv.slice(2))
    const resultsPath = join(projectRoot, "reports", `results-${args.label}.json`)
    const data = JSON.parse(await readFile(resultsPath, "utf8"))
    const results = data.results || []

    let cliVersion = "unknown"
    let documentVersion = "unknown"
    try {
        const cliPkg = JSON.parse(await readFile(join(projectRoot, "..", "..", "package.json"), "utf8"))
        cliVersion = cliPkg.version
        const docPkg = JSON.parse(await readFile(join(projectRoot, "..", "..", "..", "fiduswriter-document-ts", "package.json"), "utf8"))
        documentVersion = docPkg.version
    } catch {}

    const generatedAt = new Date().toISOString()
    const md = makeMarkdown({label: args.label, generatedAt, results, extraMeta: {cliVersion, documentVersion}})
    await writeFile(join(projectRoot, "reports", `overview-${args.label}.md`), md)

    const issues = {
        label: args.label,
        generatedAt,
        engine: {cliVersion, documentVersion},
        totalFiles: results.length,
        importedOk: results.filter(r => r.ok).length,
        failed: results.filter(r => !r.ok).length,
        files: results
            .filter(r => !r.ok || (r.warningCount || 0) > 0 || (primaryRecall(r) ?? 1) < 0.995 || buildFlags(r).length)
            .map(compactResult)
    }
    await writeFile(join(projectRoot, "reports", `issues-${args.label}.json`), JSON.stringify(issues, null, 1))
    console.error(`Wrote reports/overview-${args.label}.md and reports/issues-${args.label}.json`)
}

main().catch(err => {
    console.error(err)
    process.exit(1)
})
