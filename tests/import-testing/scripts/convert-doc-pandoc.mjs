#!/usr/bin/env node
// Convert legacy OLE2 .doc submissions through LibreOffice (RTF) + Pandoc
// (`-f rtf -t json --extract-media`) into a derived corpus of .pandoc.json files
// plus extracted images and sidecar metadata.
//
// Why RTF: Pandoc 3.11 has no native binary .doc reader (`docx`, `odt`, `rtf` are
// supported), and LibreOffice 26.8 on these PKP .doc files crashed when exporting
// .docx/.odt, while exporting RTF succeeded in testing. The Fidus side then runs
// PandocImporter on the Pandoc JSON, matching @fiduswriter/pandoc's pipeline.

import {spawn, execFile} from "node:child_process"
import {promisify} from "node:util"
import {
    readdir,
    mkdir,
    writeFile,
    readFile,
    stat,
    rm,
    cp
} from "node:fs/promises"
import {join, resolve, basename, dirname, relative} from "node:path"
import {fileURLToPath, pathToFileURL} from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(__dirname, "..")

const execFileAsync = promisify(execFile)

function parseArgs(argv) {
    const args = {
        src: join(projectRoot, "corpus/pkp-jats/extracted/xmltests/bodyDocx"),
        out: join(projectRoot, "corpus/doc-pandoc"),
        work: join(projectRoot, "work/doc-pandoc"),
        loWorkers: 6,
        pandocWorkers: 10,
        timeoutMs: 120000,
        limit: 0
    }
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i]
        if (a === "--src") args.src = resolve(argv[++i])
        else if (a === "--out") args.out = resolve(argv[++i])
        else if (a === "--work") args.work = resolve(argv[++i])
        else if (a === "--lo-workers") args.loWorkers = Number(argv[++i])
        else if (a === "--pandoc-workers") args.pandocWorkers = Number(argv[++i])
        else if (a === "--timeout-ms") args.timeoutMs = Number(argv[++i])
        else if (a === "--limit") args.limit = Number(argv[++i])
        else {
            console.error(`Unknown argument: ${a}`)
            process.exit(1)
        }
    }
    return args
}

function runCommand(cmd, cmdArgs, {cwd, timeoutMs}) {
    return new Promise(resolvePromise => {
        const child = spawn(cmd, cmdArgs, {
            cwd,
            detached: true,
            stdio: ["ignore", "pipe", "pipe"]
        })
        let stdout = ""
        let stderr = ""
        let timedOut = false
        child.stdout.on("data", d => {
            stdout += d.toString()
        })
        child.stderr.on("data", d => {
            stderr += d.toString()
        })
        const timer = setTimeout(() => {
            timedOut = true
            try {
                process.kill(-child.pid, "SIGKILL")
            } catch {
                try {
                    child.kill("SIGKILL")
                } catch {}
            }
        }, timeoutMs)
        child.on("error", err => {
            clearTimeout(timer)
            resolvePromise({
                code: -1,
                stdout,
                stderr: stderr + "\n" + String(err),
                timedOut
            })
        })
        child.on("close", code => {
            clearTimeout(timer)
            resolvePromise({code, stdout, stderr, timedOut})
        })
    })
}

