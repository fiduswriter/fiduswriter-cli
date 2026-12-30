#!/usr/bin/env node
// Run the import worker over a corpus directory with a worker pool and write
// one detailed JSON result per input file.
import {readdir, mkdir, writeFile, access} from "node:fs/promises"
import {spawn} from "node:child_process"
import {dirname, join, relative, resolve, basename, extname} from "node:path"
import {fileURLToPath} from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(__dirname, "..")

function parseArgs(argv) {
    const args = {
        corpus: join(projectRoot, "corpus"),
        label: "latest",
        workers: 6,
        timeoutMs: 120000,
        limit: 0,
        include: [],
        exclude: [],
        resume: false,
        noWriteFidus: false
    }
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i]
        if (a === "--corpus") args.corpus = resolve(argv[++i])
        else if (a === "--label") args.label = argv[++i]
        else if (a === "--workers") args.workers = Number(argv[++i])
        else if (a === "--timeout-ms") args.timeoutMs = Number(argv[++i])
        else if (a === "--limit") args.limit = Number(argv[++i])
        else if (a === "--include") args.include.push(argv[++i])
        else if (a === "--exclude") args.exclude.push(argv[++i])
        else if (a === "--resume") args.resume = true
        else if (a === "--no-write-fidus") args.noWriteFidus = true
        else if (a === "--help" || a === "-h") {
            console.log(`Usage: node scripts/run-corpus.mjs [options]
  --corpus <dir>       Corpus root (default: ./corpus)
  --label <name>       Report/run label (default: latest)
  --workers <n>        Parallel worker processes (default: 6)
  --timeout-ms <ms>    Per-file timeout (default: 120000)
  --limit <n>          Only process first n files (sorted)
  --include <substr>   Only include paths containing substr (repeatable)
  --exclude <substr>   Exclude paths containing substr (repeatable)
  --resume             Skip files already present in results-<label>.json
  --no-write-fidus     Do not write .fidus output files`)
            process.exit(0)
        } else {
            console.error(`Unknown argument: ${a}`)
            process.exit(1)
        }
    }
    return args
}

async function discover(dir, root, corpusBase) {
    const out = []
    const entries = await readdir(dir, {withFileTypes: true})
    for (const entry of entries) {
        const full = join(dir, entry.name)
        if (entry.isDirectory()) {
            out.push(...(await discover(full, root, corpusBase)))
        } else if (entry.isFile()) {
            const ext = extname(entry.name).toLowerCase()
            const isPandocJson = entry.name.toLowerCase().endsWith(".pandoc.json")
            if ((ext === ".docx" || ext === ".odt" || isPandocJson) && !entry.name.startsWith("~$") && !entry.name.startsWith(".~lock")) {
                const relToDefault = relative(corpusBase, full)
                const corpus = !relToDefault.startsWith("..") && !relToDefault.startsWith("/")
                    ? relToDefault.split("/")[0]
                    : basename(root)
                out.push({path: full, rel: relative(root, full), format: isPandocJson ? "pandoc-json" : ext.slice(1), corpus})
            }
        }
    }
    return out
}

function parseWorkerOutput(stdout) {
    const idx = stdout.lastIndexOf("__RESULT__")
    if (idx < 0) return null
    const line = stdout.slice(idx + "__RESULT__".length).trim().split("\n")[0]
    try {
        return JSON.parse(line)
    } catch {
        return null
    }
}

