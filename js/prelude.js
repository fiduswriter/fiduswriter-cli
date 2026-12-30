/**
 * Minimal browser/Node web-platform shims for running Fidus Writer's document
 * and book conversion libraries inside an embedded QuickJS interpreter.
 *
 * scripts/bundle.mjs bundles this file into its own IIFE and concatenates it
 * after js/bootstrap.js and before js/entry.js so that all DOM and web platform
 * globals exist before libraries such as jszip, fwtoolkit, or prosemirror-model
 * are evaluated.
 */

import {
    parseHTML,
    DOMParser as LinkedomDOMParser,
    HTMLElement as LinkedomHTMLElement,
    Element as LinkedomElement,
    DocumentFragment as LinkedomDocumentFragment,
    Node as LinkedomNode,
    Event as LinkedomEvent,
    CustomEvent as LinkedomCustomEvent
} from "linkedom"

const native = globalThis.__native
if (!native) {
    throw new Error("Native Rust bindings (__native) are not installed")
}

// console, TextEncoder/TextDecoder, timers, performance and Intl are installed
// by js/bootstrap.js before this prelude bundle executes.

// ---------------------------------------------------------------------------
// Blob / File / FileReader
// ---------------------------------------------------------------------------

function toUint8(part) {
    if (part instanceof BlobShim) {
        const b = part._bytes()
        return b.slice()
    }
    if (part instanceof ArrayBuffer) {
        return new Uint8Array(part.slice(0))
    }
    if (ArrayBuffer.isView(part)) {
        return new Uint8Array(
            part.buffer.slice(part.byteOffset, part.byteOffset + part.byteLength)
        )
    }
    return new TextEncoder().encode(String(part))
}

class BlobShim {
    constructor(parts = [], options = {}) {
        const chunks = []
        let total = 0
        if (parts !== undefined && parts !== null) {
            for (const part of parts) {
                const u8 = toUint8(part)
                chunks.push(u8)
                total += u8.byteLength
            }
        }
        const out = new Uint8Array(total)
        let offset = 0
        for (const c of chunks) {
            out.set(c, offset)
            offset += c.byteLength
        }
        Object.defineProperty(this, "_data", {
            value: out,
            enumerable: false,
            writable: true
        })
        this.size = total
        this.type = options && options.type ? String(options.type).toLowerCase() : ""
    }

    _bytes() {
        return this._data
    }

    slice(start = 0, end = this.size, contentType = "") {
        const size = this.size
        let s = start == null ? 0 : Number(start)
        let e = end == null ? size : Number(end)
        s = s < 0 ? Math.max(size + s, 0) : Math.min(s, size)
        e = e < 0 ? Math.max(size + e, 0) : Math.min(e, size)
        const span = Math.max(e - s, 0)
        return new BlobShim(
            [this._data.subarray(s, s + span)],
            {type: contentType || ""}
        )
    }

    async arrayBuffer() {
        const copy = this._data.slice()
        return copy.buffer
    }

    async text() {
        return new TextDecoder().decode(this._data)
    }

    async bytes() {
        return this._data.slice()
    }

    get [Symbol.toStringTag]() {
        return "Blob"
    }
}

class FileShim extends BlobShim {
    constructor(parts = [], name = "", options = {}) {
        super(parts, options)
        this.name = String(name)
        this.lastModified =
            options && options.lastModified != null
                ? Number(options.lastModified)
                : Date.now()
    }
    get [Symbol.toStringTag]() {
        return "File"
    }
}

