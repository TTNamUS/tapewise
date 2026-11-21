use tauri::Manager;

use crate::cloud::chat::ChatEndpoint;
use crate::cloud::followup::draft_followup;
use crate::domain::types::*;
use crate::summary_templates::{is_known_template, list_templates, SummaryTemplateInfo};

use super::pipeline::{emit_snapshot_update, spawn_pipeline_processing};

#[derive(Clone, Debug, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RerunWithTemplateInput {
    pub recording_id: String,
    pub template_id: String,
}

#[tauri::command]
pub fn list_summary_templates() -> Vec<SummaryTemplateInfo> {
    list_templates()
}

/// Re-runs the summary of one recording with a chosen template.
#[tauri::command]
pub fn rerun_summary_with_template(
    app: tauri::AppHandle,
    input: RerunWithTemplateInput,
    state: tauri::State<'_, ActavocesState>,
) -> Result<AppSnapshot, String> {
    if !is_known_template(&input.template_id) {
        return Err(format!("Unknown summary template {}", input.template_id));
    }

    let mut repository = state.repository()?;

    repository
        .set_summary_template(&input.recording_id, &input.template_id)
        .map_err(|error| error.to_string())?;
    repository
        .reset_summary_job(&input.recording_id)
        .map_err(|error| error.to_string())?;

    let snapshot = repository.snapshot().map_err(|error| error.to_string())?;

    emit_snapshot_update(&app, &snapshot);
    spawn_pipeline_processing(app);

    Ok(snapshot)
}

/// Drafts a follow-up email from the summary with the AI provider from Settings.
#[tauri::command]
pub async fn generate_followup_email(
    app: tauri::AppHandle,
    input: RecordingContentInput,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<ActavocesState>();
        let (directory, chat) = {
            let repository = state.repository()?;
            let settings = repository.settings().map_err(|error| error.to_string())?;

            if settings.provider_base_url.trim().is_empty()
                || settings.provider_model.trim().is_empty()
            {
                return Err("Set an AI provider URL and model in Settings > AI first".to_owned());
            }

            let recording = repository
                .recording_by_id(&input.recording_id)
                .map_err(|error| error.to_string())?
                .ok_or_else(|| format!("Recording {} was not found", input.recording_id))?;
            let api_key = repository
                .read_summary_provider_api_key()
                .map_err(|error| error.to_string())?
                .unwrap_or_default();

            (
                std::path::PathBuf::from(recording.artifact_directory),
                ChatEndpoint {
                    base_url: settings.provider_base_url,
                    model: settings.provider_model,
                    api_key,
                },
            )
        };

        draft_followup(&chat, &directory)
    })
    .await
    .map_err(|error| format!("Follow-up email task failed: {error}"))?
}
