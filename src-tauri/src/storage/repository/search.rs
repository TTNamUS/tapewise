use rusqlite::{params, params_from_iter};
use serde::Serialize;

use super::AppRepository;

const SNIPPET_OPEN: &str = "\u{E000}";
const SNIPPET_CLOSE: &str = "\u{E001}";

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct IndexLine {
    pub(crate) start_seconds: f64,
    pub(crate) speaker: String,
    pub(crate) text: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriptSearchHit {
    pub(crate) recording_id: String,
    pub(crate) title: String,
    pub(crate) start_seconds: f64,
    pub(crate) speaker: String,
    /// Matched words are wrapped in U+E000 / U+E001 markers.
    pub(crate) snippet: String,
}

impl AppRepository {
    pub(crate) fn ensure_search_schema(&self) -> rusqlite::Result<()> {
        self.connection.execute_batch(
            "
            CREATE VIRTUAL TABLE IF NOT EXISTS transcript_fts USING fts5(
                text,
                recording_id UNINDEXED,
                start_seconds UNINDEXED,
                speaker UNINDEXED,
                tokenize = 'unicode61 remove_diacritics 2'
            );

            CREATE TABLE IF NOT EXISTS transcript_index_state (
                recording_id TEXT PRIMARY KEY,
                line_count INTEGER NOT NULL
            );
            ",
        )
    }

    pub(crate) fn is_recording_indexed(&self, recording_id: &str) -> rusqlite::Result<bool> {
        self.connection
            .query_row(
                "SELECT 1 FROM transcript_index_state WHERE recording_id = ?1",
                params![recording_id],
                |_| Ok(()),
            )
            .map(|()| true)
            .or_else(|error| match error {
                rusqlite::Error::QueryReturnedNoRows => Ok(false),
                other => Err(other),
            })
    }

    pub(crate) fn replace_transcript_index(
        &mut self,
        recording_id: &str,
        lines: &[IndexLine],
    ) -> rusqlite::Result<()> {
        let transaction = self.connection.transaction()?;

        transaction.execute(
            "DELETE FROM transcript_fts WHERE recording_id = ?1",
            params![recording_id],
        )?;

        for line in lines {
            transaction.execute(
                "INSERT INTO transcript_fts (text, recording_id, start_seconds, speaker)
                 VALUES (?1, ?2, ?3, ?4)",
                params![
                    line.text,
                    recording_id,
                    line.start_seconds.to_string(),
                    line.speaker
                ],
            )?;
        }

        transaction.execute(
            "INSERT INTO transcript_index_state (recording_id, line_count) VALUES (?1, ?2)
             ON CONFLICT(recording_id) DO UPDATE SET line_count = excluded.line_count",
            params![recording_id, lines.len() as i64],
        )?;

        transaction.commit()
    }

    /// Every indexed line of one recording in time order.
    pub(crate) fn transcript_lines(&self, recording_id: &str) -> rusqlite::Result<Vec<IndexLine>> {
        let mut statement = self.connection.prepare(
            "SELECT start_seconds, speaker, text FROM transcript_fts
             WHERE recording_id = ?1 ORDER BY CAST(start_seconds AS REAL), rowid",
        )?;
        let rows = statement.query_map(params![recording_id], |row| {
            Ok(IndexLine {
                start_seconds: row.get::<_, String>(0)?.parse().unwrap_or(0.0),
                speaker: row.get(1)?,
                text: row.get(2)?,
            })
        })?;

        rows.collect()
    }

    pub(crate) fn search_transcripts(
        &self,
        fts_query: &str,
        limit: usize,
    ) -> rusqlite::Result<Vec<TranscriptSearchHit>> {
        self.search_transcripts_in(fts_query, None, limit)
    }

    /// Like search_transcripts, optionally limited to the given recordings.
    pub(crate) fn search_transcripts_in(
        &self,
        fts_query: &str,
        only: Option<&[String]>,
        limit: usize,
    ) -> rusqlite::Result<Vec<TranscriptSearchHit>> {
        let restriction = match only {
            Some([]) => return Ok(Vec::new()),
            Some(ids) => format!(
                "AND f.recording_id IN ({})",
                vec!["?"; ids.len()].join(", ")
            ),
            None => String::new(),
        };
        let mut statement = self.connection.prepare(&format!(
            "
            SELECT f.recording_id, r.title, f.start_seconds, f.speaker,
                   snippet(transcript_fts, 0, ?2, ?3, '…', 14)
            FROM transcript_fts f
            JOIN recordings r ON r.id = f.recording_id
            WHERE transcript_fts MATCH ?1 {restriction}
            ORDER BY rank
            LIMIT {limit}
            "
        ))?;
        let mut values: Vec<&str> = vec![fts_query, SNIPPET_OPEN, SNIPPET_CLOSE];

        values.extend(only.unwrap_or_default().iter().map(String::as_str));

        let rows = statement.query_map(params_from_iter(values), |row| {
            Ok(TranscriptSearchHit {
                recording_id: row.get(0)?,
                title: row.get(1)?,
                start_seconds: row.get::<_, String>(2)?.parse().unwrap_or(0.0),
                speaker: row.get(3)?,
                snippet: row.get(4)?,
            })
        })?;

        rows.collect()
    }
}
