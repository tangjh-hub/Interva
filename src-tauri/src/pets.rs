use std::{
    fs,
    path::{Path, PathBuf},
    time::UNIX_EPOCH,
};

fn root() -> Option<PathBuf> {
    let base = std::env::var_os("CODEX_HOME")
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
        .or_else(|| std::env::var_os("HOME").map(|p| PathBuf::from(p).join(".codex")))?;
    base.join("pets").canonicalize().ok()
}
fn regular(file: &Path, max: u64) -> Option<fs::Metadata> {
    let m = file.symlink_metadata().ok()?;
    (m.is_file() && m.len() <= max).then_some(m)
}
fn valid(name: &str) -> bool {
    !name.is_empty()
        && !name.starts_with('.')
        && !name.contains(['/', '\\'])
        && !name.chars().any(char::is_control)
}
fn asset(root: &Path, id: &str, name: &str) -> Option<(PathBuf, fs::Metadata)> {
    if !valid(id) || !valid(name) || !matches!(name.rsplit('.').next()?, "webp" | "png") {
        return None;
    }
    let dir = root.join(id);
    if !dir.symlink_metadata().ok()?.is_dir() {
        return None;
    }
    regular(&dir.join("pet.json"), 65536)?;
    let file = dir.join(name);
    let meta = regular(&file, 16 * 1024 * 1024)?;
    Some((file, meta))
}
#[tauri::command]
pub fn pet_catalog() -> Vec<(String, String)> {
    let Some(entries) = root().and_then(|r| fs::read_dir(r).ok()) else {
        return vec![];
    };
    entries
        .flatten()
        .filter_map(|e| {
            let id = e.file_name().into_string().ok()?;
            if !valid(&id) || !e.file_type().ok()?.is_dir() {
                return None;
            }
            let path = e.path().join("pet.json");
            regular(&path, 65536)?;
            Some((id, fs::read_to_string(path).ok()?))
        })
        .take(128)
        .collect()
}
#[tauri::command]
pub fn pet_sheet(id: String, name: String, stamp: String) -> Result<tauri::ipc::Response, String> {
    let (file, meta) = root()
        .and_then(|r| asset(&r, &id, &name))
        .ok_or("找不到有效图集")?;
    let version = format!(
        "{}-{}",
        meta.len(),
        meta.modified()
            .ok()
            .and_then(|m| m.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_nanos())
            .unwrap_or_default()
    );
    if stamp == version {
        return Ok(tauri::ipc::Response::new(Vec::<u8>::new()));
    }
    let mut bytes = version.into_bytes();
    bytes.push(0);
    bytes.extend(fs::read(file).map_err(|_| "图集不可读")?);
    Ok(tauri::ipc::Response::new(bytes))
}
#[test]
fn rejects_paths() {
    for n in ["..", "/tmp", "a/b", "a\\b", ".secret", ""] {
        assert!(!valid(n))
    }
    assert!(valid("spritesheet.webp"))
}
