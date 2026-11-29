use std::collections::BTreeMap;

use rusqlite::{params, params_from_iter};

use super::AppRepository;

#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct FolderRow {
    pub(crate) id: String,
    pub(crate) name: String,
    pub(crate) default_template_id: String,
}

#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub(crate) struct AssignmentRow {
    pub(crate) recording_id: String,
    pub(crate) folder_id: Option<String>,
    pub(crate) tags: Vec<String>,
}

impl AppRepository {
    pub(crate) fn ensure_organization_schema(&self) -> rusqlite::Result<()> {
        self.connection.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS folders (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                default_template_id TEXT NOT NULL DEFAULT '',
                created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
            );

            CREATE TABLE IF NOT EXISTS recording_folders (
                recording_id TEXT PRIMARY KEY,
                folder_id TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS recording_tags (
                recording_id TEXT NOT NULL,
                tag TEXT NOT NULL,
                PRIMARY KEY (recording_id, tag)
            );
            ",
        )
    }

    pub(crate) fn folders(&self) -> rusqlite::Result<Vec<FolderRow>> {
        let mut statement = self.connection.prepare(
            "SELECT id, name, default_template_id FROM folders ORDER BY name COLLATE NOCASE, id",
        )?;
        let rows = statement.query_map([], |row| {
            Ok(FolderRow {
                id: row.get(0)?,
                name: row.get(1)?,
                default_template_id: row.get(2)?,
            })
        })?;

        rows.collect()
    }

    pub(crate) fn upsert_folder(&mut self, folder: &FolderRow) -> rusqlite::Result<()> {
        self.connection.execute(
            "INSERT INTO folders (id, name, default_template_id) VALUES (?1, ?2, ?3)
             ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name,
                 default_template_id = excluded.default_template_id",
            params![folder.id, folder.name, folder.default_template_id],
        )?;

        Ok(())
    }

    /// Deletes a folder; its recordings become unfiled.
    pub(crate) fn delete_folder(&mut self, folder_id: &str) -> rusqlite::Result<()> {
        let transaction = self.connection.transaction()?;

        transaction.execute(
            "DELETE FROM recording_folders WHERE folder_id = ?1",
            params![folder_id],
        )?;
        transaction.execute("DELETE FROM folders WHERE id = ?1", params![folder_id])?;

        transaction.commit()
    }

    pub(crate) fn set_recording_folder(
        &mut self,
        recording_id: &str,
        folder_id: Option<&str>,
    ) -> rusqlite::Result<()> {
        match folder_id {
            Some(folder_id) => self.connection.execute(
                "INSERT INTO recording_folders (recording_id, folder_id) VALUES (?1, ?2)
                 ON CONFLICT(recording_id) DO UPDATE SET folder_id = excluded.folder_id",
                params![recording_id, folder_id],
            )?,
            None => self.connection.execute(
                "DELETE FROM recording_folders WHERE recording_id = ?1",
                params![recording_id],
            )?,
        };

        Ok(())
    }

    pub(crate) fn set_recording_tags(
        &mut self,
        recording_id: &str,
        tags: &[String],
    ) -> rusqlite::Result<()> {
        let transaction = self.connection.transaction()?;

        transaction.execute(
            "DELETE FROM recording_tags WHERE recording_id = ?1",
            params![recording_id],
        )?;

        for tag in tags {
            transaction.execute(
                "INSERT OR IGNORE INTO recording_tags (recording_id, tag) VALUES (?1, ?2)",
                params![recording_id, tag],
            )?;
        }

        transaction.commit()
    }

