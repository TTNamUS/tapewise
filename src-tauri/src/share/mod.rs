#[cfg(test)]
mod tests;

use std::fs::File;
use std::io::Write;
use std::path::Path;

use serde::Deserialize;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

pub(crate) const MAX_FILES: usize = 12;
pub(crate) const AUDIO_FILE_NAME: &str = "audio.wav";
const NAME_LIMIT: usize = 100;

#[derive(Clone, Debug, Deserialize)]
pub struct BundleFile {
    pub(crate) name: String,
    pub(crate) content: String,
}

/// Plain file names only: no folders, no hidden files, no odd characters.
pub(crate) fn valid_file_name(name: &str) -> bool {
    !name.is_empty()
        && name.chars().count() <= NAME_LIMIT
        && !name.starts_with('.')
        && name
            .chars()
            .all(|character| character.is_alphanumeric() || " ._-()".contains(character))
}

pub(crate) fn is_zip_path(path: &Path) -> bool {
    path.extension()
        .and_then(|value| value.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("zip"))
}

/// Writes the files (and optionally the recording audio as audio.wav) into a zip.
/// Returns how many files went in.
pub(crate) fn write_bundle(
    destination: &Path,
    files: &[BundleFile],
    audio: Option<&Path>,
) -> Result<usize, String> {
    if !is_zip_path(destination) {
        return Err("Bundles are saved as .zip files".to_owned());
    }

    if files.is_empty() || files.len() > MAX_FILES {
        return Err(format!("A bundle holds 1 to {MAX_FILES} files"));
    }

    for (index, file) in files.iter().enumerate() {
        if !valid_file_name(&file.name) || file.name == AUDIO_FILE_NAME {
            return Err(format!("\"{}\" is not a valid file name", file.name));
        }

        if files[..index]
            .iter()
            .any(|earlier| earlier.name == file.name)
        {
            return Err(format!("\"{}\" appears twice", file.name));
        }
    }

    let archive = File::create(destination)
        .map_err(|error| format!("Unable to create {}: {error}", destination.display()))?;
    let mut zip = ZipWriter::new(archive);
    let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

    for file in files {
        zip.start_file(&file.name, options)
            .map_err(|error| error.to_string())?;
        zip.write_all(file.content.as_bytes())
            .map_err(|error| error.to_string())?;
    }

    let mut count = files.len();

    if let Some(audio) = audio {
        let mut source = File::open(audio)
            .map_err(|error| format!("Unable to read the recording audio: {error}"))?;

        zip.start_file(AUDIO_FILE_NAME, options)
            .map_err(|error| error.to_string())?;
        std::io::copy(&mut source, &mut zip).map_err(|error| error.to_string())?;
        count += 1;
    }

    zip.finish().map_err(|error| error.to_string())?;

    Ok(count)
}
