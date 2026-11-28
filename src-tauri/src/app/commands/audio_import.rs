use std::fs;
use std::path::PathBuf;

use tauri::Manager;

use crate::domain::types::*;
use crate::import::{decode_into, prepare_import, register_import};

use super::pipeline::{emit_snapshot_update, spawn_pipeline_processing};

/// Imports an existing audio/video file as a new recording and starts the pipeline.
/// Returns the new recording id.
#[tauri::command]
pub async fn import_audio_file(app: tauri::AppHandle, path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<ActavocesState>();
        let source = PathBuf::from(&path);
        let target = {
            let repository = state.repository()?;

            prepare_import(&repository, &source)?
        };
        let duration_seconds = match decode_into(&source, &target) {
            Ok(duration) => duration,
            Err(error) => {
                let _ = fs::remove_dir_all(&target.directory);

                return Err(error);
            }
        };
        let snapshot = {
            let mut repository = state.repository()?;

            register_import(&mut repository, &target, duration_seconds)?;
            repository.snapshot().map_err(|error| error.to_string())?
        };

        emit_snapshot_update(&app, &snapshot);
        spawn_pipeline_processing(app.clone());

        Ok(target.recording_id)
    })
    .await
    .map_err(|error| format!("Import task failed: {error}"))?
}