class FileReaderShim {
    constructor() {
        this.result = null
        this.error = null
        this.readyState = 0
        this.onloadstart = null
        this.onload = null
        this.onloadend = null
        this.onerror = null
        this._listeners = {}
    }
    addEventListener(type, fn) {
        ;(this._listeners[type] = this._listeners[type] || []).push(fn)
    }
    removeEventListener() {}
    _emit(type) {
        const ev = {type, target: this}
        const handler = this["on" + type]
        if (typeof handler === "function") handler.call(this, ev)
        for (const fn of this._listeners[type] || []) fn.call(this, ev)
    }
    _start(promise, asBuffer) {
        this.readyState = 1
        this._emit("loadstart")
        promise
            .then(buf => {
                this.result = asBuffer
                    ? buf
                    : new TextDecoder().decode(new Uint8Array(buf))
                this.readyState = 2
                this._emit("load")
                this._emit("loadend")
            })
            .catch(err => {
                this.error = err
                this.readyState = 2
                this._emit("error")
                this._emit("loadend")
            })
    }
    readAsArrayBuffer(blob) {
        this._start(
            blob.arrayBuffer().then(b => b),
            true
        )
    }
    readAsText(blob) {
        this._start(
            blob.arrayBuffer(),
            false
        )
    }
    readAsDataURL(blob) {
        this._start(blob.arrayBuffer(), false)
    }
    abort() {}
}

globalThis.Blob = globalThis.Blob || BlobShim
globalThis.File = globalThis.File || FileShim
globalThis.FileReader = globalThis.FileReader || FileReaderShim

// ---------------------------------------------------------------------------
// URL / URLSearchParams (with createObjectURL backed by an in-memory map)
// ---------------------------------------------------------------------------

const objectUrlBlobs = new Map()
let nextObjectUrlId = 1

class URLSearchParamsShim {
    constructor(init = "") {
        this._pairs = []
        if (typeof init === "string") {
            const s = init.startsWith("?") ? init.slice(1) : init
            if (s) {
                for (const part of s.split("&")) {
                    if (!part) continue
                    const eq = part.indexOf("=")
                    const k = eq < 0 ? part : part.slice(0, eq)
                    const v = eq < 0 ? "" : part.slice(eq + 1)
                    this._pairs.push([
                        decodeURIComponent(k.replace(/\+/g, " ")),
                        decodeURIComponent(v.replace(/\+/g, " "))
                    ])
                }
            }
        } else if (Array.isArray(init)) {
            for (const [k, v] of init) this._pairs.push([String(k), String(v)])
        } else if (init && typeof init === "object") {
            for (const [k, v] of Object.entries(init)) {
                this._pairs.push([String(k), String(v)])
            }
        }
    }
    append(k, v) {
        this._pairs.push([String(k), String(v)])
    }
    get(k) {
        const key = String(k)
        for (const [pk, pv] of this._pairs) if (pk === key) return pv
        return null
    }
    getAll(k) {
        const key = String(k)
        return this._pairs.filter(([pk]) => pk === key).map(([, v]) => v)
    }
    has(k) {
        return this.get(k) !== null
    }
    set(k, v) {
        const key = String(k)
        this.delete(key)
        this._pairs.push([key, String(v)])
    }
    delete(k) {
        const key = String(k)
        this._pairs = this._pairs.filter(([pk]) => pk !== key)
    }
    forEach(fn, thisArg) {
        for (const [k, v] of this._pairs) fn.call(thisArg, v, k, this)
    }
    entries() {
        return this._pairs[Symbol.iterator]()
    }
    keys() {
        return this._pairs.map(([k]) => k)[Symbol.iterator]()
    }
    values() {
        return this._pairs.map(([, v]) => v)[Symbol.iterator]()
    }
    [Symbol.iterator]() {
        return this.entries()
    }
    toString() {
        return this._pairs
            .map(
                ([k, v]) =>
                    encodeURIComponent(k).replace(/%20/g, "+") +
                    "=" +
                    encodeURIComponent(v).replace(/%20/g, "+")
            )
            .join("&")
    }
}

