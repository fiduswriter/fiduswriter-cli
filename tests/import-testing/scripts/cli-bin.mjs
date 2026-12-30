import {existsSync} from "node:fs"
import {dirname, join, resolve} from "node:path"
import {fileURLToPath} from "node:url"

export const projectRoot = resolve(
    dirname(fileURLToPath(import.meta.url)),
    ".."
)

const repoRoot = resolve(projectRoot, "..", "..")

export function resolveFidusconvert() {
    const explicit = process.env.FIDUSCONVERT_BIN
    if (explicit) {
        return explicit
    }
    const candidates = [
        join(repoRoot, "target", "debug", "fidusconvert"),
        join(repoRoot, "target", "release", "fidusconvert")
    ]
    for (const candidate of candidates) {
        if (existsSync(candidate)) {
            return candidate
        }
    }
    throw new Error(
        `fidusconvert binary not found. Build it with "cargo build" (or set FIDUSCONVERT_BIN). Looked in: ${candidates.join(", ")}`
    )
}
