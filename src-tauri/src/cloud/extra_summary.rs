use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::cloud::chat::{chat_completion, ChatEndpoint};
use crate::cloud::summarize::read_transcript;
use crate::utils::unix_timestamp;

const SUMMARIES_DIRECTORY: &str = "summaries";
const SYSTEM_PROMPT: &str = "You analyse meeting and conversation transcripts. Follow the user's instructions exactly. Reply with Markdown only: no JSON, no preamble, and do not wrap the whole answer in a code fence.";

/// An additional summary of one recording, written with a template other than
/// the one used by the pipeline. One file per template, regenerating replaces it.
#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtraSummary {
    pub(crate) template_id: String,
    pub(crate) template_name: String,
    pub(crate) markdown: String,
    pub(crate) created_at: String,
}

fn summary_file(artifact_directory: &Path, template_id: &str) -> Result<PathBuf, String> {
    let valid = !template_id.is_empty()
        && template_id
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_'));

    match valid {
        true => Ok(artifact_directory
            .join(SUMMARIES_DIRECTORY)
            .join(format!("{template_id}.json"))),
        false => Err(format!("Invalid summary template id: {template_id}")),
    }
}

pub(crate) fn generate(
    chat: &ChatEndpoint,
    artifact_directory: &Path,
    template: (&str, &str),
    prompt: &str,
) -> Result<ExtraSummary, String> {
    let (template_id, template_name) = template;
    summary_file(artifact_directory, template_id)?;
    let transcript = read_transcript(artifact_directory)?;
    let reply = chat_completion(
        chat,
        SYSTEM_PROMPT,
        &format!(
            "{prompt}\n\n{}\n\nTranscript:\n```\n{transcript}\n```",
            chat.language.summary_instruction()
        ),
        0.2,
    )?;
    let markdown = clean_markdown(&reply);

    if markdown.is_empty() {
        return Err("The AI provider returned an empty summary".to_owned());
    }

    let summary = ExtraSummary {
        template_id: template_id.to_owned(),
        template_name: template_name.to_owned(),
        markdown,
        created_at: unix_timestamp().to_string(),
    };

    store(artifact_directory, &summary)?;

    Ok(summary)
}

pub(crate) fn store(artifact_directory: &Path, summary: &ExtraSummary) -> Result<(), String> {
    let file = summary_file(artifact_directory, &summary.template_id)?;

    if let Some(parent) = file.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }

    let content = serde_json::to_string_pretty(summary).map_err(|error| error.to_string())?;

    fs::write(file, content).map_err(|error| error.to_string())
}

/// Oldest first, so a new summary appears at the end of the tab list.
pub(crate) fn list(artifact_directory: &Path) -> Vec<ExtraSummary> {
    let Ok(entries) = fs::read_dir(artifact_directory.join(SUMMARIES_DIRECTORY)) else {
        return Vec::new();
    };
    let mut summaries: Vec<ExtraSummary> = entries
        .flatten()
        .filter(|entry| entry.path().extension().is_some_and(|ext| ext == "json"))
        .filter_map(|entry| fs::read_to_string(entry.path()).ok())
        .filter_map(|content| serde_json::from_str(&content).ok())
        .collect();

    summaries.sort_by(|left, right| {
        let created = |summary: &ExtraSummary| summary.created_at.parse::<u64>().unwrap_or(0);

        created(left)
            .cmp(&created(right))
            .then_with(|| left.template_id.cmp(&right.template_id))
    });

    summaries
}

pub(crate) fn delete(artifact_directory: &Path, template_id: &str) -> Result<(), String> {
    let file = summary_file(artifact_directory, template_id)?;

    match fs::remove_file(file) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error.to_string()),
        _ => Ok(()),
    }
}

/// Models sometimes wrap the whole answer in a ```markdown fence.
pub(crate) fn clean_markdown(reply: &str) -> String {
    let trimmed = reply.trim();
    let unfenced = trimmed
        .strip_prefix("```markdown")
        .or_else(|| trimmed.strip_prefix("```md"))
        .or_else(|| trimmed.strip_prefix("```"))
        .and_then(|rest| rest.trim_end().strip_suffix("```"));

    unfenced.unwrap_or(trimmed).trim().to_owned()
}
