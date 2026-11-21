use crate::domain::types::ActavocesState;
use crate::search::{backfill_index, fts_query};
use crate::storage::repository::TranscriptSearchHit;

const RESULT_LIMIT: usize = 50;

/// Full-text search over every indexed transcript. Recordings made before
/// search existed are indexed on first use.
#[tauri::command]
pub fn search_transcripts(
    query: String,
    state: tauri::State<'_, ActavocesState>,
) -> Result<Vec<TranscriptSearchHit>, String> {
    let Some(fts) = fts_query(&query) else {
        return Ok(Vec::new());
    };
    let mut repository = state.repository()?;

    backfill_index(&mut repository)?;
    repository
        .search_transcripts(&fts, RESULT_LIMIT)
        .map_err(|error| error.to_string())
}
