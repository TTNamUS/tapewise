use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;

use super::{AskScope, AskSource, AskTurn};
use crate::storage::repository::{ConversationRow, MessageRow};

const TITLE_LIMIT: usize = 60;
const HISTORY_TURNS: usize = 8;

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversationInfo {
    pub(crate) id: String,
    pub(crate) title: String,
    pub(crate) scope: AskScope,
    pub(crate) updated_at: i64,
    pub(crate) message_count: i64,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversationMessage {
    pub(crate) id: i64,
    pub(crate) role: String,
    pub(crate) text: String,
    pub(crate) sources: Vec<AskSource>,
    pub(crate) error: Option<String>,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversationDetail {
    pub(crate) info: ConversationInfo,
    pub(crate) messages: Vec<ConversationMessage>,
}

pub(crate) fn new_conversation_id() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_nanos());

    format!("ask-{nanos}")
}

pub(crate) fn info_from(row: ConversationRow) -> ConversationInfo {
    ConversationInfo {
        scope: serde_json::from_str(&row.scope_json).unwrap_or_default(),
        id: row.id,
        title: row.title,
        updated_at: row.updated_at,
        message_count: row.message_count,
    }
}

pub(crate) fn message_from(row: MessageRow) -> ConversationMessage {
    ConversationMessage {
        sources: serde_json::from_str(&row.sources_json).unwrap_or_default(),
        id: row.id,
        role: row.role,
        text: row.content,
        error: row.error,
    }
}

/// First line of the first question, shortened.
pub(crate) fn title_from_question(question: &str) -> String {
    let line = question.trim().lines().next().unwrap_or_default().trim();
    let mut title: String = line.chars().take(TITLE_LIMIT).collect();

    if line.chars().count() > TITLE_LIMIT {
        title.push('…');
    }

    title
}

/// The turns to send back to the model: recent, answered ones only.
pub(crate) fn history_from(rows: &[MessageRow]) -> Vec<AskTurn> {
    let answered: Vec<AskTurn> = rows
        .iter()
        .filter(|row| row.error.is_none() && !row.content.trim().is_empty())
        .map(|row| AskTurn {
            role: row.role.clone(),
            content: row.content.clone(),
        })
        .collect();
    let skip = answered.len().saturating_sub(HISTORY_TURNS);

    answered[skip..].to_vec()
}