class URLShim {
    constructor(url, base) {
        let input = String(url).trim()
        if (base !== undefined && base !== null) {
            const baseHref =
                base instanceof URLShim ? base.href : String(base)
            input = resolveUrl(input, baseHref)
        }
        const m = /^([a-zA-Z][a-zA-Z0-9+.-]*:)(?:\/\/([^/?#]*))?([^?#]*)(\?[^#]*)?(#.*)?$/.exec(
            input
        )
        if (!m) throw new TypeError("Invalid URL: " + url)
        this.protocol = m[1].toLowerCase()
        const authority = m[2] || ""
        let auth = authority
        let userinfo = ""
        const at = auth.lastIndexOf("@")
        if (at >= 0) {
            userinfo = auth.slice(0, at)
            auth = auth.slice(at + 1)
        }
        this.username = ""
        this.password = ""
        if (userinfo) {
            const colon = userinfo.indexOf(":")
            this.username = colon < 0 ? userinfo : userinfo.slice(0, colon)
            this.password = colon < 0 ? "" : userinfo.slice(colon + 1)
        }
        if (auth.startsWith("[")) {
            const close = auth.indexOf("]")
            this.hostname = auth.slice(0, close + 1)
            const rest = auth.slice(close + 1)
            this.port = rest.startsWith(":") ? rest.slice(1) : ""
        } else {
            const colon = auth.indexOf(":")
            this.hostname = colon < 0 ? auth : auth.slice(0, colon)
            this.port = colon < 0 ? "" : auth.slice(colon + 1)
        }
        this.hostname = this.hostname.toLowerCase()
        this.pathname = m[3] || (m[2] !== undefined ? "/" : "")
        this.search = m[4] || ""
        this.hash = m[5] || ""
        this._hasAuthority = m[2] !== undefined
        this._params = new URLSearchParamsShim(this.search)
    }
    get host() {
        return this.port ? `${this.hostname}:${this.port}` : this.hostname
    }
    set host(v) {
        const idx = v.lastIndexOf(":")
        if (idx > 0 && v.indexOf("]") < idx) {
            this.hostname = v.slice(0, idx)
            this.port = v.slice(idx + 1)
        } else {
            this.hostname = v
            this.port = ""
        }
    }
    get searchParams() {
        return this._params
    }
    get origin() {
        if (this.protocol === "http:" || this.protocol === "https:") {
            return `${this.protocol}//${this.host}`
        }
        if (this.protocol === "file:") return "null"
        return this._hasAuthority ? `${this.protocol}//${this.host}` : "null"
    }
    get href() {
        let out = this.protocol
        if (this._hasAuthority || this.hostname) {
            out += "//"
            if (this.username || this.password) {
                out += this.username
                if (this.password) out += ":" + this.password
                out += "@"
            }
            out += this.host
        }
        out += this.pathname
        const ps = this._params.toString()
        if (ps) out += "?" + ps
        else if (this.search && this.search !== "?") out += this.search
        out += this.hash || ""
        return out
    }
    set href(v) {
        const u = new URLShim(v)
        Object.assign(this, u)
    }
    toString() {
        return this.href
    }
    toJSON() {
        return this.href
    }
    static createObjectURL(blob) {
        const url = `blob:fidus-${nextObjectUrlId++}`
        objectUrlBlobs.set(url, blob)
        return url
    }
    static revokeObjectURL(url) {
        objectUrlBlobs.delete(String(url))
    }
}

function resolveUrl(rel, baseHref) {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rel)) return rel
    const b = baseHref.split("#")[0]
    if (!rel) return b
    if (rel.startsWith("//")) {
        const m = /^([a-zA-Z][a-zA-Z0-9+.-]*:)/.exec(baseHref)
        return (m ? m[1] : "http:") + rel
    }
    const originMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^/?#]+)([^?#]*)/.exec(baseHref)
    const origin = originMatch ? originMatch[1] : ""
    const basePath = originMatch ? originMatch[2] : b
    if (rel.startsWith("/")) return origin + rel
    if (rel.startsWith("?") || rel.startsWith("#")) {
        const cleanPath = (basePath || "/").split("?")[0]
        return origin + cleanPath + (rel.startsWith("#") ? (basePath.split("#")[0].includes("?") ? "?" + b.split("?")[1].split("#")[0] : "") : "") + rel
    }
    const dir = (basePath || "/").replace(/\/[^/]*$/, "/")
    const combined = (dir || "/") + rel
    const parts = combined.split("/")
    const out = []
    for (const p of parts) {
        if (p === ".") continue
        if (p === "..") out.pop()
        else out.push(p)
    }
    return origin + out.join("/")
}

