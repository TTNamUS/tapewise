use crate::domain::types::*;
use crate::organization::{load, normalized_tags, validated_folder, FolderInput, Organization};
use crate::summary_templates::is_known_template;

#[derive(Clone, Debug, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordingFolderInput {
    pub recording_id: String,
    pub folder_id: Option<String>,
}

#[derive(Clone, Debug, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordingTagsInput {
    pub recording_id: String,
    pub tags: Vec<String>,
}

#[tauri::command]
pub fn list_organization(state: tauri::State<'_, ActavocesState>) -> Result<Organization, String> {
    let repository = state.repository()?;

    load(&repository)
}

#[tauri::command]
pub fn save_folder(
    input: FolderInput,
    state: tauri::State<'_, ActavocesState>,
) -> Result<Organization, String> {
    let mut repository = state.repository()?;
    let existing = repository.folders().map_err(|error| error.to_string())?;
    let folder = validated_folder(&input, &existing)?;

    if !folder.default_template_id.is_empty()
        && !is_known_template(&repository, &folder.default_template_id)?
    {
        return Err("Unknown summary template".to_owned());
    }

    repository
        .upsert_folder(&folder)
        .map_err(|error| error.to_string())?;

    load(&repository)
}

#[tauri::command]
pub fn delete_folder(
    folder_id: String,
    state: tauri::State<'_, ActavocesState>,
) -> Result<Organization, String> {
    let mut repository = state.repository()?;

    repository
        .delete_folder(&folder_id)
        .map_err(|error| error.to_string())?;

    load(&repository)
}

#[tauri::command]
pub fn set_recording_folder(
    input: RecordingFolderInput,
    state: tauri::State<'_, ActavocesState>,
) -> Result<Organization, String> {
    let mut repository = state.repository()?;

    if let Some(folder_id) = input.folder_id.as_deref() {
        let known = repository.folders().map_err(|error| error.to_string())?;

        if !known.iter().any(|folder| folder.id == folder_id) {
            return Err("Unknown folder".to_owned());
        }
    }

    repository
        .set_recording_folder(&input.recording_id, input.folder_id.as_deref())
        .map_err(|error| error.to_string())?;

    load(&repository)
}

#[tauri::command]
pub fn set_recording_tags(
    input: RecordingTagsInput,
    state: tauri::State<'_, ActavocesState>,
) -> Result<Organization, String> {
    let tags = normalized_tags(&input.tags)?;
    let mut repository = state.repository()?;

    repository
        .set_recording_tags(&input.recording_id, &tags)
        .map_err(|error| error.to_string())?;

    load(&repository)
}
