use std::fs;
use std::path::Path;

use crate::artifacts::{diarized_transcript_path, raw_transcript_path, summary_path};
use crate::cloud::chat::{chat_completion, ChatEndpoint};

const TRANSCRIPT_CHAR_LIMIT: usize = 8_000;
const SYSTEM_PROMPT: &str = "You write concise, friendly follow-up emails after meetings. \
Include the key decisions and the action items with owners and dates when they are known. \
Reply with the email body only: no subject line, no preamble, no commentary.";

/// Drafts a follow-up email from the summary (or the start of the transcript).
pub(crate) fn draft_followup(
    chat: &ChatEndpoint,
    artifact_directory: &Path,
) -> Result<String, String> {
    let material = material_for(artifact_directory)?;
    let system = format!("{SYSTEM_PROMPT} {}", chat.language.instruction());
    let reply = chat_completion(chat, &system, &material, 0.4)?;
    let email = clean_followup(&reply);

    match email.is_empty() {
        true => Err("The AI provider returned an empty email".to_owned()),
        false => Ok(email),
    }
}

fn material_for(artifact_directory: &Path) -> Result<String, String> {
    let summary = fs::read_to_string(summary_path(artifact_directory)).unwrap_or_default();

    if !summary.trim().is_empty() {
        return Ok(format!("Meeting summary:\n{}", summary.trim()));
    }

    for path in [
        diarized_transcript_path(artifact_directory),
        raw_transcript_path(artifact_directory),
    ] {
        let transcript = fs::read_to_string(path).unwrap_or_default();

        if !transcript.trim().is_empty() {
            let excerpt: String = transcript
                .trim()
                .chars()
                .take(TRANSCRIPT_CHAR_LIMIT)
                .collect();

            return Ok(format!("Meeting transcript (may be cut off):\n{excerpt}"));
        }
    }

    Err("No summary or transcript is available to write an email from".to_owned())
}

/// Removes `Subject:` lines and a leading "Here is your email:" style line.
pub(crate) fn clean_followup(reply: &str) -> String {
    let mut lines: Vec<&str> = reply
        .trim()
        .lines()
        .filter(|line| !line.trim_start().to_lowercase().starts_with("subject:"))
        .collect();

    if let Some(first) = lines.first() {
        let text = first.trim();

        let lowered = text.to_lowercase();
        let is_preamble = ["here", "sure", "certainly", "below", "of course"]
            .iter()
            .any(|opener| lowered.starts_with(opener));

        if is_preamble && text.ends_with(':') {
            lines.remove(0);
        }
    }

    lines.join("\n").trim().trim_matches('`').trim().to_owned()
}
