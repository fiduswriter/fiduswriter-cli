#!/usr/bin/env node
// Testsuite entry point for the import-testing corpus harness running against
// the standalone Rust `fidusconvert` binary.
//
//   node scripts/run-tests.mjs            # fast smoke suite (selected corpus files)
//   node scripts/run-tests.mjs --full     # full import + export corpus suite
//
import {readFile, rm, mkdir, access} from "node:fs/promises"
import {spawnSync} from "node:child_process"
import {dirname, join, resolve} from "node:path"
import {fileURLToPath} from "node:url"

import {projectRoot, resolveFidusconvert} from "./cli-bin.mjs"

const __dirname = dirname(fileURLToPath(import.meta.url))
const scriptPath = name => join(__dirname, name)

function parseArgs(argv) {
    const args = {full: false, workers: 4, label: "cli-rs"}
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i]
        if (a === "--full") args.full = true
        else if (a === "--workers") args.workers = Number(argv[++i])
        else if (a === "--label") args.label = argv[++i]
        else if (a === "--help" || a === "-h") {
            console.log(`Usage: node scripts/run-tests.mjs [options]
  --full             Run the complete import/export corpus suite
  --workers <n>      Parallel workers for the full suite (default: 4)
  --label <name>     Result label for the full suite (default: cli-rs)`)
            process.exit(0)
        } else {
            console.error(`Unknown argument: ${a}`)
            process.exit(1)
        }
    }
    return args
}

function parseMarker(stdout, marker) {
    const idx = stdout.lastIndexOf(marker)
    if (idx < 0) return null
    const line = stdout.slice(idx + marker.length).trim().split("\n")[0]
    try {
        return JSON.parse(line)
    } catch {
        return null
    }
}

function runNodeScript(script, args, env) {
    const started = Date.now()
    const proc = spawnSync(process.execPath, [scriptPath(script), ...args], {
        cwd: projectRoot,
        encoding: "utf8",
        maxBuffer: 128 * 1024 * 1024,
        env: {...process.env, ...env}
    })
    return {
        code: proc.status,
        stdout: proc.stdout || "",
        stderr: proc.stderr || "",
        durationMs: Date.now() - started
    }
}

async function exists(path) {
    try {
        await access(path)
        return true
    } catch {
        return false
    }
}

async function smokeSuite() {
    const binary = resolveFidusconvert()
    const workDir = join(projectRoot, ".cache", "import-testing-smoke")
    await rm(workDir, {recursive: true, force: true})
    await mkdir(workDir, {recursive: true})
    const env = {
        FIDUSCONVERT_BIN: binary,
        TMPDIR: join(projectRoot, ".cache", "tmp")
    }

    const cases = [
        {
            rel: "corpus/iypt/2010_1_Electromagnetic_cannon_Iran_SZ_HG_v1.docx",
            corpus: "iypt"
        },
        {
            rel: "corpus/odt-derived/10358-39795-1-LE.odt",
            corpus: "odt-derived"
        },
        {
            rel: "corpus/pkp-jats/extracted/xmltests/bodyDocx/10358-39795-1-LE.docx",
            corpus: "pkp-jats"
        },
        {
            rel: "corpus/doc-pandoc/1908-3328-1-CE.pandoc.json",
            corpus: "doc-pandoc",
            minImages: 1
        }
    ]

    let failures = 0
    for (const testCase of cases) {
        const inputPath = join(projectRoot, testCase.rel)
        const stem = inputPath.split("/").pop().replace(/\.pandoc\.json$/i, "").replace(/\.[^.]+$/, "")
        const fidusPath = join(workDir, `${stem}.fidus`)
        const importProc = runNodeScript(
            "worker.mjs",
            [inputPath, fidusPath],
            env
        )
        const imported = parseMarker(importProc.stdout, "__RESULT__")
        if (importProc.code !== 0 || !imported || !imported.ok) {
            console.error(
                `FAIL import ${testCase.rel}: ${
                    imported?.importError ||
                    imported?.fidusError ||
                    importProc.stderr.trim() ||
                    `exit ${importProc.code}`
                }`
            )
            failures++
            continue
        }
        if (!(await exists(fidusPath))) {
            console.error(`FAIL import ${testCase.rel}: no .fidus output`)
            failures++
            continue
        }
        const recall = imported.comparison?.retained?.recall
        if (typeof recall === "number" && recall < 0.98) {
            console.error(
                `FAIL import ${testCase.rel}: retained recall ${recall} < 0.98`
            )
            failures++
            continue
        }
        if (
            testCase.minImages &&
            (imported.fidus?.features?.imageFiles || 0) < testCase.minImages
        ) {
            console.error(
                `FAIL import ${testCase.rel}: expected images were not imported`
            )
            failures++
            continue
        }

        const outputStem = join(workDir, `${stem}-export`)
        const exportProc = runNodeScript(
            "export-worker.mjs",
            [fidusPath, outputStem, testCase.rel, testCase.corpus, "smoke"],
            env
        )
        const exported = parseMarker(exportProc.stdout, "__EXPORT_RESULT__")
        if (exportProc.code !== 0 || !exported || !exported.ok) {
            console.error(
                `FAIL export ${testCase.rel}: ${
                    exported?.odt?.exportError ||
                    exported?.docx?.exportError ||
                    exported?.odt?.reader?.error ||
                    exported?.docx?.reader?.error ||
                    exportProc.stderr.trim() ||
                    `exit ${exportProc.code}`
                }`
            )
            failures++
            continue
        }
        if (
            !(await exists(`${outputStem}.odt`)) ||
            !(await exists(`${outputStem}.docx`))
        ) {
            console.error(`FAIL export ${testCase.rel}: missing ODT/DOCX output`)
            failures++
            continue
        }
        console.log(
            `OK ${testCase.rel} (recall ${
                typeof recall === "number" ? recall.toFixed(4) : "n/a"
            }, ODT+DOCX readable by Pandoc)`
        )
    }

    await rm(workDir, {recursive: true, force: true})
    if (failures) {
        console.error(`${failures}/${cases.length} smoke cases failed`)
        process.exitCode = 1
    } else {
        console.log(`${cases.length}/${cases.length} import-testing smoke cases passed`)
    }
}

