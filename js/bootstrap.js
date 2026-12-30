/**
 * Zero-dependency bootstrap shims executed BEFORE the prelude bundle (which
 * contains linkedom and cssomnom) and before the main conversion bundle.
 *
 * This file must not use `import`/`export`: scripts/bundle.mjs prepends its raw
 * text so that `console`, `Intl`, `TextEncoder`, and `setTimeout` exist before
 * cssomnom's top-level `new Intl.NumberFormat(...)` runs.
 */
(function bootstrap() {
    const native = globalThis.__native

    function formatArg(arg) {
        if (typeof arg === "string") return arg
        if (arg instanceof Error || (arg && typeof arg.message === "string" && typeof arg.stack === "string")) {
            const head = arg.message
                ? (arg.name ? arg.name + ": " : "") + arg.message
                : String(arg)
            if (arg.stack) {
                return arg.stack.includes(head) ? arg.stack : head + "\n" + arg.stack
            }
            return head
        }
        if (typeof arg === "object" && arg !== null) {
            try {
                return JSON.stringify(arg)
            } catch {
                return String(arg)
            }
        }
        return String(arg)
    }

    const makeLog = () => (...args) => {
        native.log(args.map(formatArg).join(" ") + "\n")
    }
    globalThis.console = {
        log: makeLog(),
        info: makeLog(),
        debug: makeLog(),
        warn: makeLog(),
        error: makeLog(),
        trace: (...args) => {
            native.log(args.map(formatArg).join(" ") + "\n")
        },
        assert: (cond, ...args) => {
            if (!cond) {
                native.log("Assertion failed: " + args.map(formatArg).join(" ") + "\n")
            }
        }
    }

    class TextEncoderShim {
        get encoding() {
            return "utf-8"
        }
        encode(input = "") {
            return new Uint8Array(native.utf8Encode(String(input)))
        }
        encodeInto(input, dest) {
            const bytes = this.encode(input)
            const n = Math.min(bytes.length, dest.length)
            dest.set(bytes.subarray(0, n), 0)
            return {read: n, written: n}
        }
    }

    class TextDecoderShim {
        constructor(encoding = "utf-8") {
            this.encoding = String(encoding).toLowerCase() || "utf-8"
            this.fatal = false
            this.ignoreBOM = false
        }
        decode(input) {
            if (input === undefined || input === null) return ""
            const view =
                input instanceof Uint8Array
                    ? input
                    : ArrayBuffer.isView(input)
                      ? new Uint8Array(
                            input.buffer,
                            input.byteOffset,
                            input.byteLength
                        )
                      : new Uint8Array(input)
            const copy = new Uint8Array(view.byteLength)
            copy.set(view)
            return native.utf8Decode(copy.buffer)
        }
    }

    globalThis.TextEncoder = globalThis.TextEncoder || TextEncoderShim
    globalThis.TextDecoder = globalThis.TextDecoder || TextDecoderShim

    let nextTimerId = 1
    const timers = new Map()

    function addTimer(callback, delay, interval, args) {
        const id = nextTimerId++
        const ms = Math.max(0, Number(delay) || 0)
        timers.set(id, {
            callback,
            args,
            interval: interval ? Math.max(1, ms) : 0,
            due: Date.now() + (interval ? Math.max(1, ms) : ms)
        })
        return id
    }

    globalThis.setTimeout = (cb, delay = 0, ...args) =>
        addTimer(cb, delay, false, args)
    globalThis.clearTimeout = id => timers.delete(id)
    globalThis.setInterval = (cb, delay = 0, ...args) =>
        addTimer(cb, delay, true, args)
    globalThis.clearInterval = id => timers.delete(id)
    globalThis.setImmediate = (cb, ...args) => {
        const id = nextTimerId++
        timers.set(id, {callback: cb, args, interval: 0, due: 0})
        return id
    }
    globalThis.clearImmediate = id => timers.delete(id)

    globalThis.__tickTimers = () => {
        const now = Date.now()
        const due = []
        for (const [id, timer] of timers) {
            if (timer.due <= now) {
                if (timer.interval > 0) timer.due = now + timer.interval
                else timers.delete(id)
                due.push(timer)
            }
        }
        for (const timer of due) timer.callback(...timer.args)
    }

    globalThis.__nextTimerDelay = () => {
        let min = null
        const now = Date.now()
        for (const timer of timers.values()) {
            const d = Math.max(0, timer.due - now)
            if (min === null || d < min) min = d
        }
        return min
    }

    if (typeof globalThis.performance === "undefined") {
        globalThis.performance = {now: () => Date.now()}
    }

    // Minimal Intl polyfill (QuickJS does not ship ECMA-402 Intl by default).
    globalThis.Intl = globalThis.Intl || {}

    globalThis.Intl.NumberFormat =
        globalThis.Intl.NumberFormat ||
        class NumberFormat {
            constructor(locale = "en-US", options = {}) {
                this._locale = Array.isArray(locale)
                    ? locale[0] || "en-US"
                    : String(locale || "en-US")
                this._options = options || {}
            }
            get _minFrac() {
                return this._options.minimumFractionDigits != null
                    ? Number(this._options.minimumFractionDigits)
                    : this._options.maximumFractionDigits != null
                      ? Math.min(3, Number(this._options.maximumFractionDigits))
                      : 0
            }
            get _maxFrac() {
                return this._options.maximumFractionDigits != null
                    ? Number(this._options.maximumFractionDigits)
                    : Math.max(3, this._minFrac)
            }
            format(value) {
                const n = Number(value)
                if (Number.isNaN(n)) return "NaN"
                if (!Number.isFinite(n)) return n < 0 ? "-∞" : "∞"
                const minFrac = this._minFrac
                const maxFrac = this._maxFrac
                const neg = n < 0 || Object.is(n, -0)
                let fixed = Math.abs(n).toFixed(maxFrac)
                if (fixed.includes(".") && minFrac < maxFrac) {
                    const parts = fixed.split(".")
                    let frac = parts[1]
                    while (frac.length > minFrac && frac.endsWith("0")) {
                        frac = frac.slice(0, -1)
                    }
                    fixed = frac.length ? `${parts[0]}.${frac}` : parts[0]
                }
                if (this._options.useGrouping !== false) {
                    const [intPart, frac] = fixed.split(".")
                    const grouped = intPart.replace(
                        /\B(?=(\d{3})+(?!\d))/g,
                        ","
                    )
                    fixed =
                        frac !== undefined ? `${grouped}.${frac}` : grouped
                }
                if (neg) fixed = "-" + fixed
                return fixed
            }
            formatToParts(value) {
                return [{type: "integer", value: this.format(value)}]
            }
            resolvedOptions() {
                return {locale: this._locale, ...this._options}
            }
        }

    globalThis.Intl.ListFormat =
        globalThis.Intl.ListFormat ||
        class ListFormat {
            constructor(locale = "en-US", options = {}) {
                this._locale = locale
                this._options = options || {}
            }
            format(list) {
                const items = Array.from(list || []).map(String)
                if (items.length === 0) return ""
                if (items.length === 1) return items[0]
                const type = this._options.type || "conjunction"
                const lastSep =
                    type === "disjunction"
                        ? " or "
                        : type === "unit"
                          ? " "
                          : " and "
                if (items.length === 2) return items[0] + lastSep + items[1]
                return (
                    items.slice(0, -1).join(", ") +
                    lastSep +
                    items[items.length - 1]
                )
            }
            resolvedOptions() {
                return {locale: String(this._locale || "en-US")}
            }
        }

    globalThis.Intl.DateTimeFormat =
        globalThis.Intl.DateTimeFormat ||
        class DateTimeFormat {
            constructor(locale = "en-US", options = {}) {
                this._locale = locale
                this._options = options || {}
            }
            format(date) {
                const d = date instanceof Date ? date : new Date(date)
                return d.toLocaleDateString(
                    String(this._locale || "en-US"),
                    this._options
                )
            }
            resolvedOptions() {
                return {
                    locale: String(this._locale || "en-US"),
                    ...this._options
                }
            }
        }
})()
