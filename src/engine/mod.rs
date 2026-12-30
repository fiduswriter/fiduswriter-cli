//! Embedded QuickJS engine hosting the compiled Fidus Writer conversion bundle.

use std::collections::HashMap;
use std::io::{Read, Write};
use std::sync::LazyLock;
use std::thread;
use std::time::Duration;

use rquickjs::{
    ArrayBuffer, Context, Ctx, Exception, Function, Object, Promise, Runtime, TypedArray, Value,
};

mod embedded {
    include!(concat!(env!("OUT_DIR"), "/embedded_assets.rs"));
}

static ASSET_MAP: LazyLock<HashMap<&'static str, &'static [u8]>> =
    LazyLock::new(|| embedded::EMBEDDED_ASSETS.iter().copied().collect());

pub struct JsEngine {
    // Drop order matters: context must be dropped before the runtime.
    context: Context,
    _runtime: Runtime,
}

impl JsEngine {
    pub fn new() -> Result<Self, String> {
        let runtime = Runtime::new().map_err(|e| format!("Failed to create JS runtime: {e}"))?;
        // Keep QuickJS's stack ceiling below the typical 8 MB OS main-thread stack.
        runtime.set_max_stack_size(6 * 1024 * 1024);
        let context =
            Context::full(&runtime).map_err(|e| format!("Failed to create JS context: {e}"))?;

        context.with(|ctx| -> Result<(), String> {
            setup_native_bindings(&ctx).map_err(|e| format_rquickjs_error(&ctx, e))?;
            ctx.eval::<Value, _>(embedded::BRIDGE_JS.to_vec())
                .map_err(|e| format_rquickjs_error(&ctx, e))?;
            Ok(())
        })?;

        Ok(Self {
            context,
            _runtime: runtime,
        })
    }

    /// Run a document conversion in JS, returning the output file bytes.
    #[allow(clippy::too_many_arguments)]
    pub fn convert_document(
        &self,
        input_bytes: &[u8],
        input_path: &str,
        input_dir: &str,
        from_format: &str,
        to_format: &str,
        options_json: &str,
    ) -> Result<Vec<u8>, String> {
        let input_vec = input_bytes.to_vec();
        let input_path = input_path.to_string();
        let input_dir = input_dir.to_string();
        let from_format = from_format.to_string();
        let to_format = to_format.to_string();
        let options_json = options_json.to_string();

        self.context.with(|ctx| {
            let bridge: Object = ctx
                .globals()
                .get("__fidusBridge")
                .map_err(|e| format_rquickjs_error(&ctx, e))?;
            let func: Function = bridge
                .get("convert")
                .map_err(|e| format_rquickjs_error(&ctx, e))?;
            let u8: TypedArray<u8> = TypedArray::new_copy(ctx.clone(), input_vec.as_slice())
                .map_err(|e| format_rquickjs_error(&ctx, e))?;
            let promise: Promise = func
                .call((
                    u8,
                    input_path,
                    input_dir,
                    from_format,
                    to_format,
                    options_json,
                ))
                .map_err(|e| format_rquickjs_error(&ctx, e))?;
            self.drive_bytes_promise(&ctx, &promise)
        })
    }

    pub fn convert_book(
        &self,
        input_bytes: &[u8],
        to_format: &str,
        options_json: &str,
    ) -> Result<Vec<u8>, String> {
        let input_vec = input_bytes.to_vec();
        let to_format = to_format.to_string();
        let options_json = options_json.to_string();

        self.context.with(|ctx| {
            let bridge: Object = ctx
                .globals()
                .get("__fidusBridge")
                .map_err(|e| format_rquickjs_error(&ctx, e))?;
            let func: Function = bridge
                .get("convertBook")
                .map_err(|e| format_rquickjs_error(&ctx, e))?;
            let u8: TypedArray<u8> = TypedArray::new_copy(ctx.clone(), input_vec.as_slice())
                .map_err(|e| format_rquickjs_error(&ctx, e))?;
            let promise: Promise = func
                .call((u8, to_format, options_json))
                .map_err(|e| format_rquickjs_error(&ctx, e))?;
            self.drive_bytes_promise(&ctx, &promise)
        })
    }

