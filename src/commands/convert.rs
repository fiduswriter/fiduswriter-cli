use std::fs;
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};

use serde_json::json;
use zip::ZipArchive;

use crate::engine::JsEngine;
use crate::utils::{display_path, extname_lower, resolve_path};

pub const FORMATS: [&str; 11] = [
    "fidus", "docx", "odt", "latex", "html", "epub", "jats", "pandoc", "tei", "markdown", "typst",
];

pub fn detect_format(file_path: &str) -> Option<&'static str> {
    match extname_lower(file_path).as_str() {
        ".fidus" => Some("fidus"),
        ".docx" => Some("docx"),
        ".odt" => Some("odt"),
        ".epub" => Some("epub"),
        ".tex" => Some("latex"),
        ".json" => Some("pandoc"),
        ".zip" => {
            if file_path.ends_with(".latex.zip") {
                Some("latex")
            } else if file_path.ends_with(".html.zip") {
                Some("html")
            } else if file_path.ends_with(".jats.zip") {
                Some("jats")
            } else if file_path.ends_with(".pandoc.json.zip") {
                Some("pandoc")
            } else if file_path.ends_with(".tei.xml.zip") {
                Some("tei")
            } else if file_path.ends_with(".md.zip") {
                Some("markdown")
            } else if file_path.ends_with(".typ.zip") {
                Some("typst")
            } else {
                None
            }
        }
        ".html" | ".htm" => Some("html"),
        ".md" => Some("markdown"),
        _ => None,
    }
}

pub struct ConvertArgs<'a> {
    pub input: &'a str,
    pub output: &'a str,
    pub from: Option<String>,
    pub to: Option<String>,
    pub style: Option<String>,
    pub docx_template: Option<String>,
    pub odt_template: Option<String>,
    pub jats_type: Option<String>,
    pub math_output: Option<String>,
    pub tracked_changes: Option<String>,
}

fn fail(msg: &str) -> ! {
    eprintln!("{msg}");
    std::process::exit(1)
}

pub fn write_output_file(path: &Path, bytes: &[u8]) {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            if let Err(e) = fs::create_dir_all(parent) {
                fail(&format!(
                    "Could not create output directory {}: {e}",
                    parent.display()
                ));
            }
        }
    }
    if let Err(e) = fs::write(path, bytes) {
        fail(&format!("Could not write {}: {e}", path.display()));
    }
}

fn extract_pandoc_json(zip_bytes: &[u8]) -> Result<Vec<u8>, String> {
    let cursor = io::Cursor::new(zip_bytes);
    let mut archive = ZipArchive::new(cursor)
        .map_err(|e| format!("Could not read Pandoc output archive: {e}"))?;
    let mut entry = archive
        .by_name("document.json")
        .map_err(|_| "Pandoc output is missing document.json".to_string())?;
    let mut out = Vec::with_capacity(entry.size() as usize);
    entry
        .read_to_end(&mut out)
        .map_err(|e| format!("Failed reading document.json: {e}"))?;
    Ok(out)
}

pub fn run_convert(args: ConvertArgs<'_>) {
    let input_is_stdin = args.input == "-";
    let output_is_stdout = args.output == "-";

    let abs_input = if input_is_stdin {
        None
    } else {
        Some(resolve_path(args.input))
    };
    let abs_output = if output_is_stdout {
        None
    } else {
        Some(resolve_path(args.output))
    };

    let from_format = match &args.from {
        Some(f) => Some(f.clone()),
        None => abs_input
            .as_ref()
            .and_then(|p| detect_format(&display_path(p)).map(|s| s.to_string())),
    };
    let to_format = match &args.to {
        Some(t) => Some(t.clone()),
        None => abs_output
            .as_ref()
            .and_then(|p| detect_format(&display_path(p)).map(|s| s.to_string())),
    };

    let formats_joined = FORMATS.join(", ");
    let from_format = match from_format {
        Some(f) if FORMATS.contains(&f.as_str()) => f,
        _ => fail(&format!(
            "Could not determine input format. Use --from to specify: {formats_joined}"
        )),
    };
    let to_format = match to_format {
        Some(t) if FORMATS.contains(&t.as_str()) => t,
        _ => fail(&format!(
            "Could not determine output format. Use --to to specify: {formats_joined}"
        )),
    };

    let status = match (&abs_input, &abs_output) {
        (None, None) => {
            format!("Converting stdin ({from_format}) -> stdout ({to_format})")
        }
        (None, Some(out)) => format!(
            "Converting stdin ({from_format}) -> {} ({to_format})",
            display_path(out)
        ),
        (Some(inp), None) => format!(
            "Converting {} ({from_format}) -> stdout ({to_format})",
            display_path(inp)
        ),
        (Some(inp), Some(out)) => format!(
            "Converting {} ({from_format}) -> {} ({to_format})",
            display_path(inp),
            display_path(out)
        ),
    };

    if !output_is_stdout {
        eprintln!("{status}");
    }

    // Validate tracked-changes like fiduswriter-cli-ts. --math-output is only
    // consumed by HTML/EPUB export, where the JS bridge validates it.
    let math_output = args.math_output.as_deref().unwrap_or("mathml");
    let tracked_changes = args.tracked_changes.as_deref().unwrap_or("resolve");
    if tracked_changes != "resolve" && tracked_changes != "include" {
        fail(&format!(
            "Invalid --tracked-changes value \"{tracked_changes}\". Use \"resolve\" or \"include\"."
        ));
    }

    let mut input_bytes = Vec::new();
    if input_is_stdin {
        io::stdin()
            .lock()
            .read_to_end(&mut input_bytes)
            .unwrap_or_else(|e| fail(&format!("Failed reading stdin: {e}")));
    } else if let Some(ref p) = abs_input {
        input_bytes = fs::read(p)
            .unwrap_or_else(|e| fail(&format!("Could not read {}: {e}", display_path(p))));
    }

    let (js_input_path, js_input_dir) = match (&abs_input, input_is_stdin) {
        (Some(p), false) => (
            display_path(p),
            p.parent().map(display_path).unwrap_or_default(),
        ),
        _ => (String::new(), String::new()),
    };

    let options_json = json!({
        "style": args.style,
        "docxTemplate": args.docx_template,
        "odtTemplate": args.odt_template,
        "jatsType": args.jats_type.as_deref().unwrap_or("article"),
        "mathOutput": math_output,
        "trackedChanges": tracked_changes,
    })
    .to_string();

    let engine = JsEngine::new()
        .unwrap_or_else(|e| fail(&format!("Failed to initialize conversion engine: {e}")));

    let out_bytes = engine
        .convert_document(
            &input_bytes,
            &js_input_path,
            &js_input_dir,
            &from_format,
            &to_format,
            &options_json,
        )
        .unwrap_or_else(|e| fail(&e));

    if output_is_stdout {
        let to_write = if to_format == "pandoc" {
            extract_pandoc_json(&out_bytes).unwrap_or_else(|e| fail(&e))
        } else {
            out_bytes
        };
        let mut stdout = io::stdout().lock();
        stdout
            .write_all(&to_write)
            .and_then(|_| stdout.flush())
            .unwrap_or_else(|e| fail(&format!("Failed writing to stdout: {e}")));
    } else {
        let out_path: &PathBuf = abs_output.as_ref().unwrap();
        write_output_file(out_path, &out_bytes);
        println!("Output written to {}", display_path(out_path));
    }
}