globalThis.URLSearchParams = globalThis.URLSearchParams || URLSearchParamsShim
globalThis.URL = globalThis.URL || URLShim

// ---------------------------------------------------------------------------
// Headers / Response / fetch
// ---------------------------------------------------------------------------

class HeadersShim {
    constructor(init) {
        this._map = new Map()
        if (init instanceof HeadersShim) {
            for (const [k, v] of init._map) this._map.set(k, v)
        } else if (Array.isArray(init)) {
            for (const [k, v] of init) this.set(k, v)
        } else if (init && typeof init === "object") {
            for (const [k, v] of Object.entries(init)) this.set(k, v)
        }
    }
    get(key) {
        return this._map.get(String(key).toLowerCase()) ?? null
    }
    set(key, value) {
        this._map.set(String(key).toLowerCase(), String(value))
    }
    append(key, value) {
        const k = String(key).toLowerCase()
        const prev = this._map.get(k)
        this._map.set(k, prev ? prev + ", " + String(value) : String(value))
    }
    has(key) {
        return this._map.has(String(key).toLowerCase())
    }
    delete(key) {
        this._map.delete(String(key).toLowerCase())
    }
    forEach(fn, thisArg) {
        for (const [k, v] of this._map) fn.call(thisArg, v, k, this)
    }
    entries() {
        return this._map.entries()
    }
    [Symbol.iterator]() {
        return this.entries()
    }
}

// Minimal DecompressionStream shim sufficient for citeproc-plus's chunked CSL
// gzip decompression (writer collects chunks; reader consumes them via
// `new Response(stream.readable)`). Actual gzip/deflate inflation runs in Rust.
class DecompressionStreamShim {
    constructor(format = "gzip") {
        const chunks = []
        this._chunks = chunks
        this._isDecompressionStream = true
        this._format = format
        this.writable = {
            getWriter: () => ({
                write(chunk) {
                    const u8 =
                        chunk instanceof Uint8Array
                            ? chunk
                            : new Uint8Array(
                                  chunk.buffer || chunk,
                                  chunk.byteOffset || 0,
                                  chunk.byteLength
                              )
                    chunks.push(u8.slice())
                    return Promise.resolve()
                },
                close() {
                    return Promise.resolve()
                },
                releaseLock() {}
            })
        }
        this.readable = this
    }
}

globalThis.DecompressionStream =
    globalThis.DecompressionStream || DecompressionStreamShim

class ResponseShim {
    constructor(body = new Uint8Array(0), init = {}) {
        if (body && body._isDecompressionStream) {
            this._pendingStream = body
            this._u8 = new Uint8Array(0)
        } else {
            this._pendingStream = null
            this._u8 = this._toBytes(body)
        }
        this.status = init && init.status != null ? init.status : 200
        this.statusText =
            init && init.statusText != null
                ? init.statusText
                : this.status === 200
                  ? "OK"
                  : ""
        this.ok = this.status >= 200 && this.status < 300
        this.headers = new HeadersShim(init && init.headers)
        if (body instanceof BlobShim && body.type && !this.headers.has("content-type")) {
            this.headers.set("content-type", body.type)
        }
    }
    _toBytes(body) {
        let u8
        if (body == null) {
            u8 = new Uint8Array(0)
        } else if (body instanceof Uint8Array) {
            u8 = body.slice()
        } else if (body instanceof BlobShim) {
            u8 = body._bytes().slice()
        } else if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
            u8 = toUint8(body)
        } else {
            u8 = new TextEncoder().encode(String(body))
        }
        return u8
    }
    async _resolve() {
        if (this._pendingStream) {
            const ds = this._pendingStream
            this._pendingStream = null
            const total = ds._chunks.reduce((n, c) => n + c.byteLength, 0)
            const all = new Uint8Array(total)
            let off = 0
            for (const c of ds._chunks) {
                all.set(c, off)
                off += c.byteLength
            }
            const out = native.decompress(
                all.buffer,
                String(ds._format || "gzip")
            )
            this._u8 = new Uint8Array(out)
        }
    }
    async text() {
        await this._resolve()
        return new TextDecoder().decode(this._u8)
    }
    async arrayBuffer() {
        await this._resolve()
        const copy = this._u8.slice()
        return copy.buffer
    }
    async blob() {
        await this._resolve()
        return new BlobShim([this._u8], {
            type: this.headers.get("content-type") || ""
        })
    }
    async json() {
        return JSON.parse(await this.text())
    }
    clone() {
        const c = new ResponseShim(this._u8.slice(), {
            status: this.status,
            statusText: this.statusText,
            headers: this.headers
        })
        c._pendingStream = this._pendingStream
        return c
    }
    get [Symbol.toStringTag]() {
        return "Response"
    }
}

