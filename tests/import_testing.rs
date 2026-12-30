use std::process::Command;

/// Smoke-test the bundled real-world corpus harness against the binary
/// built for this Cargo test run. Skips gracefully when optional external
/// tools (node/pandoc) are unavailable; the full suite is available via
/// `pnpm run test:import-testing:full`.
#[test]
fn import_testing_smoke_suite() {
    let has = |cmd: &str, arg: &str| {
        Command::new(cmd)
            .arg(arg)
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    };
    if !has("node", "--version") || !has("pandoc", "--version") {
        eprintln!("Skipping import-testing smoke suite: node or pandoc unavailable");
        return;
    }
    let manifest_dir = env!("CARGO_MANIFEST_DIR");
    let output = Command::new("node")
        .arg(format!("{manifest_dir}/tests/import-testing/scripts/run-tests.mjs"))
        .current_dir(manifest_dir)
        .env("FIDUSCONVERT_BIN", env!("CARGO_BIN_EXE_fidusconvert"))
        .output()
        .expect("run import-testing smoke suite");
    if !output.status.success() {
        panic!(
            "import-testing smoke suite failed:\nstdout:\n{}\nstderr:\n{}",
            String::from_utf8_lossy(&output.stdout),
            String::from_utf8_lossy(&output.stderr)
        );
    }
}