    /// Folder and tags of every existing recording that has either.
    pub(crate) fn assignments(&self) -> rusqlite::Result<Vec<AssignmentRow>> {
        let mut assignments: BTreeMap<String, AssignmentRow> = BTreeMap::new();
        let mut folders = self.connection.prepare(
            "SELECT rf.recording_id, rf.folder_id FROM recording_folders rf
             JOIN recordings r ON r.id = rf.recording_id
             JOIN folders f ON f.id = rf.folder_id",
        )?;

        for row in folders.query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })? {
            let (recording_id, folder_id) = row?;
            let entry = assignments
                .entry(recording_id.clone())
                .or_insert_with(|| AssignmentRow {
                    recording_id,
                    ..AssignmentRow::default()
                });

            entry.folder_id = Some(folder_id);
        }

        let mut tags = self.connection.prepare(
            "SELECT t.recording_id, t.tag FROM recording_tags t
             JOIN recordings r ON r.id = t.recording_id
             ORDER BY t.tag COLLATE NOCASE",
        )?;

        for row in tags.query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })? {
            let (recording_id, tag) = row?;
            let entry = assignments
                .entry(recording_id.clone())
                .or_insert_with(|| AssignmentRow {
                    recording_id,
                    ..AssignmentRow::default()
                });

            entry.tags.push(tag);
        }

        Ok(assignments.into_values().collect())
    }

    pub(crate) fn folder_name_of(&self, recording_id: &str) -> rusqlite::Result<Option<String>> {
        Ok(self
            .connection
            .query_row(
                "SELECT f.name FROM recording_folders rf
                 JOIN folders f ON f.id = rf.folder_id
                 WHERE rf.recording_id = ?1",
                params![recording_id],
                |row| row.get::<_, String>(0),
            )
            .ok())
    }

    pub(crate) fn tags_of(&self, recording_id: &str) -> rusqlite::Result<Vec<String>> {
        let mut statement = self.connection.prepare(
            "SELECT tag FROM recording_tags WHERE recording_id = ?1 ORDER BY tag COLLATE NOCASE",
        )?;
        let rows = statement.query_map(params![recording_id], |row| row.get::<_, String>(0))?;

        rows.collect()
    }

    /// Recordings (that exist) among ids.
    pub(crate) fn existing_recording_ids(&self, ids: &[String]) -> rusqlite::Result<Vec<String>> {
        self.ids_matching("SELECT id FROM recordings WHERE id IN ({})", ids)
    }

    pub(crate) fn recording_ids_in_folders(
        &self,
        folder_ids: &[String],
    ) -> rusqlite::Result<Vec<String>> {
        self.ids_matching(
            "SELECT rf.recording_id FROM recording_folders rf
             JOIN recordings r ON r.id = rf.recording_id
             WHERE rf.folder_id IN ({})",
            folder_ids,
        )
    }

    /// Recordings carrying any of the tags (case-insensitive).
    pub(crate) fn recording_ids_with_tags(&self, tags: &[String]) -> rusqlite::Result<Vec<String>> {
        self.ids_matching(
            "SELECT t.recording_id FROM recording_tags t
             JOIN recordings r ON r.id = t.recording_id
             WHERE t.tag COLLATE NOCASE IN ({})",
            tags,
        )
    }

    /// Runs a query whose single {} is replaced by one placeholder per value.
    fn ids_matching(&self, query: &str, values: &[String]) -> rusqlite::Result<Vec<String>> {
        if values.is_empty() {
            return Ok(Vec::new());
        }

        let placeholders = vec!["?"; values.len()].join(", ");
        let mut statement = self
            .connection
            .prepare(&query.replace("{}", &placeholders))?;
        let rows = statement.query_map(params_from_iter(values.iter()), |row| {
            row.get::<_, String>(0)
        })?;

        rows.collect()
    }

    /// Default template of the folder a recording is filed in (may be empty).
    pub(crate) fn folder_template(&self, recording_id: &str) -> Option<String> {
        self.connection
            .query_row(
                "SELECT f.default_template_id FROM recording_folders rf
                 JOIN folders f ON f.id = rf.folder_id
                 WHERE rf.recording_id = ?1",
                params![recording_id],
                |row| row.get::<_, String>(0),
            )
            .ok()
            .filter(|id| !id.is_empty())
    }
}
