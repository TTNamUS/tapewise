#[cfg(test)]
mod tests;

use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

use crate::storage::repository::{AppRepository, FolderRow};

const FOLDER_ID_PREFIX: &str = "folder-";
const FOLDER_NAME_LIMIT: usize = 40;
const TAG_LIMIT: usize = 30;
const MAX_TAGS: usize = 12;

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderInfo {
    pub(crate) id: String,
    pub(crate) name: String,
    /// Template used for summaries of recordings in this folder; empty means none.
    pub(crate) default_template_id: String,
    pub(crate) recording_count: usize,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordingOrganization {
    pub(crate) recording_id: String,
    pub(crate) folder_id: Option<String>,
    pub(crate) tags: Vec<String>,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Organization {
    pub(crate) folders: Vec<FolderInfo>,
    pub(crate) recordings: Vec<RecordingOrganization>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderInput {
    pub(crate) id: Option<String>,
    pub(crate) name: String,
    pub(crate) default_template_id: String,
}

pub(crate) fn load(repository: &AppRepository) -> Result<Organization, String> {
    let assignments = repository
        .assignments()
        .map_err(|error| error.to_string())?;
    let folders = repository.folders().map_err(|error| error.to_string())?;

    Ok(Organization {
        folders: folders
            .into_iter()
            .map(|folder| FolderInfo {
                recording_count: assignments
                    .iter()
                    .filter(|item| item.folder_id.as_deref() == Some(folder.id.as_str()))
                    .count(),
                id: folder.id,
                name: folder.name,
                default_template_id: folder.default_template_id,
            })
            .collect(),
        recordings: assignments
            .into_iter()
            .map(|item| RecordingOrganization {
                recording_id: item.recording_id,
                folder_id: item.folder_id,
                tags: item.tags,
            })
            .collect(),
    })
}

/// Validates a folder save request against the existing folders.
pub(crate) fn validated_folder(
    input: &FolderInput,
    existing: &[FolderRow],
) -> Result<FolderRow, String> {
    let name = input.name.trim();

    if name.is_empty() || name.chars().count() > FOLDER_NAME_LIMIT {
        return Err(format!(
            "Folder name is required (max {FOLDER_NAME_LIMIT} characters)"
        ));
    }

    let id = match input.id.as_deref() {
        Some(id) if existing.iter().any(|folder| folder.id == id) => id.to_owned(),
        Some(_) => return Err("Unknown folder".to_owned()),
        None => new_folder_id(),
    };

    if existing
        .iter()
        .any(|folder| folder.id != id && folder.name.to_lowercase() == name.to_lowercase())
    {
        return Err(format!("A folder named \"{name}\" already exists"));
    }

    Ok(FolderRow {
        id,
        name: name.to_owned(),
        default_template_id: input.default_template_id.trim().to_owned(),
    })
}

/// Trims, strips a leading `#`, drops empty and duplicate tags (case-insensitive).
pub(crate) fn normalized_tags(tags: &[String]) -> Result<Vec<String>, String> {
    let mut result: Vec<String> = Vec::new();

    for tag in tags {
        let tag = tag.trim().trim_start_matches('#').trim();

        if tag.is_empty() {
            continue;
        }

        if tag.chars().count() > TAG_LIMIT {
            return Err(format!("Tags can be at most {TAG_LIMIT} characters"));
        }

        if !result
            .iter()
            .any(|existing| existing.to_lowercase() == tag.to_lowercase())
        {
            result.push(tag.to_owned());
        }
    }

    match result.len() > MAX_TAGS {
        true => Err(format!("A recording can have at most {MAX_TAGS} tags")),
        false => Ok(result),
    }
}

fn new_folder_id() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_nanos());

    format!("{FOLDER_ID_PREFIX}{nanos}")
}
