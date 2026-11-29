use serde::{Deserialize, Serialize};

use crate::storage::repository::AppRepository;

const MAX_RECORDINGS: usize = 200;
const MAX_FOLDERS: usize = 50;
const MAX_TAGS: usize = 50;
const TAG_LIMIT: usize = 30;

/// Which recordings a conversation can draw on: the union of the listed recordings, every
/// recording in the listed folders and every recording with one of the listed tags.
/// Empty means the whole library.
#[derive(Clone, Debug, Default, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AskScope {
    pub(crate) recording_ids: Vec<String>,
    pub(crate) folder_ids: Vec<String>,
    pub(crate) tags: Vec<String>,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) enum ResolvedScope {
    Everything,
    Only(Vec<String>),
}

fn unique<I>(values: I, limit: usize, what: &str) -> Result<Vec<String>, String>
where
    I: IntoIterator<Item = String>,
{
    let mut result: Vec<String> = Vec::new();

    for value in values {
        let value = value.trim().to_owned();

        if !value.is_empty() && !result.iter().any(|seen| seen.eq_ignore_ascii_case(&value)) {
            result.push(value);
        }
    }

    match result.len() > limit {
        true => Err(format!("Choose at most {limit} {what}")),
        false => Ok(result),
    }
}

impl AskScope {
    /// Trims, drops duplicates and enforces limits.
    pub(crate) fn validated(self) -> Result<Self, String> {
        let tags = unique(self.tags, MAX_TAGS, "tags")?;

        if tags.iter().any(|tag| tag.chars().count() > TAG_LIMIT) {
            return Err("A tag is too long".to_owned());
        }

        Ok(Self {
            recording_ids: unique(self.recording_ids, MAX_RECORDINGS, "recordings")?,
            folder_ids: unique(self.folder_ids, MAX_FOLDERS, "folders")?,
            tags,
        })
    }

    pub(crate) fn is_everything(&self) -> bool {
        self.recording_ids.is_empty() && self.folder_ids.is_empty() && self.tags.is_empty()
    }

    /// The recordings this scope covers right now (folders and tags are looked up live).
    pub(crate) fn resolve(&self, repository: &AppRepository) -> Result<ResolvedScope, String> {
        if self.is_everything() {
            return Ok(ResolvedScope::Everything);
        }

        let fail = |error: rusqlite::Error| error.to_string();
        let mut ids = repository
            .existing_recording_ids(&self.recording_ids)
            .map_err(fail)?;

        ids.extend(
            repository
                .recording_ids_in_folders(&self.folder_ids)
                .map_err(fail)?,
        );
        ids.extend(
            repository
                .recording_ids_with_tags(&self.tags)
                .map_err(fail)?,
        );
        ids.sort();
        ids.dedup();

        match ids.is_empty() {
            true => Err("No recordings match this selection yet".to_owned()),
            false => Ok(ResolvedScope::Only(ids)),
        }
    }
}
