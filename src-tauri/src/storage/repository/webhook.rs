use super::AppRepository;

const WEBHOOK_URL_SETTING: &str = "webhookUrl";
const WEBHOOK_SENT_PREFIX: &str = "webhookSent.";

impl AppRepository {
    /// Empty means no webhook is configured.
    pub(crate) fn webhook_url(&self) -> rusqlite::Result<String> {
        self.setting_value(WEBHOOK_URL_SETTING, "")
    }

    pub(crate) fn set_webhook_url(&mut self, url: &str) -> rusqlite::Result<()> {
        self.set_setting(WEBHOOK_URL_SETTING, url)
    }

    pub(crate) fn webhook_sent(&self, recording_id: &str) -> rusqlite::Result<bool> {
        Ok(self.setting_value(&format!("{WEBHOOK_SENT_PREFIX}{recording_id}"), "")? == "1")
    }

    pub(crate) fn mark_webhook_sent(&mut self, recording_id: &str) -> rusqlite::Result<()> {
        self.set_setting(&format!("{WEBHOOK_SENT_PREFIX}{recording_id}"), "1")
    }
}
