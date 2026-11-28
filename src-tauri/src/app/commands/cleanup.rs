use std::path::PathBuf;

use tauri::Manager;

use crate::ai::provider_endpoint;
use crate::cloud::cleanup::cleanup_transcript;
use crate::domain::types::*;

use super::pipeline::emit_snapshot_update;

/// Cleans the transcript of one recording with the AI provider from Settings.
/// The raw transcript is never modified; the result is stored beside it.
#[tauri::command]
pub async fn cleanup_recording_transcript(
    app: tauri::AppHandle,
    input: RecordingContentInput,
) -> Result<usize, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<ActavocesState>();
        let (artifact_directory, chat, context) = {
            let repository = state.repository()?;
            let chat = provider_endpoint(&repository)?;
            let settings = repository.settings().map_err(|error| error.to_string())?;
            let recording = repository
                .recording_by_id(&input.recording_id)
                .map_err(|error| error.to_string())?
                .ok_or_else(|| format!("Recording {} was not found", input.recording_id))?;

            (
                PathBuf::from(recording.artifact_directory),
                chat,
                settings.transcription_context,
            )
        };
        let changed = cleanup_transcript(&chat, &artifact_directory, &context)?;
        let mut repository = state.repository()?;
        let _ = crate::search::reindex_recording(&mut repository, &input.recording_id);
        let snapshot = repository.snapshot().map_err(|error| error.to_string())?;

        emit_snapshot_update(&app, &snapshot);

        Ok(changed)
    })
    .await
    .map_err(|error| format!("Transcript clean-up task failed: {error}"))?
}
