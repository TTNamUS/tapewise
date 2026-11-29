use rusqlite::{params, OptionalExtension};

use super::AppRepository;

#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct ConversationRow {
    pub(crate) id: String,
    pub(crate) title: String,
    pub(crate) scope_json: String,
    /// Milliseconds since the Unix epoch.
    pub(crate) updated_at: i64,
    pub(crate) message_count: i64,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct MessageRow {
    pub(crate) id: i64,
    pub(crate) role: String,
    pub(crate) content: String,
    pub(crate) sources_json: String,
    pub(crate) error: Option<String>,
}

fn conversation_from(row: &rusqlite::Row<'_>) -> rusqlite::Result<ConversationRow> {
    Ok(ConversationRow {
        id: row.get(0)?,
        title: row.get(1)?,
        scope_json: row.get(2)?,
        updated_at: row.get(3)?,
        message_count: row.get(4)?,
    })
}

const CONVERSATION_COLUMNS: &str = "c.id, c.title, c.scope_json, c.updated_at,
    (SELECT COUNT(*) FROM ask_messages m WHERE m.conversation_id = c.id)";

impl AppRepository {
    pub(crate) fn ensure_ask_schema(&self) -> rusqlite::Result<()> {
        self.connection.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS ask_conversations (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL DEFAULT '',
                scope_json TEXT NOT NULL DEFAULT '{}',
                created_at INTEGER NOT NULL DEFAULT (CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)),
                updated_at INTEGER NOT NULL DEFAULT (CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
            );

            CREATE TABLE IF NOT EXISTS ask_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL DEFAULT '',
                sources_json TEXT NOT NULL DEFAULT '[]',
                error TEXT,
                created_at INTEGER NOT NULL DEFAULT (CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))
            );

            CREATE INDEX IF NOT EXISTS ask_messages_by_conversation
                ON ask_messages (conversation_id, id);
            ",
        )
    }

    pub(crate) fn create_conversation(
        &mut self,
        id: &str,
        scope_json: &str,
    ) -> rusqlite::Result<()> {
        self.connection.execute(
            "INSERT INTO ask_conversations (id, scope_json) VALUES (?1, ?2)",
            params![id, scope_json],
        )?;

        Ok(())
    }

    /// Newest activity first.
    pub(crate) fn conversations(&self) -> rusqlite::Result<Vec<ConversationRow>> {
        let mut statement = self.connection.prepare(&format!(
            "SELECT {CONVERSATION_COLUMNS} FROM ask_conversations c
             ORDER BY c.updated_at DESC, c.rowid DESC"
        ))?;
        let rows = statement.query_map([], conversation_from)?;

        rows.collect()
    }

    pub(crate) fn conversation(&self, id: &str) -> rusqlite::Result<Option<ConversationRow>> {
        self.connection
            .query_row(
                &format!("SELECT {CONVERSATION_COLUMNS} FROM ask_conversations c WHERE c.id = ?1"),
                params![id],
                conversation_from,
            )
            .optional()
    }

    pub(crate) fn set_conversation_scope(
        &mut self,
        id: &str,
        scope_json: &str,
    ) -> rusqlite::Result<()> {
        self.connection.execute(
            "UPDATE ask_conversations SET scope_json = ?2 WHERE id = ?1",
            params![id, scope_json],
        )?;

        Ok(())
    }

    pub(crate) fn set_conversation_title(&mut self, id: &str, title: &str) -> rusqlite::Result<()> {
        self.connection.execute(
            "UPDATE ask_conversations SET title = ?2 WHERE id = ?1",
            params![id, title],
        )?;

        Ok(())
    }

    pub(crate) fn add_message(
        &mut self,
        conversation_id: &str,
        role: &str,
        content: &str,
        sources_json: &str,
        error: Option<&str>,
    ) -> rusqlite::Result<i64> {
        self.connection.execute(
            "INSERT INTO ask_messages (conversation_id, role, content, sources_json, error)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![conversation_id, role, content, sources_json, error],
        )?;

        let id = self.connection.last_insert_rowid();

        self.connection.execute(
            "UPDATE ask_conversations SET updated_at = CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) WHERE id = ?1",
            params![conversation_id],
        )?;

        Ok(id)
    }

    pub(crate) fn conversation_messages(
        &self,
        conversation_id: &str,
    ) -> rusqlite::Result<Vec<MessageRow>> {
        let mut statement = self.connection.prepare(
            "SELECT id, role, content, sources_json, error FROM ask_messages
             WHERE conversation_id = ?1 ORDER BY id",
        )?;
        let rows = statement.query_map(params![conversation_id], |row| {
            Ok(MessageRow {
                id: row.get(0)?,
                role: row.get(1)?,
                content: row.get(2)?,
                sources_json: row.get(3)?,
                error: row.get(4)?,
            })
        })?;

        rows.collect()
    }

    pub(crate) fn delete_conversation(&mut self, id: &str) -> rusqlite::Result<()> {
        let transaction = self.connection.transaction()?;

        transaction.execute(
            "DELETE FROM ask_messages WHERE conversation_id = ?1",
            params![id],
        )?;
        transaction.execute("DELETE FROM ask_conversations WHERE id = ?1", params![id])?;

        transaction.commit()
    }
}