    fn drive_bytes_promise(&self, ctx: &Ctx<'_>, promise: &Promise<'_>) -> Result<Vec<u8>, String> {
        // Note: do NOT call Runtime methods that lock the runtime RefCell here
        // (e.g. runtime.is_job_pending()) — context.with already holds that
        // borrow. Use cached JS Functions and ctx.drain_jobs only.
        let tick_fn: Function = ctx
            .globals()
            .get("__tickTimers")
            .map_err(|e| format_rquickjs_error(ctx, e))?;
        let next_delay_fn: Function = ctx
            .globals()
            .get("__nextTimerDelay")
            .map_err(|e| format_rquickjs_error(ctx, e))?;

        let mut idle_rounds = 0u32;
        loop {
            if let Some(result) = promise.result::<Value>() {
                let value = result.map_err(|e| format_rquickjs_error(ctx, e))?;
                return value_bytes(&value).map_err(|e| format_rquickjs_error(ctx, e));
            }

            drain_jobs_nonfatal(ctx);

            // Run due macrotask timers registered by setTimeout/setImmediate.
            if let Err(e) = tick_fn.call::<(), ()>(()) {
                let msg = format_rquickjs_error(ctx, e);
                eprintln!("Warning: timer callback failed: {msg}");
            }
            drain_jobs_nonfatal(ctx);

            if let Some(result) = promise.result::<Value>() {
                let value = result.map_err(|e| format_rquickjs_error(ctx, e))?;
                return value_bytes(&value).map_err(|e| format_rquickjs_error(ctx, e));
            }

            let next_delay: Option<f64> = next_delay_fn.call(()).unwrap_or(None);

            match next_delay {
                Some(d) if d <= 1.0 => {
                    // Work is already due (e.g. setImmediate chains): do not
                    // sleep at all, just yield the OS scheduler.
                    idle_rounds = 0;
                    thread::yield_now();
                }
                Some(d) => {
                    idle_rounds = 0;
                    let ms = (d.ceil() as u64).clamp(1, 5);
                    thread::sleep(Duration::from_millis(ms));
                }
                None => {
                    idle_rounds += 1;
                    if idle_rounds > 50 {
                        return Err(
                            "Internal conversion error: promise never settled and no work is pending"
                                .to_string(),
                        );
                    }
                    thread::sleep(Duration::from_micros(500));
                }
            }
        }
    }
}

fn drain_jobs_nonfatal(ctx: &Ctx<'_>) {
    // Bound each burst so we always return to timers promptly.
    for _ in 0..1000 {
        match ctx.drain_jobs() {
            Ok(()) => break,
            Err(job_err) => {
                if let Ok(val) = job_err.into_value(ctx) {
                    let msg = format_exception_value(ctx, &val);
                    eprintln!("Unhandled rejection in background job: {msg}");
                }
            }
        }
    }
}

fn value_bytes(val: &Value<'_>) -> rquickjs::Result<Vec<u8>> {
    if let Some(obj) = val.as_object() {
        if let Some(ta) = obj.as_typed_array::<u8>() {
            if let Some(raw) = ta.as_raw() {
                let slice: &[u8] = unsafe { raw.as_ref() };
                return Ok(slice.to_vec());
            }
            return Ok(Vec::new());
        }
        if let Some(ab) = obj.as_array_buffer() {
            if let Some(raw) = ab.as_raw() {
                let slice: &[u8] = unsafe { raw.as_ref() };
                return Ok(slice.to_vec());
            }
            return Ok(Vec::new());
        }
    }
    Err(Exception::throw_type(
        &val.ctx().clone(),
        "Expected Uint8Array or ArrayBuffer result",
    ))
}

fn throw_err(ctx: &Ctx<'_>, msg: impl Into<String>) -> rquickjs::Error {
    Exception::throw_message(&ctx.clone(), &msg.into())
}

fn value_to_bytes(value: &Value<'_>) -> rquickjs::Result<Vec<u8>> {
    value_bytes(value)
}

fn js_log(msg: String) {
    eprint!("{msg}");
    let _ = std::io::stderr().flush();
}

fn js_utf8_encode<'js>(ctx: Ctx<'js>, s: String) -> rquickjs::Result<ArrayBuffer<'js>> {
    ArrayBuffer::new_copy(ctx, s.as_bytes())
}