globalThis.Headers = globalThis.Headers || HeadersShim
globalThis.Response = globalThis.Response || ResponseShim

function fileURLToPathShim(url) {
    let p = url
    if (p.startsWith("file://")) p = p.slice("file://".length)
    else if (p.startsWith("file:")) p = p.slice("file:".length)
    if (p.startsWith("localhost/")) p = p.slice("localhost".length)
    p = decodeURIComponent(p)
    return p
}

function decodeDataUrl(url) {
    const comma = url.indexOf(",")
    if (comma < 0) throw new Error("Invalid data URL")
    const meta = url.slice(5, comma)
    const data = url.slice(comma + 1)
    const isBase64 = /;base64/i.test(meta)
    const mime = meta.replace(/;base64/i, "") || "text/plain;charset=US-ASCII"
    let bytes
    if (isBase64) {
        const bin = atob(data)
        bytes = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    } else {
        bytes = new TextEncoder().encode(decodeURIComponent(data))
    }
    return new ResponseShim(bytes, {status: 200, headers: {"content-type": mime}})
}

// Map for in-memory sentinel/override URLs (e.g. book templates).
const specialFetchResponses = new Map()
globalThis.__registerFetchOverride = (url, blobOrBytes, mimeType = "") => {
    if (blobOrBytes instanceof BlobShim) {
        specialFetchResponses.set(url, new ResponseShim(blobOrBytes, {status: 200}))
    } else {
        specialFetchResponses.set(
            url,
            new ResponseShim(toUint8(blobOrBytes), {
                status: 200,
                headers: mimeType ? {"content-type": mimeType} : {}
            })
        )
    }
}

globalThis.fetch = async (input, init = {}) => {
    let url
    if (typeof input === "string") url = input
    else if (input instanceof URLShim) url = input.href
    else if (input && typeof input.url === "string") url = input.url
    else url = String(input)

    if (specialFetchResponses.has(url)) {
        return specialFetchResponses.get(url).clone()
    }
    if (url.startsWith("fidus-asset:")) {
        const key = url.slice("fidus-asset:".length)
        const assetBytes = native.readAsset(key)
        if (!assetBytes) {
            return new ResponseShim(new Uint8Array(0), {status: 404})
        }
        return new ResponseShim(new Uint8Array(assetBytes), {status: 200})
    }
    if (url.startsWith("data:")) {
        return decodeDataUrl(url)
    }
    if (url.startsWith("blob:")) {
        const b = objectUrlBlobs.get(url)
        if (b) return new ResponseShim(b, {status: 200})
        return new ResponseShim(new Uint8Array(0), {status: 200})
    }
    if (url.startsWith("file:")) {
        const path = fileURLToPathShim(url)
        const bytes = native.readFile(path)
        return new ResponseShim(new Uint8Array(bytes), {status: 200})
    }
    if (url.startsWith("http://") || url.startsWith("https://")) {
        const res = native.httpGet(url)
        return new ResponseShim(new Uint8Array(res.data), {
            status: res.status,
            headers: res.headers || {}
        })
    }
    // Relative URLs or other unresolvable schemes have no server in the CLI.
    // Match fiduswriter-cli-ts's runWithStubbedAssets behavior of returning
    // an empty 200 response so relative stylesheet lookups do not crash.
    return new ResponseShim(new Uint8Array(0), {status: 200})
}