async function fullSuite(args) {
    const binary = resolveFidusconvert()
    const env = {
        FIDUSCONVERT_BIN: binary,
        TMPDIR: join(projectRoot, ".cache", "tmp")
    }
    const importLabel = args.label
    const steps = [
        [
            "run-corpus.mjs",
            [
                "--corpus",
                join(projectRoot, "corpus"),
                "--exclude",
                "doc-pandoc",
                "--label",
                importLabel,
                "--workers",
                String(args.workers)
            ]
        ],
        ["report.mjs", ["--label", importLabel]],
        [
            "run-corpus.mjs",
            [
                "--corpus",
                join(projectRoot, "corpus", "doc-pandoc"),
                "--label",
                `${importLabel}-pandoc-doc`,
                "--workers",
                String(args.workers)
            ]
        ],
        ["report.mjs", ["--label", `${importLabel}-pandoc-doc`]],
        [
            "run-exports.mjs",
            [
                "--results",
                join(projectRoot, "reports", `results-${importLabel}.json`),
                "--results",
                join(projectRoot, "reports", `results-${importLabel}-pandoc-doc.json`),
                "--label",
                `${importLabel}-exports`,
                "--workers",
                String(args.workers)
            ]
        ],
        ["report-exports.mjs", ["--label", `${importLabel}-exports`]]
    ]
    for (const [script, scriptArgs] of steps) {
        console.error(`\n=== ${script} ${scriptArgs.join(" ")}`)
        const proc = spawnSync(process.execPath, [scriptPath(script), ...scriptArgs], {
            cwd: projectRoot,
            stdio: "inherit",
            env: {...process.env, ...env}
        })
        if (proc.status !== 0) {
            console.error(`${script} failed with exit ${proc.status}`)
            process.exitCode = 1
            return
        }
    }

    const importResults = JSON.parse(
        await readFile(
            join(projectRoot, "reports", `results-${importLabel}.json`),
            "utf8"
        )
    ).results
    const pandocResults = JSON.parse(
        await readFile(
            join(projectRoot, "reports", `results-${importLabel}-pandoc-doc.json`),
            "utf8"
        )
    ).results
    const exportResults = JSON.parse(
        await readFile(
            join(projectRoot, "reports", `export-results-${importLabel}-exports.json`),
            "utf8"
        )
    ).results

    const importFailed = importResults.filter(r => !r.ok)
    const knownInvalid = importFailed.filter(
        r => r.rel === "iypt/2011_8_Domino_amplifier_Iran_ATZ_answers.docx"
    )
    const unexpectedImportFailed = importFailed.filter(r => !knownInvalid.includes(r))
    const pandocFailed = pandocResults.filter(r => !r.ok)
    const exportFailed = exportResults.filter(r => !r.ok)
    const warnings =
        importResults.reduce((sum, r) => sum + (r.warningCount || 0), 0) +
        pandocResults.reduce((sum, r) => sum + (r.warningCount || 0), 0)

    console.log(
        `\nFull suite summary: imports ${importResults.length - importFailed.length}/${importResults.length} OK` +
            ` (${knownInvalid.length} known corrupt upstream file),` +
            ` pandoc-doc ${pandocResults.length - pandocFailed.length}/${pandocResults.length} OK,` +
            ` exports ${exportResults.length - exportFailed.length}/${exportResults.length} OK,` +
            ` import warnings ${warnings}`
    )
    if (unexpectedImportFailed.length || pandocFailed.length || exportFailed.length) {
        console.error(
            `Failures: ${[
                ...unexpectedImportFailed.map(r => `import ${r.rel}`),
                ...pandocFailed.map(r => `pandoc-doc ${r.rel}`),
                ...exportFailed.map(r => `export ${r.rel}`)
            ].join(", ")}`
        )
        process.exitCode = 1
    }
}

const args = parseArgs(process.argv.slice(2))
if (args.full) {
    await fullSuite(args)
} else {
    await smokeSuite()
}
