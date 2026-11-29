#[cfg(test)]
mod tests;

use std::path::Path;

use crate::cloud::cleanup::{read_cleaned_lines, source_lines};
use crate::storage::repository::{AppRepository, IndexLine};

/// Builds an FTS5 query from free text: every word must match, the last one
/// as a prefix so results appear while typing. Returns `None` for no words.
pub(crate) fn fts_query(input: &str) -> Option<String> {
    let words: Vec<&str> = input
        .split(|character: char| !character.is_alphanumeric())
        .filter(|word| !word.is_empty())
        .collect();
    let last = words.len().checked_sub(1)?;

    Some(
        words
            .iter()
            .enumerate()
            .map(|(index, word)| match index == last {
                true => format!("\"{word}\"*"),
                false => format!("\"{word}\""),
            })
            .collect::<Vec<_>>()
            .join(" "),
    )
}

/// Reads the transcript files of one recording (cleaned text when available)
/// and replaces its rows in the search index. Files stay the source of truth.
pub(crate) fn reindex_recording(
    repository: &mut AppRepository,
    recording_id: &str,
) -> Result<(), String> {
    let Some(recording) = repository
        .recording_by_id(recording_id)
        .map_err(|error| error.to_string())?
    else {
        return Ok(());
    };
    let lines = index_lines(Path::new(&recording.artifact_directory))?;

    repository
        .replace_transcript_index(recording_id, &lines)
        .map_err(|error| error.to_string())
}

fn index_lines(artifact_directory: &Path) -> Result<Vec<IndexLine>, String> {
    let cleaned = read_cleaned_lines(artifact_directory);
    let lines = match cleaned.is_empty() {
        true => source_lines(artifact_directory)?,
        false => cleaned,
    };

    Ok(lines
        .into_iter()
        .map(|line| IndexLine {
            start_seconds: line.start,
            speaker: line.speaker.unwrap_or_default(),
            text: line.text,
        })
        .collect())
}

/// Indexes recordings that were made before search existed.
pub(crate) fn backfill_index(repository: &mut AppRepository) -> Result<(), String> {
    let ids: Vec<String> = repository
        .snapshot()
        .map_err(|error| error.to_string())?
        .recordings
        .into_iter()
        .map(|recording| recording.id)
        .collect();

    for id in ids {
        if !repository
            .is_recording_indexed(&id)
            .map_err(|error| error.to_string())?
        {
            reindex_recording(repository, &id)?;
        }
    }

    Ok(())
}
