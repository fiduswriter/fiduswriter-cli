use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

fn main() {
    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let out_dir = PathBuf::from(env::var("OUT_DIR").unwrap());

    for f in [
        "scripts/bundle.mjs",
        "js/bootstrap.js",
        "js/prelude.js",
        "js/entry.js",
        "js/fidus-reader.js",
        "js/fidus-book-reader.js",
        "js/importer-backend.js",
        "js/csl.js",
        "js/templates.js",
        "js/default-template.js",
        "js/svg.js",
        "js/pako-native.js",
        "templates/Classic.docx",
        "templates/Free.odt",
    ] {
        println!("cargo:rerun-if-changed={}", manifest_dir.join(f).display());
    }
    for key in [
        "FIDUSWRITER_DOCUMENT_TS_DIR",
        "FIDUSWRITER_BOOKS_TS_DIR",
        "FWTOOLKIT_DIR",
        "FIDUS_PREBUILT_BUNDLE",
    ] {
        println!("cargo:rerun-if-env-changed={key}");
    }

    let doc_dir = env::var("FIDUSWRITER_DOCUMENT_TS_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| manifest_dir.join("../fiduswriter-document-ts"));

    // Re-bundle automatically when any sibling TypeScript source changes.
    let books_dir = env::var("FIDUSWRITER_BOOKS_TS_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| manifest_dir.join("../fiduswriter-books-ts"));
    let fwtoolkit_dir = env::var("FWTOOLKIT_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| manifest_dir.join("../fwtoolkit"));
    for src_dir in [
        doc_dir.join("src"),
        books_dir.join("src"),
        fwtoolkit_dir.join("src"),
    ] {
        if src_dir.exists() {
            println!("cargo:rerun-if-changed={}", src_dir.display());
        }
    }

    // Extract FW_DOCUMENT_VERSION directly from fiduswriter-document-ts so the
    // native `info` command reports the exact schema version. When building a
    // packaged crate (for example from crates.io), the sibling checkout is not
    // present, so fall back to the version captured at packaging time.
    const FW_DOCUMENT_VERSION_FALLBACK: &str = "3.7";
    let schema_file = doc_dir.join("src/schema/index.ts");
    let fw_version = if schema_file.is_file() {
        println!(
            "cargo:rerun-if-changed={}",
            schema_file
                .canonicalize()
                .unwrap_or(schema_file.clone())
                .display()
        );
        let schema_src = fs::read_to_string(&schema_file).unwrap_or_else(|e| {
            panic!(
                "Cannot read {} to determine FW_DOCUMENT_VERSION: {}. \
                 Set FIDUSWRITER_DOCUMENT_TS_DIR to point to a fiduswriter-document-ts checkout.",
                schema_file.display(),
                e
            )
        });
        let marker = "FW_DOCUMENT_VERSION = \"";
        let pos = schema_src
            .find(marker)
            .expect("FW_DOCUMENT_VERSION assignment not found in schema/index.ts")
            + marker.len();
        let end = schema_src[pos..]
            .find('"')
            .expect("unterminated FW_DOCUMENT_VERSION string")
            + pos;
        schema_src[pos..end].to_string()
    } else {
        FW_DOCUMENT_VERSION_FALLBACK.to_string()
    };
    println!("cargo:rustc-env=FW_DOCUMENT_VERSION={fw_version}");

    // Build (or reuse) the embedded JS bridge bundle. A published crate ships
    // a prebuilt bundle under `prebuilt/bundle`; local checkouts can rebuild
    // directly from sibling TypeScript sources when Node.js is available.
    let prebuilt_env = env::var("FIDUS_PREBUILT_BUNDLE").ok().map(PathBuf::from);
    let packaged_prebuilt = manifest_dir.join("prebuilt/bundle");
    let sources_available = doc_dir.join("src").is_dir()
        && books_dir.join("src").is_dir()
        && fwtoolkit_dir.join("src").is_dir();
    let node_available = Command::new("node")
        .arg("--version")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map(|s| s.success())
        .unwrap_or(false);
    let prebuilt_dir = if let Some(dir) = prebuilt_env {
        Some(dir)
    } else if !sources_available || !node_available {
        if packaged_prebuilt.join("bridge.js").is_file() {
            Some(packaged_prebuilt.clone())
        } else {
            None
        }
    } else {
        None
    };
    if let Some(prebuilt_dir) = &prebuilt_dir {
        println!(
            "cargo:rerun-if-changed={}",
            prebuilt_dir.join("bridge.js").display()
        );
        fs::copy(prebuilt_dir.join("bridge.js"), out_dir.join("bridge.js"))
            .expect("copy prebuilt bridge.js");
        copy_dir_all(&prebuilt_dir.join("assets"), &out_dir.join("assets"))
            .expect("copy prebuilt assets");
    } else if sources_available {
        let status = Command::new("node")
            .arg(manifest_dir.join("scripts/bundle.mjs"))
            .arg(&out_dir)
            .env("FIDUSWRITER_DOCUMENT_TS_DIR", &doc_dir)
            .current_dir(&manifest_dir)
            .status();
        match status {
            Ok(s) if s.success() => {}
            Ok(s) => panic!(
                "JavaScript bundle build failed with status {s}. \
                 Ensure Node.js is available AT BUILD TIME ONLY and run `pnpm install` in {} (or set FIDUS_PREBUILT_BUNDLE).",
                manifest_dir.display()
            ),
            Err(e) => panic!(
                "Failed to run `node` to compile fiduswriter-document-ts into the embedded bundle: {e}. \
                 Node.js is only needed during compilation; build with prebuilt assets via FIDUS_PREBUILT_BUNDLE \
                 if Node.js is not installed on the build machine."
            ),
        }
    } else {
        panic!(
            "No sibling TypeScript sources found and no prebuilt bundle available at {}. \
             Set FIDUSWRITER_DOCUMENT_TS_DIR/FIDUSWRITER_BOOKS_TS_DIR/FWTOOLKIT_DIR or FIDUS_PREBUILT_BUNDLE.",
            packaged_prebuilt.display()
        );
    }

    // Generate a static Rust table of embedded assets (include_bytes! directly
    // into .rodata so the binary has no runtime asset extraction overhead).
    let assets_dir = out_dir.join("assets");
    let mut entries = Vec::new();
    collect_files(&assets_dir, &assets_dir, &mut entries);
    entries.sort_by(|a, b| a.0.cmp(&b.0));

    let mut code = String::from(
        "pub static BRIDGE_JS: &[u8] = include_bytes!(concat!(env!(\"OUT_DIR\"), \"/bridge.js\"));\n\
         pub static EMBEDDED_ASSETS: &[(&str, &[u8])] = &[\n",
    );
    for (key, rel_path) in &entries {
        code.push_str(&format!(
            "    ({:?}, include_bytes!(concat!(env!(\"OUT_DIR\"), \"/assets/{}\"))),\n",
            key,
            rel_path.display().to_string().replace('\\', "/")
        ));
    }
    code.push_str("];\n");
    fs::write(out_dir.join("embedded_assets.rs"), code).unwrap();
}

fn collect_files(root: &Path, dir: &Path, out: &mut Vec<(String, PathBuf)>) {
    if !dir.exists() {
        return;
    }
    for entry in fs::read_dir(dir).unwrap() {
        let entry = entry.unwrap();
        let path = entry.path();
        if path.is_dir() {
            collect_files(root, &path, out);
        } else if path.is_file() {
            let rel = path.strip_prefix(root).unwrap().to_path_buf();
            let key = rel.to_string_lossy().replace('\\', "/");
            out.push((key, rel));
        }
    }
}

fn copy_dir_all(src: &Path, dst: &Path) -> std::io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let ty = entry.file_type()?;
        let target = dst.join(entry.file_name());
        if ty.is_dir() {
            copy_dir_all(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), target)?;
        }
    }
    Ok(())
}
