#[cfg(test)]
mod tests;

use std::fs;
use std::io;
use std::path::Path;

use tauri::Manager;

/// Bundle identifier used before the app was renamed to Tapewise; its app data folder is moved
/// to the current one on start.
pub(crate) const LEGACY_IDENTIFIER: &str = "com.ezygang.actavoces";

const RENAMED_DATABASE_FILES: [(&str, &str); 4] = [
    ("actavoces.sqlite", "tapewise.sqlite"),
    ("actavoces.sqlite-wal", "tapewise.sqlite-wal"),
    ("actavoces.sqlite-shm", "tapewise.sqlite-shm"),
    ("actavoces.sqlite-journal", "tapewise.sqlite-journal"),
];
const RENAMED_LOG_FILES: [(&str, &str); 1] =
    [("actavoces-diagnostics.jsonl", "tapewise-diagnostics.jsonl")];

/// Moves `legacy` to `current`. When `current` already exists, entries that are missing there
/// are moved one by one and nothing is overwritten. Returns whether anything moved.
pub(crate) fn migrate_directory(legacy: &Path, current: &Path) -> io::Result<bool> {
    if !legacy.is_dir() {
        return Ok(false);
    }

    if !current.exists() {
        if let Some(parent) = current.parent() {
            fs::create_dir_all(parent)?;
        }

        fs::rename(legacy, current)?;

        return Ok(true);
    }

    let mut moved = false;

    for entry in fs::read_dir(legacy)? {
        let entry = entry?;
        let target = current.join(entry.file_name());

        if target.exists() {
            continue;
        }

        fs::rename(entry.path(), target)?;
        moved = true;
    }

    // Only succeeds once the old folder is empty.
    let _ = fs::remove_dir(legacy);

    Ok(moved)
}

/// Renames each `(old, new)` file in `directory`, never replacing a file that already exists.
pub(crate) fn rename_files(directory: &Path, names: &[(&str, &str)]) -> io::Result<bool> {
    let mut renamed = false;

    for (old, new) in names {
        let from = directory.join(old);
        let to = directory.join(new);

        if from.is_file() && !to.exists() {
            fs::rename(from, to)?;
            renamed = true;
        }
    }

    Ok(renamed)
}

/// Brings data written under the old identifier and file names over to the current ones.
/// Returns whether anything moved. Local (non-roaming) data such as an installed worker
/// runtime is not moved; it is installed on demand again.
pub(crate) fn migrate_app_data(app: &tauri::App) -> Result<bool, String> {
    let current = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Unable to resolve app data directory: {error}"))?;
    let base = app
        .path()
        .data_dir()
        .map_err(|error| format!("Unable to resolve data directory: {error}"))?;
    let failure = |error: io::Error| {
        format!(
            "Unable to move data from the previous version. Close any other Tapewise window (it may be in the tray) and restart. {error}"
        )
    };
    let moved_directory =
        migrate_directory(&base.join(LEGACY_IDENTIFIER), &current).map_err(failure)?;
    let moved_database = rename_files(&current, &RENAMED_DATABASE_FILES).map_err(failure)?;
    let moved_log = rename_files(&current.join("logs"), &RENAMED_LOG_FILES).map_err(failure)?;

    Ok(moved_directory || moved_database || moved_log)
}
