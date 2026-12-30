#!/usr/bin/env node
// Build the optimized binary and run the real-world corpus suite against it.
import {spawnSync} from "node:child_process"
import {dirname, join, resolve} from "node:path"
import {fileURLToPath} from "node:url"

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..")

const build = spawnSync("cargo", ["build", "--release"], {
    cwd: repoRoot,
    stdio: "inherit",
    env: process.env
})
if (build.error || build.status !== 0) {
    console.error(
        build.error
            ? `Failed to run cargo: ${build.error.message}`
            : `cargo build --release failed with exit ${build.status}`
    )
    process.exit(build.status || 1)
}

const args = process.argv.slice(2)
const result = spawnSync(
    process.execPath,
    [join(repoRoot, "tests", "import-testing", "scripts", "run-tests.mjs"), ...args],
    {
        cwd: repoRoot,
        stdio: "inherit",
        env: {
            ...process.env,
            FIDUSCONVERT_BIN: join(repoRoot, "target", "release", "fidusconvert")
        }
    }
)
process.exit(result.status ?? 1)
