use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::artifacts::mixed_audio_path;
use crate::domain::types::*;
use crate::highlights::{clean_note, elapsed_seconds, is_clip_path, write_clip};
use crate::storage::repository::{AppRepository, Highlight};
use crate::utils::unix_timestamp;

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddHighlightInput {
    pub recording_id: String,
    pub seconds: f64,
    pub note: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HighlightNoteInput {
    pub id: i64,
    pub note: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClipInput {
    pub recording_id: String,
    pub start_seconds: f64,
    pub end_seconds: f64,
    pub path: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct HighlightAdded {
    recording_id: String,
    seconds: f64,
}

/// Marks the current moment of the active recording.
pub(crate) fn mark_active_highlight(repository: &mut AppRepository) -> Result<Highlight, String> {
    let recording = repository
        .active_recording()
        .map_err(|error| error.to_string())?
        .ok_or_else(|| "No recording is active".to_owned())?;
    let seconds = elapsed_seconds(&recording.started_at, unix_timestamp());

    repository
        .add_highlight(&recording.id, seconds, "")
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn mark_highlight(
    app: tauri::AppHandle,
    state: tauri::State<'_, TapewiseState>,
) -> Result<Highlight, String> {
    let mut repository = state.repository()?;
    let highlight = mark_active_highlight(&mut repository)?;

    let _ = app.emit(
        "highlight-added",
        HighlightAdded {
            recording_id: highlight.recording_id.clone(),
            seconds: highlight.seconds,
        },
    );

    Ok(highlight)
}

#[tauri::command]
pub fn add_highlight(
    input: AddHighlightInput,
    state: tauri::State<'_, TapewiseState>,
) -> Result<Vec<Highlight>, String> {
    let mut repository = state.repository()?;

    repository
        .add_highlight(
            &input.recording_id,
            input.seconds.max(0.0),
            &clean_note(&input.note),
        )
        .map_err(|error| error.to_string())?;

    repository
        .highlights(&input.recording_id)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_highlights(
    recording_id: String,
    state: tauri::State<'_, TapewiseState>,
) -> Result<Vec<Highlight>, String> {
    let repository = state.repository()?;

    repository
        .highlights(&recording_id)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn update_highlight_note(
    recording_id: String,
    input: HighlightNoteInput,
    state: tauri::State<'_, TapewiseState>,
) -> Result<Vec<Highlight>, String> {
    let mut repository = state.repository()?;

    repository
        .update_highlight_note(input.id, &clean_note(&input.note))
        .map_err(|error| error.to_string())?;

    repository
        .highlights(&recording_id)
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn delete_highlight(
    recording_id: String,
    highlight_id: i64,
    state: tauri::State<'_, TapewiseState>,
) -> Result<Vec<Highlight>, String> {
    let mut repository = state.repository()?;

    repository
        .delete_highlight(highlight_id)
        .map_err(|error| error.to_string())?;

    repository
        .highlights(&recording_id)
        .map_err(|error| error.to_string())
}

/// Saves part of a recording's audio as a .wav file the user picked.
#[tauri::command]
pub async fn export_audio_clip(app: tauri::AppHandle, input: ClipInput) -> Result<f64, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let destination = PathBuf::from(&input.path);

        if !is_clip_path(&destination) {
            return Err("Clips are saved as .wav files".to_owned());
        }

        let state = app.state::<TapewiseState>();
        let directory = {
            let repository = state.repository()?;

            repository
                .recording_by_id(&input.recording_id)
                .map_err(|error| error.to_string())?
                .ok_or_else(|| format!("Recording {} was not found", input.recording_id))?
                .artifact_directory
        };

        write_clip(
            &mixed_audio_path(&PathBuf::from(directory)),
            input.start_seconds,
            input.end_seconds,
            &destination,
        )
    })
    .await
    .map_err(|error| format!("Clip export failed: {error}"))?
}

/// The highlight hotkey is only claimed while a recording is running.
/// An empty `hotkey` disables the shortcut.
pub fn sync_highlight_hotkey(app: &tauri::AppHandle, recording: bool, hotkey: &str) {
    let state = app.state::<TapewiseState>();
    let shortcuts = app.global_shortcut();
    let previous = state
        .highlight_hotkey
        .lock()
        .map(|guard| guard.clone())
        .unwrap_or_default();

    if !previous.is_empty() {
        let _ = shortcuts.unregister(previous.as_str());
    }

    let trimmed = hotkey.trim();

    if !recording || trimmed.is_empty() {
        if let Ok(mut guard) = state.highlight_hotkey.lock() {
            *guard = String::new();
        }

        return;
    }

    let registration = shortcuts.on_shortcut(trimmed, |app, _shortcut, event| {
        if event.state != ShortcutState::Pressed {
            return;
        }

        let app = app.clone();

        tauri::async_runtime::spawn_blocking(move || {
            let state = app.state::<TapewiseState>();

            let _ = mark_highlight(app.clone(), state);
        });
    });

    let registered = registration.is_ok();

    if registered {
        let mut guard = state
            .highlight_hotkey
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        *guard = trimmed.to_owned();
    }
}
