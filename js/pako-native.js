// Native-backed replacement for `pako` used by jszip's modular source.
// Buffers pushed chunks and performs a single compression/decompression pass
// using Rust's flate2 (zlib-rs backend), avoiding slow pure-JS bit-level deflate
// loops inside an interpreter-only JS engine.
const native = globalThis.__native

function toU8(data) {
    if (!data) return new Uint8Array(0)
    if (data instanceof Uint8Array) return data
    if (data instanceof ArrayBuffer) return new Uint8Array(data)
    if (ArrayBuffer.isView(data)) {
        return new Uint8Array(
            data.buffer,
            data.byteOffset,
            data.byteLength
        )
    }
    if (Array.isArray(data)) return new Uint8Array(data)
    return new TextEncoder().encode(String(data))
}

function concatChunks(chunks) {
    let total = 0
    for (const c of chunks) total += c.byteLength
    const out = new Uint8Array(total)
    let off = 0
    for (const c of chunks) {
        out.set(c, off)
        off += c.byteLength
    }
    return out
}

function compressAll(inputU8, level, raw) {
    const buf = native.compress(
        inputU8.buffer.slice(
            inputU8.byteOffset,
            inputU8.byteOffset + inputU8.byteLength
        ),
        level == null ? -1 : level,
        !!raw
    )
    return new Uint8Array(buf)
}

function decompressAll(inputU8, raw, format) {
    const fmt =
        format || (raw ? "deflate-raw" : "deflate")
    const buf = native.decompress(
        inputU8.buffer.slice(
            inputU8.byteOffset,
            inputU8.byteOffset + inputU8.byteLength
        ),
        fmt
    )
    return new Uint8Array(buf)
}

class NativePakoStream {
    constructor(kind, options = {}) {
        this._kind = kind
        this.options = options || {}
        this.raw = !!this.options.raw
        this._chunks = []
        this.onData = null
        this.err = 0
        this.msg = ""
        this.result = null
    }
    push(data, isLast) {
        const isLastFlag = isLast === true || isLast === 1 || (isLast === undefined && this.options._pakoLast)
        const u8 = toU8(data)
        if (u8.byteLength) this._chunks.push(u8)
        if (!isLastFlag) return true
        try {
            const all = concatChunks(this._chunks)
            let out
            if (this._kind === "deflate") {
                out = compressAll(all, this.options.level, this.raw)
            } else {
                out = decompressAll(all, this.raw)
            }
            this.result = out
            if (this.onData) this.onData(out)
            this._chunks = []
            return true
        } catch (err) {
            this.err = 1
            this.msg = err && err.message ? err.message : String(err)
            return false
        }
    }
}

export class Deflate extends NativePakoStream {
    constructor(opts) {
        super("deflate", opts)
    }
}
export class Inflate extends NativePakoStream {
    constructor(opts) {
        super("inflate", opts)
    }
}
export class DeflateRaw extends NativePakoStream {
    constructor(opts) {
        super("deflate", {...(opts || {}), raw: true})
    }
}
export class InflateRaw extends NativePakoStream {
    constructor(opts) {
        super("inflate", {...(opts || {}), raw: true})
    }
}

export function deflate(input, opts) {
    return compressAll(toU8(input), opts && opts.level, !!(opts && opts.raw))
}
export function deflateRaw(input, opts) {
    return compressAll(toU8(input), opts && opts.level, true)
}
export function inflate(input, opts) {
    return decompressAll(toU8(input), !!(opts && opts.raw), opts && opts.raw ? "deflate-raw" : "deflate")
}
export function inflateRaw(input, opts) {
    return decompressAll(toU8(input), true, "deflate-raw")
}
export function gzip(input, opts) {
    // Gzip container: add via compress with format="gzip" in native if needed;
    // jszip only uses raw deflate/inflate. Provide best-effort gzip via gzip format.
    const out = native.compressFormat(
        (() => { const u = toU8(input); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) })(),
        opts && opts.level != null ? opts.level : -1,
        "gzip"
    )
    return new Uint8Array(out)
}
export function gunzip(input) {
    return new Uint8Array(native.decompress(toU8(input).buffer, "gzip"))
}
export const ungzip = gunzip

export default {
    Deflate,
    Inflate,
    DeflateRaw,
    InflateRaw,
    deflate,
    deflateRaw,
    inflate,
    inflateRaw,
    gzip,
    gunzip,
    ungzip
}
