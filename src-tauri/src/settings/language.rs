use serde::{Deserialize, Serialize};

/// The language of what the AI writes for the user: summaries, titles, follow-up
/// emails and Ask answers. Transcripts are never translated.
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq, Serialize, Deserialize)]
pub enum OutputLanguage {
    #[default]
    #[serde(rename = "vi")]
    Vietnamese,
    #[serde(rename = "en")]
    English,
}

const VIETNAMESE: &str = "Write in Vietnamese, even when the conversation is in another language, but keep established English keywords, technical terms, product and tool names and acronyms in English where that is the natural usage (for example deadline, backlog, API, sprint).";
const ENGLISH: &str = "Write in English, even when the conversation is in another language.";
const KEEP_HEADINGS: &str = "Keep the Markdown section headings in English.";

impl OutputLanguage {
    /// For answers and emails.
    pub(crate) fn instruction(self) -> &'static str {
        match self {
            Self::Vietnamese => VIETNAMESE,
            Self::English => ENGLISH,
        }
    }

    /// For summaries: the app finds Decisions / Action items by their English headings.
    pub(crate) fn summary_instruction(self) -> String {
        format!("{} {KEEP_HEADINGS}", self.instruction())
    }
}
