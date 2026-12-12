use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::artifacts::meta_directory;
use crate::cloud::transcribe::{CloudTranscript, CloudTranscriptionConfig};

const CHECKPOINT_FILE: &str = "cloud-transcript-checkpoint.json";

/// Progress of a cloud transcription, saved after every uploaded chunk so a
/// dropped connection resumes at the failed chunk instead of starting over.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub(crate) struct Checkpoint {
    pub(crate) fingerprint: String,
    pub(crate) window_seconds: usize,
    pub(crate) next_sample: usize,
    pub(crate) transcript: CloudTranscript,
}

pub(crate) fn checkpoint_path(artifact_directory: &Path) -> PathBuf {
    meta_directory(artifact_directory).join(CHECKPOINT_FILE)
}

/// Identifies the work a checkpoint belongs to: different audio, model, language
/// or context prompt must not reuse it.
pub(crate) fn fingerprint(config: &CloudTranscriptionConfig, sample_count: usize) -> String {
    format!(
        "{sample_count}|{}|{}|{}",
        config.model.trim(),
        config.language.trim(),
        config.context.as_deref().unwrap_or_default()
    )
}

pub(crate) fn load(path: &Path, fingerprint: &str, sample_count: usize) -> Option<Checkpoint> {
    let content = fs::read_to_string(path).ok()?;
    let checkpoint: Checkpoint = serde_json::from_str(&content).ok()?;

    (checkpoint.fingerprint == fingerprint && checkpoint.next_sample <= sample_count)
        .then_some(checkpoint)
}

pub(crate) fn save(path: &Path, checkpoint: &Checkpoint) -> Result<(), String> {
    let temporary = path.with_extension("json.tmp");
    let content = serde_json::to_vec(checkpoint).map_err(|error| error.to_string())?;

    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    fs::write(&temporary, content).map_err(|error| error.to_string())?;
    fs::rename(&temporary, path).map_err(|error| error.to_string())
}

pub(crate) fn clear(path: &Path) {
    let _ = fs::remove_file(path);
}
