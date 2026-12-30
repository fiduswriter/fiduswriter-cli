#!/usr/bin/env node
// Build the optimized binary and run the Node CLI test suite
// against it. Using the release binary keeps the 249-test suite reasonably fast.
import {readdirSync} from "node:fs"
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

const testDir = join(repoRoot, "tests", "node")
const tests = readdirSync(testDir)
    .filter(name => name.endsWith(".test.ts"))
    .sort()
    .map(name => join(testDir, name))

const tsxCli = join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs")
const result = spawnSync(process.execPath, [tsxCli, "--test", ...tests], {
    cwd: repoRoot,
    stdio: "inherit",
    env: {
        ...process.env,
        FIDUSCONVERT_BIN: join(repoRoot, "target", "release", "fidusconvert")
    }
})
process.exit(result.status ?? 1)
