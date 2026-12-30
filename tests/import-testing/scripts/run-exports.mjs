#!/usr/bin/env node
// Export every successfully imported .fidus document to ODT and DOCX and
// validate the exports with Pandoc (readability by an external tool).
import {readFile, writeFile, mkdir, access} from "node:fs/promises"
import {spawn} from "node:child_process"
import {dirname, join, relative, resolve, basename} from "node:path"
import {fileURLToPath} from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(__dirname, "..")

function parseArgs(argv) {
    const defaultResults = [
        join(projectRoot, "reports/results-citations-1.json"),
        join(projectRoot, "reports/results-pandoc-doc.json")
    ]
    const args = {
        results: [],
        defaultResults,
        label: "exports",
        workers: 8,
        timeoutMs: 120000,
        limit: 0,
        include: [],
        exclude: []
    }
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i]
        if (a === "--results") args.results.push(resolve(argv[++i]))
        else if (a === "--label") args.label = argv[++i]
        else if (a === "--workers") args.workers = Number(argv[++i])
        else if (a === "--timeout-ms") args.timeoutMs = Number(argv[++i])
        else if (a === "--limit") args.limit = Number(argv[++i])
        else if (a === "--include") args.include.push(argv[++i])
        else if (a === "--exclude") args.exclude.push(argv[++i])
        else if (a === "--help" || a === "-h") {
            console.log(`Usage: node scripts/run-exports.mjs [options]
  --results <path>     Results JSON from run-corpus (repeatable; default citations-1 + pandoc-doc)
  --label <name>       Output label (default: exports)
  --workers <n>        Parallel export worker processes (default: 8)
  --timeout-ms <ms>    Per-file timeout for export/Pandoc read (default: 120000)
  --limit <n>          Only export first n files
  --include <substr>   Only include relative paths containing substr (repeatable)
  --exclude <substr>   Exclude relative paths containing substr (repeatable)`)
            process.exit(0)
        } else {
            console.error(`Unknown argument: ${a}`)
            process.exit(1)
        }
    }
    return args
}

async function exists(path) {
    try {
        await access(path)
        return true
    } catch {
        return false
    }
}

function parseWorkerOutput(stdout) {
    const idx = stdout.lastIndexOf("__EXPORT_RESULT__")
    if (idx < 0) return null
    const line = stdout.slice(idx + "__EXPORT_RESULT__".length).trim().split("\n")[0]
    try {
        return JSON.parse(line)
    } catch {
        return null
    }
}

function runWorker(item, args, outputStem) {
    return new Promise(resolvePromise => {
        const started = Date.now()
        const child = spawn(
            process.execPath,
            [
                join(__dirname, "export-worker.mjs"),
                item.fidusPath,
                outputStem,
                item.rel,
                item.corpus,
                item.importLabel
            ],
            {
                cwd: projectRoot,
                env: {
                    ...process.env,
                    EXPORT_TIMEOUT_MS: String(args.timeoutMs),
                    TMPDIR: join(projectRoot, ".cache", "tmp")
                },
                stdio: ["ignore", "pipe", "pipe"]
            }
        )
        let stdout = ""
        let stderr = ""
        let timedOut = false
        const timer = setTimeout(() => {
            timedOut = true
            child.kill("SIGKILL")
        }, args.timeoutMs + 30000)
        child.stdout.on("data", d => {
            stdout += d.toString()
        })
        child.stderr.on("data", d => {
            stderr += d.toString()
        })
        child.on("close", code => {
            clearTimeout(timer)
            const parsed = parseWorkerOutput(stdout)
            if (parsed) {
                if (timedOut) {
                    parsed.ok = false
                    parsed.workerError = `TIMEOUT after ${args.timeoutMs + 30000}ms`
                }
                parsed.workerExitCode = code
                parsed.workerDurationMs = Date.now() - started
                resolvePromise(parsed)
            } else {
                resolvePromise({
                    fidusPath: item.fidusPath,
                    rel: item.rel,
                    basename: basename(item.fidusPath),
                    corpus: item.corpus,
                    importLabel: item.importLabel,
                    ok: false,
                    workerError: timedOut
                        ? `TIMEOUT after ${args.timeoutMs + 30000}ms`
                        : `Export worker crashed (exit ${code})`,
                    workerStderr: stderr.slice(-3000),
                    odt: {ok: false, exportError: "worker crashed", reader: null},
                    docx: {ok: false, exportError: "worker crashed", reader: null},
                    workerExitCode: code,
                    workerDurationMs: Date.now() - started
                })
            }
        })
    })
}

