use std::path::PathBuf;

use serde::Deserialize;
use tauri::{Emitter, Manager};

use crate::artifacts::mixed_audio_path;
use crate::domain::types::*;
use crate::share::{is_zip_path, write_bundle, BundleFile};
use crate::webhook::{completed_payload, post_json, test_payload, validated_url};

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BundleInput {
    pub recording_id: String,
    pub path: String,
    pub files: Vec<BundleFile>,
    pub include_audio: bool,
}

#[tauri::command]
pub fn get_webhook_url(state: tauri::State<'_, ActavocesState>) -> Result<String, String> {
    let repository = state.repository()?;

    repository.webhook_url().map_err(|error| error.to_string())
}

/// Saves the webhook URL (empty turns it off) and returns what was stored.
#[tauri::command]
pub fn save_webhook_url(
    url: String,
    state: tauri::State<'_, ActavocesState>,
) -> Result<String, String> {
    let url = validated_url(&url)?;
    let mut repository = state.repository()?;

    repository
        .set_webhook_url(&url)
        .map_err(|error| error.to_string())?;

    Ok(url)
}

/// Sends a small test message to a webhook URL; resolves with the HTTP status.
#[tauri::command]
pub async fn test_webhook(url: String) -> Result<u16, String> {
    let url = validated_url(&url)?;

    if url.is_empty() {
        return Err("Enter a webhook URL first".to_owned());
    }

    tauri::async_runtime::spawn_blocking(move || post_json(&url, &test_payload()))
        .await
        .map_err(|error| format!("Webhook test failed: {error}"))?
}

/// Sends one recording to the configured webhook right now.
#[tauri::command]
pub async fn send_recording_webhook(
    app: tauri::AppHandle,
    recording_id: String,
) -> Result<u16, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<ActavocesState>();
        let (url, payload) = {
            let repository = state.repository()?;
            let url = repository
                .webhook_url()
                .map_err(|error| error.to_string())?;

            if url.is_empty() {
                return Err("Set a webhook URL in Settings > System first".to_owned());
            }

            (url, completed_payload(&repository, &recording_id)?)
        };
        let status = post_json(&url, &payload)?;

        state
            .repository()?
            .mark_webhook_sent(&recording_id)
            .map_err(|error| error.to_string())?;

        Ok(status)
    })
    .await
    .map_err(|error| format!("Webhook task failed: {error}"))?
}

/// Called after the pipeline: notifies the webhook (once per recording) about
/// every recording that has just finished processing.
pub(crate) fn deliver_completed_webhooks(app: &tauri::AppHandle, recording_ids: &[String]) {
    let state = app.state::<ActavocesState>();

    for id in recording_ids {
        let prepared = state.repository().ok().and_then(|repository| {
            let url = repository
                .webhook_url()
                .ok()
                .filter(|url| !url.is_empty())?;

            match repository.webhook_sent(id).unwrap_or(true) {
                true => None,
                false => Some((url, completed_payload(&repository, id).ok()?)),
            }
        });
        let Some((url, payload)) = prepared else {
            continue;
        };

        match post_json(&url, &payload) {
            Ok(_) => {
                if let Ok(mut repository) = state.repository() {
                    let _ = repository.mark_webhook_sent(id);
                }
            }
            Err(error) => {
                let _ = app.emit("app-error", error);
            }
        }
    }
}

/// Writes a share bundle (zip) with the given text files and, optionally, the audio.
#[tauri::command]
pub async fn write_share_bundle(
    app: tauri::AppHandle,
    input: BundleInput,
) -> Result<usize, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let destination = PathBuf::from(&input.path);

        if !is_zip_path(&destination) {
            return Err("Bundles are saved as .zip files".to_owned());
        }

        let audio = match input.include_audio {
            true => {
                let state = app.state::<ActavocesState>();
                let repository = state.repository()?;
                let recording = repository
                    .recording_by_id(&input.recording_id)
                    .map_err(|error| error.to_string())?
                    .ok_or_else(|| format!("Recording {} was not found", input.recording_id))?;
                let path = mixed_audio_path(&PathBuf::from(recording.artifact_directory));

                match path.exists() {
                    true => Some(path),
                    false => return Err("This recording has no audio file".to_owned()),
                }
            }
            false => None,
        };

        write_bundle(&destination, &input.files, audio.as_deref())
    })
    .await
    .map_err(|error| format!("Bundle export failed: {error}"))?
}
