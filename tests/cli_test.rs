use std::fs;
use std::io::{Cursor, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};
use std::sync::atomic::{AtomicUsize, Ordering};

use regex::Regex;
use zip::ZipArchive;

static COUNTER: AtomicUsize = AtomicUsize::new(0);

fn tmp_dir() -> PathBuf {
    let n = COUNTER.fetch_add(1, Ordering::SeqCst);
    let dir = std::env::temp_dir().join(format!(
        "fidus-rs-test-{}-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_millis(),
        n
    ));
    fs::create_dir_all(&dir).unwrap();
    dir
}

fn fixture(rel: &str) -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/fixtures")
        .join(rel)
}

fn template(name: &str) -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("templates")
        .join(name)
}

struct RunResult {
    code: i32,
    stdout: Vec<u8>,
    stderr: String,
}

fn run_with_env(args: &[&str], stdin: Option<&[u8]>, no_path: bool) -> RunResult {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_fidusconvert"));
    cmd.args(args);
    if no_path {
        // Prove the binary runs without Node.js (or anything else) on PATH.
        cmd.env("PATH", "/nonexistent-fidus-rs-path");
    }
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
    if stdin.is_some() {
        cmd.stdin(Stdio::piped());
    } else {
        cmd.stdin(Stdio::null());
    }
    let mut child = cmd.spawn().expect("spawn fidusconvert");
    if let Some(bytes) = stdin {
        child
            .stdin
            .take()
            .unwrap()
            .write_all(bytes)
            .expect("write stdin");
    }
    let out: Output = child.wait_with_output().expect("wait fidusconvert");
    RunResult {
        code: out.status.code().unwrap_or(-1),
        stdout: out.stdout,
        stderr: String::from_utf8_lossy(&out.stderr).into_owned(),
    }
}

fn run(args: &[&str]) -> RunResult {
    run_with_env(args, None, false)
}

fn assert_ok(r: &RunResult) {
    assert_eq!(
        r.code,
        0,
        "expected exit code 0, got {}\nstderr:\n{}\nstdout:\n{}",
        r.code,
        r.stderr,
        String::from_utf8_lossy(&r.stdout)
    );
}

fn open_zip(path: &Path) -> ZipArchive<Cursor<Vec<u8>>> {
    let bytes = fs::read(path).unwrap_or_else(|e| {
        panic!("failed to read zip {}: {e}", path.display());
    });
    ZipArchive::new(Cursor::new(bytes)).expect("valid zip archive")
}

fn zip_entry_bytes(path: &Path, entry: &str) -> Vec<u8> {
    let mut zip = open_zip(path);
    let mut f = zip
        .by_name(entry)
        .unwrap_or_else(|_| panic!("missing zip entry {entry} in {}", path.display()));
    let mut buf = Vec::new();
    f.read_to_end(&mut buf).unwrap();
    buf
}

fn zip_entry_text(path: &Path, entry: &str) -> String {
    String::from_utf8_lossy(&zip_entry_bytes(path, entry)).into_owned()
}

fn has_zip_entry(path: &Path, entry: &str) -> bool {
    open_zip(path).by_name(entry).is_ok()
}

fn assert_zip_matches(path: &Path, entry: &str, pattern: &str) {
    let text = zip_entry_text(path, entry);
    let re = Regex::new(pattern).unwrap();
    assert!(
        re.is_match(&text),
        "entry {entry} in {} did not match pattern {pattern}",
        path.display()
    );
}

fn pstr(p: &Path) -> &str {
    p.to_str().unwrap()
}

#[test]
fn version_and_help_and_unknown_format() {
    let v = run(&["--version"]);
    assert_ok(&v);
    let vs = String::from_utf8(v.stdout).unwrap();
    assert!(
        Regex::new(r"^\d+\.\d+\.\d+$").unwrap().is_match(vs.trim()),
        "{vs}"
    );

    let book_version = run(&["book", "--version"]);
    assert_ok(&book_version);
    let bvs = String::from_utf8(book_version.stdout).unwrap();
    assert!(
        Regex::new(r"^\d+\.\d+\.\d+$").unwrap().is_match(bvs.trim()),
        "{bvs}"
    );

    let h = run(&["--help"]);
    assert_ok(&h);
    let hs = String::from_utf8(h.stdout).unwrap();
    assert!(hs.contains("convert"));
    assert!(hs.contains("info"));
    assert!(hs.contains("book"));

    let bh = run(&["book", "--help"]);
    assert_ok(&bh);
    assert!(String::from_utf8(bh.stdout).unwrap().contains(".fidusbook"));

    let hs_lower = hs.to_lowercase();
    for flag in [
        "--from",
        "--to",
        "--style",
        "--docx-template",
        "--odt-template",
        "--jats-type",
        "--math-output",
        "--tracked-changes",
        "--version",
        "--help",
    ] {
        assert!(
            hs_lower.contains(flag),
            "top-level help should document {flag}:
{hs}"
        );
    }

    let tmp = tmp_dir();
    let out = tmp.join("out.docx");
    let bad = run(&[
        "--from",
        "unknown",
        pstr(&fixture("test-document.fidus")),
        pstr(&out),
    ]);
    assert_ne!(bad.code, 0);

    let no_args = run(&[]);
    assert_ne!(no_args.code, 0);
}

