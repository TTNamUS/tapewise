use tauri::Manager;

use crate::ai::provider_endpoint;
use crate::cloud::extra_summary::{self, ExtraSummary};
use crate::cloud::followup::draft_followup;
use crate::domain::types::*;
use crate::summary_templates::placeholders::{context_for, fill_placeholders};
use crate::summary_templates::{
    is_known_template, list_templates, validated_template, SummaryTemplateInfo,
    SummaryTemplateInput,
};

use super::pipeline::{emit_snapshot_update, spawn_pipeline_processing};

#[derive(Clone, Debug, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RerunWithTemplateInput {
    pub recording_id: String,
    pub template_id: String,
}

#[tauri::command]
pub fn list_summary_templates(
    state: tauri::State<'_, TapewiseState>,
) -> Result<Vec<SummaryTemplateInfo>, String> {
    let repository = state.repository()?;
    let settings = repository.settings().map_err(|error| error.to_string())?;

    list_templates(&repository, &settings.summary_prompt)
}

#[tauri::command]
pub fn save_summary_template(
    input: SummaryTemplateInput,
    state: tauri::State<'_, TapewiseState>,
) -> Result<Vec<SummaryTemplateInfo>, String> {
    let template = validated_template(&input)?;
    let mut repository = state.repository()?;

    repository
        .upsert_custom_template(&template)
        .map_err(|error| error.to_string())?;

    let settings = repository.settings().map_err(|error| error.to_string())?;

    list_templates(&repository, &settings.summary_prompt)
}

#[tauri::command]
pub fn delete_summary_template(
    template_id: String,
    state: tauri::State<'_, TapewiseState>,
) -> Result<Vec<SummaryTemplateInfo>, String> {
    let mut repository = state.repository()?;

    repository
        .delete_custom_template(&template_id)
        .map_err(|error| error.to_string())?;

    let settings = repository.settings().map_err(|error| error.to_string())?;

    list_templates(&repository, &settings.summary_prompt)
}

/// Template used for new recordings that have no template of their own.
#[tauri::command]
pub fn set_default_summary_template(
    template_id: String,
    state: tauri::State<'_, TapewiseState>,
) -> Result<Vec<SummaryTemplateInfo>, String> {
    let mut repository = state.repository()?;

    if !is_known_template(&repository, &template_id)? {
        return Err(format!("Unknown summary template {template_id}"));
    }

    repository
        .set_default_template_id(&template_id)
        .map_err(|error| error.to_string())?;

    let settings = repository.settings().map_err(|error| error.to_string())?;

    list_templates(&repository, &settings.summary_prompt)
}

/// Re-runs the summary of one recording with a chosen template.
#[tauri::command]
pub fn rerun_summary_with_template(
    app: tauri::AppHandle,
    input: RerunWithTemplateInput,
    state: tauri::State<'_, TapewiseState>,
) -> Result<AppSnapshot, String> {
    let mut repository = state.repository()?;

    if !is_known_template(&repository, &input.template_id)? {
        return Err(format!("Unknown summary template {}", input.template_id));
    }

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
        let state = app.state::<TapewiseState>();
        let (directory, chat) = {
            let repository = state.repository()?;
            let chat = provider_endpoint(&repository)?;
            let recording = repository
                .recording_by_id(&input.recording_id)
                .map_err(|error| error.to_string())?
                .ok_or_else(|| format!("Recording {} was not found", input.recording_id))?;

            (std::path::PathBuf::from(recording.artifact_directory), chat)
        };
        draft_followup(&chat, &directory)
    })
    .await
    .map_err(|error| format!("Follow-up email task failed: {error}"))?
}

fn recording_directory(
    repository: &crate::storage::repository::AppRepository,
    recording_id: &str,
) -> Result<std::path::PathBuf, String> {
    let recording = repository
        .recording_by_id(recording_id)
        .map_err(|error| error.to_string())?
        .ok_or_else(|| format!("Recording {recording_id} was not found"))?;

    Ok(std::path::PathBuf::from(recording.artifact_directory))
}

/// The additional summaries of a recording, oldest first.
#[tauri::command]
pub fn list_extra_summaries(
    input: RecordingContentInput,
    state: tauri::State<'_, TapewiseState>,
) -> Result<Vec<ExtraSummary>, String> {
    let repository = state.repository()?;
    let directory = recording_directory(&repository, &input.recording_id)?;

    Ok(extra_summary::list(&directory))
}

/// Writes one more summary of a recording with the chosen template (replacing
/// an earlier one of the same template) and returns all of them.
#[tauri::command]
pub async fn generate_extra_summary(
    app: tauri::AppHandle,
    input: RerunWithTemplateInput,
) -> Result<Vec<ExtraSummary>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<TapewiseState>();
        let (directory, chat, template, prompt) = {
            let repository = state.repository()?;
            let settings = repository.settings().map_err(|error| error.to_string())?;
            let template = list_templates(&repository, &settings.summary_prompt)?
                .into_iter()
                .find(|item| item.id == input.template_id)
                .ok_or_else(|| format!("Unknown summary template {}", input.template_id))?;
            let recording = repository
                .recording_by_id(&input.recording_id)
                .map_err(|error| error.to_string())?
                .ok_or_else(|| format!("Recording {} was not found", input.recording_id))?;
            let prompt = fill_placeholders(&template.prompt, &context_for(&repository, &recording));

            (
                std::path::PathBuf::from(&recording.artifact_directory),
                provider_endpoint(&repository)?,
                template,
                prompt,
            )
        };

        extra_summary::generate(&chat, &directory, (&template.id, &template.name), &prompt)?;

        Ok(extra_summary::list(&directory))
    })
    .await
    .map_err(|error| format!("Summary task failed: {error}"))?
}

#[tauri::command]
pub fn delete_extra_summary(
    input: RerunWithTemplateInput,
    state: tauri::State<'_, TapewiseState>,
) -> Result<Vec<ExtraSummary>, String> {
    let repository = state.repository()?;
    let directory = recording_directory(&repository, &input.recording_id)?;

    extra_summary::delete(&directory, &input.template_id)?;

    Ok(extra_summary::list(&directory))
}