fn js_utf8_decode(val: Value<'_>) -> rquickjs::Result<String> {
    let bytes = value_to_bytes(&val)?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

fn js_decompress<'js>(
    ctx: Ctx<'js>,
    val: Value<'js>,
    format: String,
) -> rquickjs::Result<ArrayBuffer<'js>> {
    let input = value_to_bytes(&val)?;
    let mut out = Vec::with_capacity(input.len() * 4 + 1024);
    let res = match format.as_str() {
        "deflate" => flate2::read::ZlibDecoder::new(&input[..]).read_to_end(&mut out),
        "deflate-raw" => flate2::read::DeflateDecoder::new(&input[..]).read_to_end(&mut out),
        _ => flate2::read::GzDecoder::new(&input[..]).read_to_end(&mut out),
    };
    match res {
        Ok(_) => ArrayBuffer::new_copy(ctx, &out),
        Err(e) => Err(throw_err(&ctx, format!("Decompression failed: {e}"))),
    }
}

fn js_compress<'js>(
    ctx: Ctx<'js>,
    val: Value<'js>,
    level: i32,
    raw: bool,
) -> rquickjs::Result<ArrayBuffer<'js>> {
    js_compress_format(
        ctx,
        val,
        level,
        if raw {
            "deflate-raw".to_string()
        } else {
            "deflate".to_string()
        },
    )
}

fn js_compress_format<'js>(
    ctx: Ctx<'js>,
    val: Value<'js>,
    level: i32,
    format: String,
) -> rquickjs::Result<ArrayBuffer<'js>> {
    use std::io::Write as IoWrite;
    let input = value_to_bytes(&val)?;
    let lvl = if level < 0 {
        flate2::Compression::default()
    } else {
        flate2::Compression::new(level.clamp(0, 9) as u32)
    };
    let res: std::io::Result<Vec<u8>> = match format.as_str() {
        "deflate-raw" => {
            let mut enc = flate2::write::DeflateEncoder::new(Vec::new(), lvl);
            enc.write_all(&input).and_then(|_| enc.finish())
        }
        "gzip" => {
            let mut enc = flate2::write::GzEncoder::new(Vec::new(), lvl);
            enc.write_all(&input).and_then(|_| enc.finish())
        }
        _ => {
            let mut enc = flate2::write::ZlibEncoder::new(Vec::new(), lvl);
            enc.write_all(&input).and_then(|_| enc.finish())
        }
    };
    match res {
        Ok(out) => ArrayBuffer::new_copy(ctx, &out),
        Err(e) => Err(throw_err(&ctx, format!("Compression failed: {e}"))),
    }
}

fn js_file_exists(path: String) -> bool {
    std::path::Path::new(&path).exists()
}

fn js_read_file<'js>(ctx: Ctx<'js>, path: String) -> rquickjs::Result<ArrayBuffer<'js>> {
    match std::fs::read(&path) {
        Ok(bytes) => ArrayBuffer::new_copy(ctx, &bytes),
        Err(e) => Err(throw_err(
            &ctx,
            format!("Could not read file \"{path}\": {e}"),
        )),
    }
}

fn js_asset_exists(key: String) -> bool {
    ASSET_MAP.contains_key(key.as_str())
}

fn js_read_asset<'js>(ctx: Ctx<'js>, key: String) -> rquickjs::Result<Option<ArrayBuffer<'js>>> {
    match ASSET_MAP.get(key.as_str()) {
        Some(bytes) => Ok(Some(ArrayBuffer::new_copy(ctx, *bytes)?)),
        None => Ok(None),
    }
}

fn js_http_get<'js>(ctx: Ctx<'js>, url: String) -> rquickjs::Result<Object<'js>> {
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(60))
        .build();
    let (resp, status) = match agent.get(&url).call() {
        Ok(r) => {
            let s = r.status() as i32;
            (r, s)
        }
        Err(ureq::Error::Status(code, r)) => (r, code as i32),
        Err(e) => {
            return Err(throw_err(&ctx, format!("Fetch failed for {url}: {e}")));
        }
    };

    let headers = Object::new(ctx.clone())?;
    for name in resp.headers_names() {
        if let Some(val) = resp.header(&name) {
            let _ = headers.set(name.to_lowercase(), val.to_string());
        }
    }

    let mut buf = Vec::new();
    resp.into_reader()
        .take(512 * 1024 * 1024)
        .read_to_end(&mut buf)
        .map_err(|e| throw_err(&ctx, format!("Failed reading {url}: {e}")))?;

    let obj = Object::new(ctx.clone())?;
    obj.set("status", status)?;
    obj.set("data", ArrayBuffer::new_copy(ctx, &buf)?)?;
    obj.set("headers", headers)?;
    Ok(obj)
}