function runWorker(file, fidusPath, args) {
    return new Promise(resolvePromise => {
        const started = Date.now()
        const child = spawn(process.execPath, [join(__dirname, "worker.mjs"), file, fidusPath], {
            cwd: projectRoot,
            stdio: ["ignore", "pipe", "pipe"]
        })
        let stdout = ""
        let stderr = ""
        let timedOut = false
        child.stdout.on("data", d => { stdout += d.toString() })
        child.stderr.on("data", d => { stderr += d.toString() })
        const timer = setTimeout(() => {
            timedOut = true
            child.kill("SIGKILL")
        }, args.timeoutMs)
        child.on("close", code => {
            clearTimeout(timer)
            const parsed = parseWorkerOutput(stdout)
            if (parsed) {
                if (timedOut) {
                    parsed.ok = false
                    parsed.importError = `TIMEOUT after ${args.timeoutMs}ms`
                }
                parsed.workerExitCode = code
                parsed.workerDurationMs = Date.now() - started
                resolvePromise(parsed)
            } else {
                resolvePromise({
                    file,
                    basename: basename(file),
                    format: file.toLowerCase().endsWith(".odt") ? "odt" : "docx",
                    ok: false,
                    importError: timedOut ? `TIMEOUT after ${args.timeoutMs}ms` : `Worker crashed (exit ${code})`,
                    fidusError: null,
                    statusText: "",
                    durationMs: Date.now() - started,
                    warnings: [],
                    warningCount: 0,
                    sourceError: null,
                    source: null,
                    fidus: null,
                    comparison: null,
                    fidusPath: fidusPath || null,
                    workerStderr: stderr.slice(-2000)
                })
            }
        })
    })
}

async function exists(path) {
    try { await access(path); return true } catch { return false }
}

async function main() {
    const args = parseArgs(process.argv.slice(2))
    const reportDir = join(projectRoot, "reports")
    await mkdir(reportDir, {recursive: true})
    const resultsPath = join(reportDir, `results-${args.label}.json`)

    const defaultCorpusRoot = join(projectRoot, "corpus")
    let all = await discover(args.corpus, args.corpus, defaultCorpusRoot)
    all.sort((a, b) => a.rel.localeCompare(b.rel))
    if (args.include.length) {
        all = all.filter(f => args.include.some(s => f.rel.includes(s)))
    }
    if (args.exclude.length) {
        all = all.filter(f => !args.exclude.some(s => f.rel.includes(s)))
    }
    if (args.limit > 0) all = all.slice(0, args.limit)

    let existing = new Map()
    if (args.resume && await exists(resultsPath)) {
        try {
            const prior = JSON.parse(await (await import("node:fs/promises")).readFile(resultsPath, "utf8"))
            for (const r of prior.results || []) existing.set(r.file, r)
        } catch {}
    }
    const todo = args.resume ? all.filter(f => !existing.has(f.path)) : all
    console.error(`Corpus: ${args.corpus}`)
    console.error(`Found ${all.length} input files; ${todo.length} to process with ${args.workers} workers (label: ${args.label})`)

    const results = new Map(existing)
    let next = 0
    let completed = 0
    const started = Date.now()

    async function writeCheckpoint() {
        const ordered = [...results.values()].sort((a, b) => a.file.localeCompare(b.file))
        await writeFile(resultsPath, JSON.stringify({
            label: args.label,
            generatedAt: new Date().toISOString(),
            corpus: args.corpus,
            total: ordered.length,
            results: ordered
        }, null, 1))
    }

    async function worker() {
        while (true) {
            const idx = next++
            if (idx >= todo.length) return
            const item = todo[idx]
            const outDir = join(projectRoot, "out", "fidus", args.label, item.corpus)
            await mkdir(outDir, {recursive: true})
            const stemName = item.path.endsWith(".pandoc.json")
                ? basename(item.path, ".pandoc.json")
                : basename(item.path, extname(item.path))
            const fidusPath = args.noWriteFidus
                ? ""
                : join(outDir, `${stemName}.fidus`)
            const result = await runWorker(item.path, fidusPath, args)
            result.rel = item.rel
            result.corpus = item.corpus
            results.set(result.file, result)
            completed++
            if (completed % 10 === 0 || completed === todo.length) {
                const elapsed = ((Date.now() - started) / 1000).toFixed(0)
                const okCount = [...results.values()].filter(r => r.ok).length
                console.error(`[${completed}/${todo.length}] ${elapsed}s ok=${okCount} last=${item.rel}`)
                await writeCheckpoint()
            }
        }
    }

    await Promise.all(Array.from({length: Math.max(1, args.workers)}, () => worker()))
    await writeCheckpoint()
    console.error(`Done in ${((Date.now() - started) / 1000).toFixed(1)}s. Results: ${resultsPath}`)
}

main().catch(err => {
    console.error(err)
    process.exit(1)
})