// RTF preparation for Pandoc 3.11:
// 1. LibreOffice writes footnotes as `{\*\footnote …}` with the `\*` ignorable-
//    destination flag, which makes Pandoc's RTF reader skip footnote bodies.
//    Standard RTF footnotes are `{\footnote …}` — removing `\*` recovers them
//    as Pandoc `Note` nodes (and thus Fidus footnote nodes).
// 2. Pandoc 3.11's RTF stylesheet parser mishandles hex (\'XX) and Unicode (\uN)
//    escapes inside style names and leaks fragments of localized style names
//    (e.g. Swedish "Brödtext", "Kommentars…") into body paragraphs. RTF style IDs
//    are numeric (\s0, \cs1, …), so replacing escapes with ASCII inside only the
//    {\stylesheet …} group preserves formatting while avoiding that bug.
function prepareRtfForPandoc(rawData) {
    const data = Buffer.from(
        rawData.toString("latin1").split("{\\*\\footnote").join("{\\footnote"),
        "latin1"
    )
    const start = data.indexOf(Buffer.from("{\\stylesheet"))
    if (start < 0) return data
    let depth = 0
    let i = start
    for (; i < data.length; i++) {
        if (data[i] === 92) { // backslash
            i++
            continue
        }
        if (data[i] === 123) depth++ // {
        else if (data[i] === 125) {
            depth-- // }
            if (depth === 0) {
                i++
                break
            }
        }
    }
    let group = data.subarray(start, i).toString("latin1")
    group = group.replace(/\\u-?\d+/g, "").replace(/\\'[0-9a-fA-F]{2}/g, "x")
    return Buffer.concat([
        data.subarray(0, start),
        Buffer.from(group, "latin1"),
        data.subarray(i)
    ])
}

async function isNonEmptyFile(p) {
    try {
        return (await stat(p)).size > 0
    } catch {
        return false
    }
}

async function runPool(items, concurrency, workerFn, onProgress) {
    let next = 0
    let done = 0
    const out = new Array(items.length)
    async function worker() {
        while (true) {
            const idx = next++
            if (idx >= items.length) return
            out[idx] = await workerFn(items[idx], idx)
            done++
            if (done % 20 === 0 || done === items.length) {
                onProgress?.(done, items.length, out)
            }
        }
    }
    await Promise.all(
        Array.from({length: Math.max(1, concurrency)}, () => worker())
    )
    return out
}

async function main() {
    const args = parseArgs(process.argv.slice(2))
    await rm(args.out, {recursive: true, force: true})
    await rm(args.work, {recursive: true, force: true})
    await mkdir(args.out, {recursive: true})
    await mkdir(join(args.out, "media"), {recursive: true})
    await mkdir(args.work, {recursive: true})

    let entries = (await readdir(args.src, {withFileTypes: true}))
        .filter(
            e =>
                e.isFile() &&
                e.name.toLowerCase().endsWith(".doc") &&
                !e.name.startsWith("~$") &&
                !e.name.startsWith(".~lock")
        )
        .map(e => e.name)
        .sort()
    if (args.limit > 0) entries = entries.slice(0, args.limit)

    const pandocVersionRaw = (
        await execFileAsync("pandoc", ["--version"], {
            env: {...process.env, TMPDIR: join(projectRoot, ".cache")}
        })
    ).stdout
    const pandocVersion = pandocVersionRaw.split("\n")[0].replace(/^pandoc\s+/, "")

    const started = Date.now()
    console.error(
        `Converting ${entries.length} .doc files via LibreOffice RTF -> Pandoc ${pandocVersion} RTF JSON`
    )

    // Stage 1: LibreOffice .doc -> .rtf with isolated per-task user profiles.
    const loResults = await runPool(
        entries,
        args.loWorkers,
        async name => {
            const stem = name.slice(0, -4)
            const docPath = join(args.src, name)
            const loDir = join(args.work, "lo", stem)
            const profileDir = join(args.work, "profiles", stem)
            await mkdir(loDir, {recursive: true})
            await mkdir(profileDir, {recursive: true})
            const r = await runCommand(
                "soffice",
                [
                    `-env:UserInstallation=${pathToFileURL(profileDir).href}`,
                    "--headless",
                    "--norestore",
                    "--convert-to",
                    "rtf",
                    "--outdir",
                    loDir,
                    docPath
                ],
                {cwd: args.work, timeoutMs: args.timeoutMs}
            )
            const rtfPath = join(loDir, `${stem}.rtf`)
            const ok = !r.timedOut && (await isNonEmptyFile(rtfPath))
            await rm(profileDir, {recursive: true, force: true})
            return {
                name,
                stem,
                docPath,
                rtfPath,
                ok,
                timedOut: r.timedOut,
                code: r.code,
                log: (r.stdout + "\n" + r.stderr).trim().slice(-2000)
            }
        },
        (done, total, out) => {
            const ok = out.slice(0, done).filter(r => r?.ok).length
            console.error(`[LO ${done}/${total}] ok=${ok}`)
        }
    )

    const loOk = loResults.filter(r => r.ok)

    // Stage 1b: LibreOffice visible plain text (.doc -> UTF-8 txt) as an
    // independent end-to-end text reference. Unlike catdoc, Writer exports
    // visible field results rather than hidden EndNote/XML field instructions.
    const loTxtResults = await runPool(
        loOk,
        args.loWorkers,
        async item => {
            const stem = item.stem
            const txtDir = join(args.work, "txt", stem)
            const profileDir = join(args.work, "txt-profiles", stem)
            await mkdir(txtDir, {recursive: true})
            await mkdir(profileDir, {recursive: true})
            const r = await runCommand(
                "soffice",
                [
                    `-env:UserInstallation=${pathToFileURL(profileDir).href}`,
                    "--headless",
                    "--norestore",
                    "--convert-to",
                    "txt:Text (encoded):UTF8",
                    "--outdir",
                    txtDir,
                    item.docPath
                ],
                {cwd: args.work, timeoutMs: args.timeoutMs}
            )
            const textPath = join(txtDir, `${stem}.txt`)
            const ok = !r.timedOut && (await isNonEmptyFile(textPath))
            await rm(profileDir, {recursive: true, force: true})
            let outTextPath = null
            if (ok) {
                const destDir = join(args.out, "text", stem)
                await mkdir(destDir, {recursive: true})
                outTextPath = join(destDir, `${stem}.txt`)
                await cp(textPath, outTextPath)
            }
            return {
                stem,
                textPath: outTextPath || textPath,
                ok,
                log: (r.stdout + "\n" + r.stderr).trim().slice(-1000)
            }
        },
        (done, total) => {
            if (done % 50 === 0 || done === total) {
                console.error(`[LO visible txt ${done}/${total}]`)
            }
        }
    )
    const visibleTextByStem = new Map(
        loTxtResults.map(r => [r.stem, r])
    )

    const pandocResults = await runPool(
        loOk,
        args.pandocWorkers,
        async item => {
            const {stem, rtfPath} = item
            const pandocDir = join(args.work, "pandoc", stem)
            await mkdir(pandocDir, {recursive: true})
            const jsonPath = join(pandocDir, `${stem}.pandoc.json`)
            const sanitizedRtfPath = join(pandocDir, "input-sanitized.rtf")
            const rawRtf = await readFile(rtfPath)
            await writeFile(sanitizedRtfPath, prepareRtfForPandoc(rawRtf))
            const r = await runCommand(
                "pandoc",
                [
                    "-f",
                    "rtf",
                    "-t",
                    "json",
                    "--standalone",
                    "--extract-media=.",
                    sanitizedRtfPath,
                    "-o",
                    jsonPath
                ],
                {cwd: pandocDir, timeoutMs: args.timeoutMs}
            )
            if (r.timedOut || !(await isNonEmptyFile(jsonPath))) {
                return {
                    ...item,
                    pandocOk: false,
                    pandocTimedOut: r.timedOut,
                    pandocLog: (r.stdout + "\n" + r.stderr).trim().slice(-2000)
                }
            }

            // Validate JSON parses and copy extracted images to stable location.
            let parsed
            try {
                parsed = JSON.parse(await readFile(jsonPath, "utf8"))
            } catch (err) {
                return {
                    ...item,
                    pandocOk: false,
                    pandocLog: `Invalid JSON: ${String(err)}`
                }
            }
            const mediaDir = join(args.out, "media", stem)
            await mkdir(mediaDir, {recursive: true})
            async function copyMedia(relDir = "") {
                const entriesInDir = await readdir(
                    join(pandocDir, relDir),
                    {withFileTypes: true}
                )
                for (const e of entriesInDir) {
                    const rel = relDir ? join(relDir, e.name) : e.name
                    if (rel === `${stem}.pandoc.json` || rel === "input-sanitized.rtf") continue
                    if (e.isDirectory()) await copyMedia(rel)
                    else if (e.isFile()) {
                        const dest = join(mediaDir, rel)
                        await mkdir(dirname(dest), {recursive: true})
                        await cp(join(pandocDir, rel), dest)
                    }
                }
            }
            await copyMedia()

            const finalJsonPath = join(args.out, `${stem}.pandoc.json`)
            await writeFile(
                finalJsonPath,
                JSON.stringify(parsed)
            )
            const txtInfo = visibleTextByStem.get(stem)
            const meta = {
                sourceDoc: item.docPath,
                visibleTextPath: txtInfo?.ok ? txtInfo.textPath : null,
                sourceRel: `pkp-jats/extracted/xmltests/bodyDocx/${item.name}`,
                intermediateRtf: rtfPath,
                pandocFormat: "rtf",
                pandocVersion,
                libreOfficeFormat: "rtf",
                stylesheetSanitized: true,
                footnoteDestinationNormalized: true,
                mediaDir,
                pandocLog: (r.stdout + "\n" + r.stderr).trim()
            }
            await writeFile(
                join(args.out, `${stem}.meta.json`),
                JSON.stringify(meta, null, 2)
            )
            return {
                ...item,
                pandocOk: true,
                pandocJson: finalJsonPath,
                pandocLog: meta.pandocLog
            }
        },
        (done, total, out) => {
            const ok = out.slice(0, done).filter(r => r?.pandocOk).length
            console.error(`[Pandoc ${done}/${total}] ok=${ok}`)
        }
    )

    const pandocOk = pandocResults.filter(r => r.pandocOk)
    const summary = {
        generatedAt: new Date().toISOString(),
        durationSeconds: Number(((Date.now() - started) / 1000).toFixed(1)),
        pandocVersion,
        pipeline: "LibreOffice (.doc -> rtf, stylesheet escapes sanitized for Pandoc) -> pandoc -f rtf -t json --extract-media -> Fidus PandocImporter",
        totalDoc: entries.length,
        libreOfficeRtfOk: loOk.length,
        libreOfficeVisibleTextOk: loTxtResults.filter(r => r.ok).length,
        libreOfficeVisibleTextFailed: loTxtResults
            .filter(r => !r.ok)
            .map(r => ({stem: r.stem, log: r.log})),
        libreOfficeRtfFailed: loResults
            .filter(r => !r.ok)
            .map(r => ({
                name: r.name,
                timedOut: r.timedOut,
                code: r.code,
                log: r.log
            })),
        pandocJsonOk: pandocOk.length,
        pandocJsonFailed: pandocResults
            .filter(r => !r.pandocOk)
            .map(r => ({
                name: r.name,
                timedOut: r.pandocTimedOut,
                log: r.pandocLog
            }))
    }
    await writeFile(
        join(args.out, "conversion-summary.json"),
        JSON.stringify(summary, null, 2)
    )
    await writeFile(
        join(args.out, "README.md"),
        `# Derived .doc -> RTF -> Pandoc JSON corpus

Generated by \`scripts/convert-doc-pandoc.mjs\` from the ${entries.length} legacy binary Word
(\`.doc\`) submissions in the PKP corpus.

Pipeline:
1. LibreOffice headless converts \`.doc\` to \`.rtf\` (Pandoc 3.11 has no native
   binary \`.doc\` reader; LibreOffice 26.8 also crashed exporting many of these
   files to \`.docx\`/\`.odt\`, whereas RTF export worked).
2. Two targeted RTF normalizations before Pandoc: (a) '{\\*\\footnote' is rewritten
   to '{\\footnote' because LibreOffice's '\\*' ignorable-destination flag makes
   Pandoc skip footnote bodies; (b) style-name backslash escapes inside the RTF
   '{\\stylesheet …}' group are replaced with ASCII (numeric style IDs '\\sN' are
   unchanged) to work around a Pandoc 3.11 RTF parser bug that leaks escaped
   style-name characters into body text. Then \`pandoc ${pandocVersion} -f rtf -t json
   --standalone --extract-media=.\` converts each RTF to Pandoc JSON plus images.
3. LibreOffice also exports visible UTF-8 plain text (\`.txt\`) for an independent
   end-to-end reference that excludes hidden field-code instructions.
4. \`scripts/worker.mjs\` feeds the JSON and images into Fidus's \`PandocImporter\`
   (the same import class used by \`@fiduswriter/pandoc\`).

Files here are derived test artifacts, not original author files. See
\`conversion-summary.json\` for stage failure counts.
`
    )
    console.error(
        `Done in ${summary.durationSeconds}s: LO RTF ${summary.libreOfficeRtfOk}/${summary.totalDoc}, Pandoc JSON ${summary.pandocJsonOk}/${loOk.length}`
    )
}

main().catch(err => {
    console.error(err)
    process.exit(1)
})
