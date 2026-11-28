use std::fs;
use std::path::Path;

const ALLOWED_EXTENSIONS: [&str; 4] = ["txt", "md", "srt", "html"];

/// Writes a transcript export to a path the user picked in the Save dialog.
#[tauri::command]
pub fn write_text_export(path: String, content: String) -> Result<(), String> {
    write_export_file(Path::new(&path), &content)
}

pub(crate) fn write_export_file(path: &Path, content: &str) -> Result<(), String> {
    let extension = path
        .extension()
        .and_then(|value| value.to_str())
        .map(str::to_lowercase)
        .unwrap_or_default();

    if !ALLOWED_EXTENSIONS.contains(&extension.as_str()) {
        return Err("Exports must be saved as .txt, .md, .srt or .html".to_owned());
    }

    fs::write(path, content).map_err(|error| format!("Unable to save {}: {error}", path.display()))
}

#[cfg(test)]
#[path = "export_tests.rs"]
mod tests;