#[test]
fn runs_without_node_on_path() {
    let tmp = tmp_dir();
    let out = tmp.join("standalone.docx");
    let r = run_with_env(
        &[pstr(&fixture("test-document.fidus")), pstr(&out)],
        None,
        true,
    );
    assert_ok(&r);
    assert!(fs::metadata(&out).unwrap().len() > 1000);
    assert!(has_zip_entry(&out, "word/document.xml"));
}

#[test]
fn fidus_to_all_document_formats_and_content() {
    let tmp = tmp_dir();
    let src = fixture("test-document.fidus");
    let cases: &[(&str, &str, &str)] = &[
        ("docx", "docx", "word/document.xml"),
        ("odt", "odt", "content.xml"),
        ("latex", "latex.zip", "document.tex"),
        ("html", "html.zip", "document.html"),
        ("epub", "epub", "EPUB/document.xhtml"),
        ("jats", "jats.zip", "manuscript.xml"),
        ("pandoc", "pandoc.json.zip", "document.json"),
        ("tei", "tei.xml.zip", ""),
        ("markdown", "md.zip", "document.md"),
        ("typst", "typ.zip", "document.typ"),
        ("fidus", "fidus", "document.json"),
    ];
    for (fmt, ext, entry) in cases {
        let out = tmp.join(format!("out-{fmt}.{ext}"));
        let r = run(&[pstr(&src), pstr(&out)]);
        assert_ok(&r);
        if fmt == &"tei" {
            let mut z = open_zip(&out);
            let tei_names: Vec<String> = (0..z.len())
                .map(|i| z.by_index(i).unwrap().name().to_string())
                .filter(|n| n.ends_with(".tei.xml"))
                .collect();
            assert_eq!(tei_names.len(), 1, "expected one .tei.xml entry");
            let tei_xml = zip_entry_text(&out, &tei_names[0]);
            assert!(tei_xml.contains("<TEI"), "invalid TEI XML");
            continue;
        }
        assert!(
            has_zip_entry(&out, entry),
            "format {fmt}: expected entry {entry} in {}",
            out.display()
        );
        assert!(fs::metadata(&out).unwrap().len() > 100);

        if *fmt != "fidus" {
            let body = zip_entry_text(&out, entry);
            if *fmt == "pandoc"
                || *fmt == "markdown"
                || *fmt == "latex"
                || *fmt == "docx"
                || *fmt == "odt"
                || *fmt == "html"
                || *fmt == "jats"
                || *fmt == "epub"
            {
                assert!(
                    body.contains("Test Document") || body.contains("Introduction"),
                    "{fmt} output should contain document text"
                );
            }
        }
    }
}

#[test]
fn explicit_convert_subcommand_and_format_flags() {
    let tmp = tmp_dir();
    let src = fixture("test-document.fidus");
    let out1 = tmp.join("explicit.docx");
    assert_ok(&run(&[
        "convert",
        "--from",
        "fidus",
        "--to",
        "docx",
        pstr(&src),
        pstr(&out1),
    ]));
    assert!(has_zip_entry(&out1, "word/document.xml"));

    let out2 = tmp.join("custom.bin");
    assert_ok(&run(&[
        "--from",
        "fidus",
        "--to",
        "docx",
        pstr(&src),
        pstr(&out2),
    ]));
    assert!(has_zip_entry(&out2, "word/document.xml"));

    let out3 = tmp.join("jats-book.jats.zip");
    assert_ok(&run(&[
        "--jats-type",
        "book-part-wrapper",
        pstr(&src),
        pstr(&out3),
    ]));
    assert!(has_zip_entry(&out3, "manuscript.xml"));

    let out4 = tmp.join("custom-tpl.docx");
    assert_ok(&run(&[
        "--docx-template",
        pstr(&template("Classic.docx")),
        pstr(&src),
        pstr(&out4),
    ]));
    assert!(has_zip_entry(&out4, "word/document.xml"));

    let out5 = tmp.join("custom-tpl.odt");
    assert_ok(&run(&[
        "--odt-template",
        pstr(&template("Free.odt")),
        pstr(&src),
        pstr(&out5),
    ]));
    assert!(has_zip_entry(&out5, "content.xml"));
}