globalThis.AbortSignal = globalThis.AbortSignal || class AbortSignal {}
globalThis.AbortController =
    globalThis.AbortController ||
    class AbortController {
        constructor() {
            this.signal = {aborted: false, addEventListener() {}, removeEventListener() {}}
        }
        abort() {
            this.signal.aborted = true
        }
    }

// ---------------------------------------------------------------------------
// DOM globals via linkedom (pure JS DOM with CSS selector matching and HTML
// innerHTML parsing, which ProseMirror's DOMParser/DOMSerializer rely on).
// ---------------------------------------------------------------------------

const {window, document} = parseHTML(
    "<!DOCTYPE html><html><head></head><body></body></html>"
)

if (!window.location) {
    const loc = new URLShim("http://localhost/")
    try {
        window.location = loc
    } catch {
        // window is a proxy over globalThis; globalThis.location below covers it.
    }
}

if (!document.implementation) {
    document.implementation = {
        createHTMLDocument(title) {
            const {document: d} = parseHTML(
                "<!DOCTYPE html><html><head></head><body></body></html>"
            )
            if (title !== undefined) {
                const t = d.createElement("title")
                t.textContent = String(title)
                d.head.appendChild(t)
            }
            return d
        }
    }
}

class XMLSerializerShim {
    serializeToString(node) {
        if (!node) return ""
        if (node.outerHTML !== undefined) return node.outerHTML
        if (node.nodeType === 3) return String(node.data ?? node.nodeValue ?? "")
        if (node.childNodes) {
            return Array.from(node.childNodes).map(c => this.serializeToString(c)).join("")
        }
        return ""
    }
}

const navigatorShim = {
    userAgent:
        (window.navigator && window.navigator.userAgent) ||
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) fidusconvert",
    appVersion: "5.0 (X11; Linux x86_64)",
    appName: "Netscape",
    vendor: "",
    language: "en-US",
    languages: ["en-US", "en"],
    platform: "Linux x86_64",
    product: "Gecko",
    hardwareConcurrency: 4,
    clipboard: undefined
}
const locationShim =
    window.location || new URLShim("http://localhost/")

// linkedom's `window` proxy hardcodes `navigator` to `{userAgent}` without
// `appVersion`/`language`, so wrap it to expose a complete navigator object.
const wrappedWindow = new Proxy(window, {
    get(target, prop, receiver) {
        if (prop === "navigator") return navigatorShim
        if (prop === "location") return locationShim
        if (prop === "window" || prop === "self") return receiver
        return Reflect.get(target, prop, receiver)
    }
})

Object.defineProperty(globalThis, "window", {
    value: wrappedWindow,
    configurable: true,
    writable: true
})
Object.defineProperty(globalThis, "document", {
    value: document,
    configurable: true,
    writable: true
})
Object.defineProperty(globalThis, "navigator", {
    value: navigatorShim,
    configurable: true,
    writable: true
})
Object.defineProperty(globalThis, "location", {
    value: locationShim,
    configurable: true,
    writable: true
})

globalThis.HTMLElement = LinkedomHTMLElement
globalThis.Element = LinkedomElement
globalThis.Node = globalThis.Node || LinkedomNode
globalThis.DocumentFragment = LinkedomDocumentFragment
globalThis.DOMParser = window.DOMParser || LinkedomDOMParser
if (!globalThis.DOMParser) globalThis.DOMParser = LinkedomDOMParser
globalThis.XMLSerializer = XMLSerializerShim
if (LinkedomEvent) globalThis.Event = globalThis.Event || LinkedomEvent
if (LinkedomCustomEvent)
    globalThis.CustomEvent = globalThis.CustomEvent || LinkedomCustomEvent
if (!globalThis.self) globalThis.self = globalThis
