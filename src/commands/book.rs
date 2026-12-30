use std::fs;

use serde_json::json;

use crate::commands::convert::{write_output_file, ConvertArgs};
use crate::engine::JsEngine;
use crate::utils::{display_path, extname_lower, resolve_path};

const INPUT_FORMATS: [&str; 1] = ["fidusbook"];
const OUTPUT_FORMATS: [&str; 7] = ["fidusbook", "docx", "odt", "latex", "html", "epub", "jats"];

fn fail(msg: &str) -> ! {
    eprintln!("{msg}");
    std::process::exit(1)
}

fn detect_input_format(file_path: &str) -> Option<&'static str> {
    if extname_lower(file_path) == ".fidusbook" {
        Some("fidusbook")
    } else {
        None
    }
}

fn detect_output_format(file_path: &str) -> Option<&'static str> {
    let lower = file_path.to_lowercase();
    match extname_lower(&lower).as_str() {
        ".fidusbook" => Some("fidusbook"),
        ".docx" => Some("docx"),
        ".odt" => Some("odt"),
        ".epub" => Some("epub"),
        ".zip" => {
            if lower.ends_with(".latex.zip") {
                Some("latex")
            } else if lower.ends_with(".html.zip") {
                Some("html")
            } else if lower.ends_with(".jats.zip") || lower.ends_with(".bits.zip") {
                Some("jats")
            } else {
                None
            }
        }
        _ => None,
    }
}

pub fn run_book(args: ConvertArgs<'_>) {
    let abs_input = resolve_path(args.input);
    let abs_output = resolve_path(args.output);

    let from_format = args
        .from
        .clone()
        .or_else(|| detect_input_format(&display_path(&abs_input)).map(str::to_string));
    let to_format = args
        .to
        .clone()
        .or_else(|| detect_output_format(&display_path(&abs_output)).map(str::to_string));

    let from_format = match from_format {
        Some(f) if INPUT_FORMATS.contains(&f.as_str()) => f,
        _ => fail(&format!(
            "Could not determine input format. Use --from to specify: {}",
            INPUT_FORMATS.join(", ")
        )),
    };
    let to_format = match to_format {
        Some(t) if OUTPUT_FORMATS.contains(&t.as_str()) => t,
        _ => fail(&format!(
            "Could not determine output format. Use --to to specify: {}",
            OUTPUT_FORMATS.join(", ")
        )),
    };

    eprintln!(
        "Converting {} ({from_format}) -> {} ({to_format})",
        display_path(&abs_input),
        display_path(&abs_output)
    );

    let input_bytes = fs::read(&abs_input)
        .unwrap_or_else(|e| fail(&format!("Could not read {}: {e}", display_path(&abs_input))));

    let options_json = json!({
        "style": args.style,
        "docxTemplate": args.docx_template,
        "odtTemplate": args.odt_template,
        "jatsType": args.jats_type.as_deref().unwrap_or("book"),
    })
    .to_string();

    let engine = JsEngine::new()
        .unwrap_or_else(|e| fail(&format!("Failed to initialize conversion engine: {e}")));

    let out_bytes = engine
        .convert_book(&input_bytes, &to_format, &options_json)
        .unwrap_or_else(|e| fail(&e));

    write_output_file(&abs_output, &out_bytes);
    println!("Output written to {}", display_path(&abs_output));
}