async function main() {
    const args = parseArgs(process.argv.slice(2))
    const resultPaths = args.results.length
        ? args.results
        : (await Promise.all(
              args.defaultResults.map(async p => ((await exists(p)) ? p : null))
          )).filter(Boolean)
    if (!resultPaths.length) {
        console.error("No results files found. Pass --results <path>.")
        process.exit(1)
    }

    const reportDir = join(projectRoot, "reports")
    await mkdir(reportDir, {recursive: true})
    const resultsPath = join(reportDir, `export-results-${args.label}.json`)
    await mkdir(join(projectRoot, ".cache", "tmp"), {recursive: true})

    const itemsByKey = new Map()
    for (const resultPath of resultPaths) {
        const importLabel = basename(resultPath).replace(/^results-/, "").replace(/\.json$/, "")
        const data = JSON.parse(await readFile(resultPath, "utf8"))
        for (const r of data.results || []) {
            if (!r.ok) continue
            if (!r.fidusPath) continue
            if (!(await exists(r.fidusPath))) continue
            const rel = r.rel || r.file || basename(r.fidusPath)
            if (args.include.length && !args.include.some(s => rel.includes(s))) continue
            if (args.exclude.length && args.exclude.some(s => rel.includes(s))) continue
            const key = resolve(r.fidusPath)
            if (!itemsByKey.has(key)) {
                itemsByKey.set(key, {
                    fidusPath: r.fidusPath,
                    rel,
                    corpus: r.corpus || "unknown",
                    importLabel,
                    importResultPath: resultPath
                })
            }
        }
    }
    let items = [...itemsByKey.values()].sort((a, b) => a.rel.localeCompare(b.rel))
    if (args.limit > 0) items = items.slice(0, args.limit)

    console.error(
        `Exporting ${items.length} imported .fidus files to ODT + DOCX (workers: ${args.workers}, label: ${args.label})`
    )

    const results = []
    let next = 0
    let completed = 0
    const started = Date.now()
    async function writeCheckpoint() {
        await writeFile(
            resultsPath,
            JSON.stringify(
                {
                    label: args.label,
                    generatedAt: new Date().toISOString(),
                    resultSources: resultPaths,
                    total: results.length,
                    results
                },
                null,
                1
            )
        )
    }
    async function worker() {
        while (true) {
            const idx = next++
            if (idx >= items.length) return
            const item = items[idx]
            const stem = basename(item.fidusPath).replace(/\.fidus$/i, "")
            const outputStem = join(
                projectRoot,
                "out",
                "export",
                args.label,
                item.corpus,
                stem
            )
            const result = await runWorker(item, args, outputStem)
            results.push(result)
            completed++
            if (completed % 10 === 0 || completed === items.length) {
                const elapsed = ((Date.now() - started) / 1000).toFixed(0)
                const okCount = results.filter(r => r.ok).length
                console.error(
                    `[${completed}/${items.length}] ${elapsed}s ok=${okCount} last=${item.rel}`
                )
                await writeCheckpoint()
            }
        }
    }
    await Promise.all(
        Array.from({length: Math.max(1, args.workers)}, () => worker())
    )
    results.sort((a, b) => a.rel.localeCompare(b.rel))
    await writeCheckpoint()
    const failed = results.filter(r => !r.ok).length
    console.error(
        `Done in ${((Date.now() - started) / 1000).toFixed(1)}s. ` +
            `${results.length - failed}/${results.length} files exported to ODT+DOCX and read by Pandoc. ` +
            `Results: ${relative(projectRoot, resultsPath)}`
    )
    if (failed) {
        console.error(`${failed} export(s) failed.`)
        process.exitCode = 1
    }
}

main().catch(err => {
    console.error(err)
    process.exit(1)
})
