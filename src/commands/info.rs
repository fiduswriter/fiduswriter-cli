use std::fs;
use std::io::{self, Read};
use zip::ZipArchive;

use crate::utils::display_path;

fn read_entry_string(archive: &mut ZipArchive<io::Cursor<Vec<u8>>>, name: &str) -> Option<String> {
    let mut f = archive.by_name(name).ok()?;
    let mut s = String::new();
    f.read_to_string(&mut s).ok()?;
    Some(s)
}

fn js_string_or(val: Option<&serde_json::Value>, default: &str) -> String {
    match val {
        Some(serde_json::Value::String(s)) if !s.is_empty() => s.clone(),
        _ => default.to_string(),
    }
}

fn json_count(val: &serde_json::Value) -> usize {
    match val {
        serde_json::Value::Object(map) => map.len(),
        serde_json::Value::Array(arr) => arr.len(),
        _ => 0,
    }
}

pub fn run_info(input: &str) {
    let resolved = crate::utils::resolve_path(input);
    let buffer = match fs::read(&resolved) {
        Ok(b) => b,
        Err(e) => {
            eprintln!("Could not read {}: {e}", display_path(&resolved));
            std::process::exit(1);
        }
    };

    let mut archive = match ZipArchive::new(io::Cursor::new(buffer)) {
        Ok(a) => a,
        Err(e) => {
            eprintln!("Not a valid ZIP archive: {e}");
            std::process::exit(1);
        }
    };

    let filetype_version = read_entry_string(&mut archive, "filetype-version");
    let mime_type = read_entry_string(&mut archive, "mimetype");

    let (Some(filetype_version), Some(mime_type)) = (filetype_version, mime_type) else {
        eprintln!("Not a valid Fidus Writer file");
        std::process::exit(1);
    };

    println!("File: {}", display_path(&resolved));
    println!("MIME Type: {}", mime_type.trim());
    println!("Format Version: {}", filetype_version.trim());
    println!(
        "Supported Version Range: 1.6 - {}",
        env!("FW_DOCUMENT_VERSION")
    );

    if let Some(document_text) = read_entry_string(&mut archive, "document.json") {
        match serde_json::from_str::<serde_json::Value>(&document_text) {
            Ok(doc) => {
                let title = js_string_or(
                    doc.get("content")
                        .and_then(|c| c.get(0))
                        .and_then(|p| p.get("content"))
                        .and_then(|c| c.get(0))
                        .and_then(|t| t.get("text")),
                    "Untitled",
                );
                println!("Title: {title}");

                let has_attrs = match doc.get("attrs") {
                    None | Some(serde_json::Value::Null) => false,
                    Some(serde_json::Value::Bool(b)) => *b,
                    Some(serde_json::Value::Number(n)) => n.as_f64() != Some(0.0),
                    Some(serde_json::Value::String(s)) => !s.is_empty(),
                    Some(serde_json::Value::Object(_)) | Some(serde_json::Value::Array(_)) => true,
                };
                if has_attrs {
                    let attrs = doc.get("attrs").unwrap();
                    println!(
                        "Language: {}",
                        js_string_or(attrs.get("language"), "unknown")
                    );
                    println!(
                        "Paper Size: {}",
                        js_string_or(attrs.get("papersize"), "unknown")
                    );
                    println!(
                        "Citation Style: {}",
                        js_string_or(attrs.get("citationstyle"), "unknown")
                    );
                    println!(
                        "Document Style: {}",
                        js_string_or(attrs.get("documentstyle"), "unknown")
                    );

                    let mut parts = Vec::new();
                    if let Some(content) = doc.get("content").and_then(|c| c.as_array()) {
                        for part in content {
                            match part.get("type").and_then(|t| t.as_str()) {
                                Some(s) => parts.push(s.to_string()),
                                None => parts.push(String::new()),
                            }
                        }
                    }
                    println!("Document Parts: {}", parts.join(", "));
                }
            }
            Err(_) => println!("Document: (could not parse document.json)"),
        }
    }

    if let Some(images_text) = read_entry_string(&mut archive, "images.json") {
        match serde_json::from_str::<serde_json::Value>(&images_text) {
            Ok(images) => println!("Images: {}", json_count(&images)),
            Err(_) => println!("Images: (could not parse images.json)"),
        }
    }

    if let Some(bib_text) = read_entry_string(&mut archive, "bibliography.json") {
        match serde_json::from_str::<serde_json::Value>(&bib_text) {
            Ok(bib) => println!("Bibliography Entries: {}", json_count(&bib)),
            Err(_) => println!("Bibliography: (could not parse bibliography.json)"),
        }
    }

    println!("\nFiles in archive:");
    for i in 0..archive.len() {
        if let Ok(entry) = archive.by_index(i) {
            println!("  {}", entry.name());
        }
    }
}
