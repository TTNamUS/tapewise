use rusqlite::params;

use super::AppRepository;

pub(crate) const DEFAULT_TEMPLATE_SETTING: &str = "summaryTemplateId";

#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct CustomTemplate {
    pub(crate) id: String,
    pub(crate) name: String,
    pub(crate) description: String,
    pub(crate) prompt: String,
}

impl AppRepository {
    pub(crate) fn ensure_template_schema(&self) -> rusqlite::Result<()> {
        self.connection.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS summary_templates (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                prompt TEXT NOT NULL,
                created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
            );
            ",
        )
    }

    pub(crate) fn custom_templates(&self) -> rusqlite::Result<Vec<CustomTemplate>> {
        let mut statement = self.connection.prepare(
            "SELECT id, name, description, prompt FROM summary_templates ORDER BY created_at, id",
        )?;
        let rows = statement.query_map([], |row| {
            Ok(CustomTemplate {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                prompt: row.get(3)?,
            })
        })?;

        rows.collect()
    }

    pub(crate) fn custom_template(&self, id: &str) -> rusqlite::Result<Option<CustomTemplate>> {
        Ok(self
            .custom_templates()?
            .into_iter()
            .find(|template| template.id == id))
    }

    pub(crate) fn upsert_custom_template(
        &mut self,
        template: &CustomTemplate,
    ) -> rusqlite::Result<()> {
        self.connection.execute(
            "INSERT INTO summary_templates (id, name, description, prompt)
             VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name,
                 description = excluded.description,
                 prompt = excluded.prompt",
            params![
                template.id,
                template.name,
                template.description,
                template.prompt
            ],
        )?;

        Ok(())
    }

    /// Removes a custom template (and resets the default if it pointed at it),
    /// or resets an edited built-in template to its original text.
    pub(crate) fn delete_custom_template(&mut self, id: &str) -> rusqlite::Result<()> {
        self.connection
            .execute("DELETE FROM summary_templates WHERE id = ?1", params![id])?;

        if !id.starts_with("custom-") {
            return Ok(());
        }

        self.connection.execute(
            "UPDATE folders SET default_template_id = '' WHERE default_template_id = ?1",
            params![id],
        )?;

        if self.default_template_id()? == id {
            self.set_setting(DEFAULT_TEMPLATE_SETTING, "general")?;
        }

        Ok(())
    }

    /// Local `(YYYY-MM-DD, HH:MM)` for a unix timestamp, using the machine's time zone.
    pub(crate) fn local_date_time(&self, unix_seconds: i64) -> Option<(String, String)> {
        self.connection
            .query_row(
                "SELECT strftime('%Y-%m-%d', ?1, 'unixepoch', 'localtime'),
                        strftime('%H:%M', ?1, 'unixepoch', 'localtime')",
                params![unix_seconds],
                |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?)),
            )
            .ok()
    }

    pub(crate) fn default_template_id(&self) -> rusqlite::Result<String> {
        self.setting_value(DEFAULT_TEMPLATE_SETTING, "general")
    }

    pub(crate) fn set_default_template_id(&mut self, id: &str) -> rusqlite::Result<()> {
        self.set_setting(DEFAULT_TEMPLATE_SETTING, id)
    }
}