#[test]
fn image_document_exports_and_track_changes_math_options() {
    let tmp = tmp_dir();
    let img = fixture("doc-with-image.fidus");

    let docx = tmp.join("image.docx");
    assert_ok(&run(&[pstr(&img), pstr(&docx)]));
    assert!(has_zip_entry(&docx, "word/media/image-91.png"));

    let odt = tmp.join("image.odt");
    assert_ok(&run(&[pstr(&img), pstr(&odt)]));
    assert!(has_zip_entry(&odt, "Pictures/image-91.png"));

    let html = tmp.join("image.html.zip");
    assert_ok(&run(&[pstr(&img), pstr(&html)]));
    assert_zip_matches(&html, "document.html", r#"src="images/image-91\.png""#);

    let epub = tmp.join("image.epub");
    assert_ok(&run(&[pstr(&img), pstr(&epub)]));
    assert!(has_zip_entry(&epub, "EPUB/images/image-91.png"));

    // Tracked changes: default resolves; include keeps them.
    assert!(!Regex::new(r#"class="insertion""#)
        .unwrap()
        .is_match(&zip_entry_text(&html, "document.html")));
    let track_html = tmp.join("track.html.zip");
    assert_ok(&run(&[
        pstr(&img),
        pstr(&track_html),
        "--tracked-changes",
        "include",
    ]));
    assert_zip_matches(&track_html, "document.html", r#"class="insertion""#);

    let track_docx = tmp.join("track.docx");
    assert_ok(&run(&[
        pstr(&img),
        pstr(&track_docx),
        "--tracked-changes",
        "include",
    ]));
    assert_zip_matches(&track_docx, "word/document.xml", r"<w:ins[ >]");

    // Math output options.
    let svg_html = tmp.join("math-svg.html.zip");
    assert_ok(&run(&[pstr(&img), pstr(&svg_html), "--math-output", "svg"]));
    assert_zip_matches(&svg_html, "document.html", r"equation-svg");

    let invalid = run(&[
        pstr(&img),
        pstr(&tmp.join("bad.html.zip")),
        "--math-output",
        "bogus",
    ]);
    assert_ne!(invalid.code, 0);

    // Like fiduswriter-cli-ts, --math-output is only consumed by HTML/EPUB;
    // other formats ignore it rather than failing validation.
    let docx_math_ignored = tmp.join("math-ignored.docx");
    assert_ok(&run(&[
        pstr(&img),
        pstr(&docx_math_ignored),
        "--math-output",
        "bogus",
    ]));

    let invalid_track = run(&[
        pstr(&img),
        pstr(&tmp.join("bad2.html.zip")),
        "--tracked-changes",
        "bogus",
    ]);
    assert_ne!(invalid_track.code, 0);
}

#[test]
fn import_formats_and_roundtrips() {
    let tmp = tmp_dir();

    // Pandoc JSON -> fidus
    let pandoc_in = fixture("corpus/minimal.json");
    let fidus_from_pandoc = tmp.join("from-pandoc.fidus");
    assert_ok(&run(&[
        "--from",
        "pandoc",
        "--to",
        "fidus",
        pstr(&pandoc_in),
        pstr(&fidus_from_pandoc),
    ]));
    assert!(has_zip_entry(&fidus_from_pandoc, "document.json"));

    // Corpus import matrix: docx, odt, pandoc json, html -> fidus -> several exports.
    let import_cases: &[(&str, &str)] = &[
        ("docx", "corpus/structured.docx"),
        ("odt", "corpus/structured.odt"),
        ("pandoc", "corpus/structured.json"),
        ("html", "corpus/structured.html"),
    ];
    for (import_fmt, rel) in import_cases {
        let src = fixture(rel);
        let fidus_out = tmp.join(format!("matrix-{import_fmt}.fidus"));
        assert_ok(&run(&[
            "--from",
            import_fmt,
            "--to",
            "fidus",
            pstr(&src),
            pstr(&fidus_out),
        ]));
        assert!(has_zip_entry(&fidus_out, "document.json"));

        for (ext, entry) in [
            ("docx", "word/document.xml"),
            ("odt", "content.xml"),
            ("html.zip", "document.html"),
            ("epub", "EPUB/document.xhtml"),
            ("jats.zip", "manuscript.xml"),
            ("md.zip", "document.md"),
        ] {
            let target = tmp.join(format!("matrix-{import_fmt}-out.{ext}"));
            assert_ok(&run(&[pstr(&fidus_out), pstr(&target)]));
            assert!(
                has_zip_entry(&target, entry),
                "{import_fmt} -> {ext} missing {entry}"
            );
        }
    }

    // Roundtrip via zip html and loose html.
    let src = fixture("test-document.fidus");
    let html_zip = tmp.join("rt.html.zip");
    assert_ok(&run(&[pstr(&src), pstr(&html_zip)]));
    let loose_html = tmp.join("rt.html");
    fs::write(&loose_html, zip_entry_bytes(&html_zip, "document.html")).unwrap();
    let rt_fidus = tmp.join("rt-loose.fidus");
    assert_ok(&run(&[pstr(&loose_html), pstr(&rt_fidus)]));
    assert!(has_zip_entry(&rt_fidus, "document.json"));

    let rt_docx_in = tmp.join("rt.docx");
    assert_ok(&run(&[pstr(&src), pstr(&rt_docx_in)]));
    let rt_docx_fidus = tmp.join("rt-docx.fidus");
    assert_ok(&run(&[pstr(&rt_docx_in), pstr(&rt_docx_fidus)]));
    assert!(has_zip_entry(&rt_docx_fidus, "document.json"));
}

#[test]
fn stdin_stdout_piping() {
    let src = fixture("test-document.fidus");
    let docx_bytes = fs::read({
        let tmp = tmp_dir();
        let p = tmp.join("stdin-test.docx");
        assert_ok(&run(&[pstr(&src), pstr(&p)]));
        p
    })
    .unwrap();

    // docx on stdin -> docx on stdout (with no --from/--to failure case first)
    let no_from = run_with_env(&["-", "-"], Some(&docx_bytes), false);
    assert_ne!(no_from.code, 0);

    let to_stdout = run_with_env(
        &["--from", "docx", "--to", "docx", "-", "-"],
        Some(&docx_bytes),
        false,
    );
    assert_ok(&to_stdout);
    let mut z = ZipArchive::new(Cursor::new(to_stdout.stdout)).expect("stdout zip");
    assert!(z.by_name("word/document.xml").is_ok());

    // fidus on stdin -> pandoc raw JSON on stdout
    let fidus_bytes = fs::read(&src).unwrap();
    let pandoc_out = run_with_env(
        &["--from", "fidus", "--to", "pandoc", "-", "-"],
        Some(&fidus_bytes),
        true, // no PATH
    );
    assert_ok(&pandoc_out);
    let s = String::from_utf8(pandoc_out.stdout).expect("utf8 pandoc json");
    let v: serde_json::Value = serde_json::from_str(&s).expect("valid pandoc json on stdout");
    assert!(v.get("pandoc-api-version").is_some() || v.get("blocks").is_some());

    // pandoc JSON on stdin -> fidus file output
    let pandoc_json = fs::read(fixture("corpus/minimal.json")).unwrap();
    let tmp = tmp_dir();
    let out_fidus = tmp.join("stdin.fidus");
    let to_file = run_with_env(
        &["--from", "pandoc", "--to", "fidus", "-", pstr(&out_fidus)],
        Some(&pandoc_json),
        false,
    );
    assert_ok(&to_file);
    assert!(has_zip_entry(&out_fidus, "document.json"));

    // Pure stdout must not be polluted by status lines or console.log messages.
    assert!(s.trim_start().starts_with('{'));
    assert!(to_file.stderr.contains("Converting stdin (pandoc) ->"));
}

#[test]
fn info_command_and_citations_and_unknown_style() {
    let info = run(&["info", pstr(&fixture("test-document.fidus"))]);
    assert_ok(&info);
    let text = String::from_utf8(info.stdout).unwrap();
    assert!(text.contains("Test Document"), "{text}");
    assert!(text.contains("en-US"), "{text}");
    assert!(
        text.contains("Supported Version Range: 1.6 - 3.7"),
        "{text}"
    );
    assert!(text.contains("Files in archive:"));

    let bad_info = run(&["info", "/nonexistent-file.fidus"]);
    assert_ne!(bad_info.code, 0);

    let tmp = tmp_dir();
    let cit_docx = tmp.join("citations.docx");
    assert_ok(&run(&[
        pstr(&fixture("citations-document.fidus")),
        pstr(&cit_docx),
    ]));
    assert!(has_zip_entry(&cit_docx, "word/document.xml"));

    let md_zip = tmp.join("citations.md.zip");
    assert_ok(&run(&[
        pstr(&fixture("citations-document.fidus")),
        pstr(&md_zip),
    ]));
    assert!(has_zip_entry(&md_zip, "bibliography.bib"));
    assert!(Regex::new(r"\[@[^\]\s]+\]")
        .unwrap()
        .is_match(&zip_entry_text(&md_zip, "document.md")));

    // Unknown style in document falls back to default with a warning.
    let fallback = tmp.join("unknown-style.docx");
    let r = run(&[
        pstr(&fixture("unknown-style-document.fidus")),
        pstr(&fallback),
    ]);
    assert_ok(&r);
    assert!(
        r.stderr.contains("Falling back"),
        "stderr was: {}",
        r.stderr
    );
}

#[test]
fn nationalization_and_custom_styles() {
    let tmp = tmp_dir();
    let nat = fixture("nationalization.fidus");
    for (ext, entry) in [
        ("docx", "word/document.xml"),
        ("odt", "content.xml"),
        ("html.zip", "document.html"),
        ("jats.zip", "manuscript.xml"),
    ] {
        let out = tmp.join(format!("nat.{ext}"));
        assert_ok(&run(&[pstr(&nat), pstr(&out)]));
        assert!(has_zip_entry(&out, entry));
    }

    let styled = tmp.join("styled.docx");
    assert_ok(&run(&[
        "-s",
        "chicago-author-date",
        pstr(&fixture("citations-document.fidus")),
        pstr(&styled),
    ]));
    assert!(has_zip_entry(&styled, "word/document.xml"));
}

#[test]
fn book_exports_all_formats() {
    let tmp = tmp_dir();
    let book = fixture("book/minimal.fidusbook");

    // HTML book
    let html = tmp.join("book.html.zip");
    assert_ok(&run(&["book", pstr(&book), pstr(&html)]));
    assert!(has_zip_entry(&html, "index.html"));
    assert!(has_zip_entry(&html, "document-1.html"));
    assert!(has_zip_entry(&html, "document-2.html"));
    assert!(zip_entry_text(&html, "index.html").contains("CLI Sample Book"));
    assert!(zip_entry_text(&html, "document-1.html").contains("First Chapter"));

    // DOCX book (embedded default template and explicit template)
    let docx = tmp.join("book.docx");
    assert_ok(&run(&["book", pstr(&book), pstr(&docx)]));
    assert!(has_zip_entry(&docx, "word/document.xml"));
    assert_zip_matches(&docx, "word/document.xml", "First Chapter");
    assert_zip_matches(&docx, "word/document.xml", "Second Chapter");

    let docx_tpl = tmp.join("book-tpl.docx");
    assert_ok(&run(&[
        "book",
        "--docx-template",
        pstr(&template("Classic.docx")),
        pstr(&book),
        pstr(&docx_tpl),
    ]));
    assert!(has_zip_entry(&docx_tpl, "word/document.xml"));

    let odt_tpl = tmp.join("book-tpl.odt");
    assert_ok(&run(&[
        "book",
        "--odt-template",
        pstr(&template("Free.odt")),
        pstr(&book),
        pstr(&odt_tpl),
    ]));
    assert!(has_zip_entry(&odt_tpl, "content.xml"));

    // ODT book
    let odt = tmp.join("book.odt");
    assert_ok(&run(&["book", pstr(&book), pstr(&odt)]));
    assert!(has_zip_entry(&odt, "content.xml"));

    // EPUB book
    let epub = tmp.join("book.epub");
    assert_ok(&run(&["book", pstr(&book), pstr(&epub)]));
    assert!(has_zip_entry(&epub, "EPUB/document.opf"));

    // LaTeX book
    let latex = tmp.join("book.latex.zip");
    assert_ok(&run(&["book", pstr(&book), pstr(&latex)]));
    assert!(has_zip_entry(&latex, "book.tex"));
    assert!(has_zip_entry(&latex, "chapter-1.tex"));

    // JATS (BITS) book
    let jats = tmp.join("book.jats.zip");
    assert_ok(&run(&["book", pstr(&book), pstr(&jats)]));
    assert!(has_zip_entry(&jats, "manuscript.xml"));

    // Native .fidusbook re-export
    let native = tmp.join("book-copy.fidusbook");
    assert_ok(&run(&["book", pstr(&book), pstr(&native)]));
    assert!(has_zip_entry(&native, "book.json"));
    assert!(has_zip_entry(&native, "chapters/0/document.json"));
    assert!(has_zip_entry(&native, "chapters/1/document.json"));

    // Unsupported output format fails clearly.
    let bad = run(&["book", pstr(&book), pstr(&tmp.join("book.pdf"))]);
    assert_ne!(bad.code, 0);
    assert!(bad.stderr.contains("Could not determine output format"));
}
