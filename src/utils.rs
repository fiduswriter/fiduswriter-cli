use std::env;
use std::path::{Component, Path, PathBuf};

/// Lexical equivalent of Node's `path.resolve(p)` (relative to current cwd).
pub fn resolve_path(p: &str) -> PathBuf {
    let input = Path::new(p);
    let base = if input.is_absolute() {
        PathBuf::new()
    } else {
        env::current_dir().unwrap_or_else(|_| PathBuf::from("/"))
    };
    let joined = base.join(input);
    let mut out = PathBuf::new();
    for comp in joined.components() {
        match comp {
            Component::CurDir => {}
            Component::ParentDir => {
                out.pop();
            }
            other => out.push(other.as_os_str()),
        }
    }
    if out.as_os_str().is_empty() {
        out.push("/");
    }
    out
}

pub fn display_path(p: &Path) -> String {
    p.to_string_lossy().into_owned()
}

/// Equivalent of Node's `path.extname(p).toLowerCase()`.
pub fn extname_lower(p: &str) -> String {
    match Path::new(p).extension() {
        Some(ext) => format!(".{}", ext.to_string_lossy().to_lowercase()),
        None => String::new(),
    }
}
