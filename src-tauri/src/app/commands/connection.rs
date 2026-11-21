use serde::Deserialize;
use tauri::Manager;

use crate::cloud::check::{check_connection, check_transcription_connection, ConnectionCheck};
use crate::domain::types::ActavocesState;

#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ConnectionTarget {
    Transcription,
    Llm,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionCheckInput {
    pub target: ConnectionTarget,
    pub base_url: String,
    pub model: String,
    /// Empty means "use the key already saved for this target".
    pub api_key: String,
}

#[tauri::command]
pub async fn check_cloud_connection(
    app: tauri::AppHandle,
    input: ConnectionCheckInput,
) -> Result<ConnectionCheck, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let api_key = match input.api_key.trim() {
            "" => saved_api_key(&app, input.target)?,
            typed => typed.to_owned(),
        };

        Ok(match input.target {
            ConnectionTarget::Transcription => {
                check_transcription_connection(&input.base_url, &api_key)
            }
            ConnectionTarget::Llm => check_connection(&input.base_url, &input.model, &api_key),
        })
    })
    .await
    .map_err(|error| format!("Connection check task failed: {error}"))?
}

fn saved_api_key(app: &tauri::AppHandle, target: ConnectionTarget) -> Result<String, String> {
    let state = app.state::<ActavocesState>();
    let repository = state.repository()?;
    let key = match target {
        ConnectionTarget::Transcription => repository.read_transcription_cloud_api_key(),
        ConnectionTarget::Llm => repository.read_summary_provider_api_key(),
    }
    .map_err(|error| error.to_string())?;

    Ok(key.unwrap_or_default())
}
