use rusqlite::params;
use serde::Serialize;

use super::AppRepository;

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Highlight {
    pub(crate) id: i64,
    pub(crate) recording_id: String,
    pub(crate) seconds: f64,
    pub(crate) note: String,
}

impl AppRepository {
    pub(crate) fn ensure_highlight_schema(&self) -> rusqlite::Result<()> {
        self.connection.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS recording_highlights (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                recording_id TEXT NOT NULL,
                seconds REAL NOT NULL,
                note TEXT NOT NULL DEFAULT '',
                created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
            );

            CREATE INDEX IF NOT EXISTS recording_highlights_by_recording
                ON recording_highlights (recording_id, seconds);
            ",
        )
    }

    pub(crate) fn add_highlight(
        &mut self,
        recording_id: &str,
        seconds: f64,
        note: &str,
    ) -> rusqlite::Result<Highlight> {
        self.connection.execute(
            "INSERT INTO recording_highlights (recording_id, seconds, note) VALUES (?1, ?2, ?3)",
            params![recording_id, seconds, note],
        )?;

        Ok(Highlight {
            id: self.connection.last_insert_rowid(),
            recording_id: recording_id.to_owned(),
            seconds,
            note: note.to_owned(),
        })
    }

    pub(crate) fn highlights(&self, recording_id: &str) -> rusqlite::Result<Vec<Highlight>> {
        let mut statement = self.connection.prepare(
            "SELECT id, recording_id, seconds, note FROM recording_highlights
             WHERE recording_id = ?1 ORDER BY seconds, id",
        )?;
        let rows = statement.query_map(params![recording_id], |row| {
            Ok(Highlight {
                id: row.get(0)?,
                recording_id: row.get(1)?,
                seconds: row.get(2)?,
                note: row.get(3)?,
            })
        })?;

        rows.collect()
    }

    pub(crate) fn update_highlight_note(&mut self, id: i64, note: &str) -> rusqlite::Result<()> {
        self.connection.execute(
            "UPDATE recording_highlights SET note = ?2 WHERE id = ?1",
            params![id, note],
        )?;

        Ok(())
    }

    pub(crate) fn delete_highlight(&mut self, id: i64) -> rusqlite::Result<()> {
        self.connection.execute(
            "DELETE FROM recording_highlights WHERE id = ?1",
            params![id],
        )?;

        Ok(())
    }
}