fn js_svg2png<'js>(ctx: Ctx<'js>, val: Value<'js>) -> rquickjs::Result<Object<'js>> {
    let svg_bytes = value_to_bytes(&val)?;
    let opt = resvg::usvg::Options::default();
    let resolvers = resvg::usvg::Resolvers::default();
    let tree = resvg::usvg::Tree::from_data(&svg_bytes, &opt, &resolvers)
        .map_err(|e| throw_err(&ctx, format!("Invalid SVG: {e}")))?;
    let size = tree.size().to_int_size();
    let w = size.width().max(1);
    let h = size.height().max(1);
    let mut pixmap = resvg::tiny_skia::Pixmap::new(w, h)
        .ok_or_else(|| throw_err(&ctx, "Cannot allocate SVG pixmap"))?;
    resvg::render(
        &tree,
        resvg::tiny_skia::Transform::default(),
        &mut pixmap.as_mut(),
    );
    let png = pixmap
        .encode_png()
        .map_err(|e| throw_err(&ctx, format!("PNG encoding failed: {e}")))?;
    let obj = Object::new(ctx.clone())?;
    obj.set("data", ArrayBuffer::new_copy(ctx, &png)?)?;
    obj.set("width", w as i64)?;
    obj.set("height", h as i64)?;
    Ok(obj)
}

fn setup_native_bindings<'js>(ctx: &Ctx<'js>) -> rquickjs::Result<()> {
    let native = Object::new(ctx.clone())?;
    native.set("log", Function::new(ctx.clone(), js_log)?)?;
    native.set("utf8Encode", Function::new(ctx.clone(), js_utf8_encode)?)?;
    native.set("utf8Decode", Function::new(ctx.clone(), js_utf8_decode)?)?;
    native.set("decompress", Function::new(ctx.clone(), js_decompress)?)?;
    native.set("compress", Function::new(ctx.clone(), js_compress)?)?;
    native.set(
        "compressFormat",
        Function::new(ctx.clone(), js_compress_format)?,
    )?;
    native.set("fileExists", Function::new(ctx.clone(), js_file_exists)?)?;
    native.set("readFile", Function::new(ctx.clone(), js_read_file)?)?;
    native.set("assetExists", Function::new(ctx.clone(), js_asset_exists)?)?;
    native.set("readAsset", Function::new(ctx.clone(), js_read_asset)?)?;
    native.set("httpGet", Function::new(ctx.clone(), js_http_get)?)?;
    native.set("svg2png", Function::new(ctx.clone(), js_svg2png)?)?;
    ctx.globals().set("__native", native)?;
    Ok(())
}

fn format_rquickjs_error(ctx: &Ctx<'_>, err: rquickjs::Error) -> String {
    if matches!(err, rquickjs::Error::Exception) {
        let val = ctx.catch();
        return format_exception_value(ctx, &val);
    }
    err.to_string()
}

fn format_exception_value(ctx: &Ctx<'_>, val: &Value<'_>) -> String {
    let debug = std::env::var_os("FIDUS_DEBUG").is_some();
    if let Some(obj) = val.as_object() {
        let msg: Option<String> = obj.get("message").ok();
        let stack: Option<String> = obj.get("stack").ok();
        if debug {
            if let Some(ref s) = stack {
                if !s.is_empty() {
                    return s.clone();
                }
            }
        }
        if let Some(m) = msg {
            if !m.is_empty() {
                return m;
            }
        }
        if let Some(s) = stack {
            if !s.is_empty() {
                return s;
            }
        }
    }
    if let Some(s) = val.as_string() {
        if let Ok(t) = s.to_string() {
            return t;
        }
    }
    let _ = ctx;
    "JavaScript execution error".to_string()
}
