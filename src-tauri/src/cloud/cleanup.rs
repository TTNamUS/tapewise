use std::collections::HashMap;
use std::fs;
use std::path::Path;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::artifacts::{
    cleaned_transcript_path, meta_directory, raw_segments_path, speaker_labeled_utterances_path,
};
use crate::cloud::chat::{chat_completion, ChatEndpoint};

const BATCH_CHAR_LIMIT: usize = 6_000;
const SYSTEM_PROMPT: &str = "You clean up automatic speech recognition transcripts. \
For every numbered input line, return the same line with punctuation, capitalization and obvious recognition mistakes fixed and filler words removed. \
Keep the original language. Never translate, summarize, merge, split, reorder, add or drop lines. \
Reply with exactly one line per input in the format `[id] text` and nothing else.";

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub(crate) struct CleanedLine {
    pub(crate) start: f64,
    pub(crate) end: f64,
    pub(crate) speaker: Option<String>,
    pub(crate) text: String,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
struct CleanedTranscriptArtifact {
    lines: Vec<CleanedLine>,
}

/// Rewrites the transcript through the chat model and stores the result next
/// to the untouched raw transcript. Returns the number of lines changed.
pub(crate) fn cleanup_transcript(
    chat: &ChatEndpoint,
    artifact_directory: &Path,
    context: &str,
) -> Result<usize, String> {
    let source = source_lines(artifact_directory)?;

    if source.is_empty() {
        return Err("No transcript is available to clean up".to_owned());
    }

    let mut cleaned = source.clone();

    for batch in batches(&source) {
        let message = user_message(&source, &batch, context);
        let reply = chat_completion(chat, SYSTEM_PROMPT, &message, 0.1)?;

        for (id, text) in parse_cleanup_reply(&reply) {
            if let Some(line) = cleaned.get_mut(id).filter(|_| batch.contains(&id)) {
                line.text = text;
            }
        }
    }

    let changed = cleaned
        .iter()
        .zip(&source)
        .filter(|(after, before)| after.text != before.text)
        .count();

    fs::create_dir_all(meta_directory(artifact_directory)).map_err(|error| error.to_string())?;
    fs::write(
        cleaned_transcript_path(artifact_directory),
        serde_json::to_string_pretty(&CleanedTranscriptArtifact { lines: cleaned })
            .map_err(|error| error.to_string())?,
    )
    .map_err(|error| error.to_string())?;

    Ok(changed)
}

pub(crate) fn read_cleaned_lines(artifact_directory: &Path) -> Vec<CleanedLine> {
    fs::read_to_string(cleaned_transcript_path(artifact_directory))
        .ok()
        .and_then(|json| serde_json::from_str::<CleanedTranscriptArtifact>(&json).ok())
        .map(|artifact| artifact.lines)
        .unwrap_or_default()
}

/// Speaker-labelled utterances when diarization ran, otherwise raw segments.
pub(crate) fn source_lines(artifact_directory: &Path) -> Result<Vec<CleanedLine>, String> {
    let utterances = fs::read_to_string(speaker_labeled_utterances_path(artifact_directory))
        .ok()
        .and_then(|json| serde_json::from_str::<Value>(&json).ok())
        .map(|value| lines_from(&value, "utterances", true))
        .unwrap_or_default();

    if !utterances.is_empty() {
        return Ok(utterances);
    }

    let segments = fs::read_to_string(raw_segments_path(artifact_directory))
        .ok()
        .and_then(|json| serde_json::from_str::<Value>(&json).ok())
        .map(|value| lines_from(&value, "segments", false))
        .unwrap_or_default();

    Ok(segments)
}

fn lines_from(value: &Value, key: &str, with_speaker: bool) -> Vec<CleanedLine> {
    value
        .get(key)
        .and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .filter_map(|item| {
                    let text = item.get("text")?.as_str()?.trim();

                    (!text.is_empty()).then(|| CleanedLine {
                        start: item.get("start").and_then(Value::as_f64).unwrap_or(0.0),
                        end: item.get("end").and_then(Value::as_f64).unwrap_or(0.0),
                        speaker: with_speaker
                            .then(|| item.get("speaker").and_then(Value::as_str))
                            .flatten()
                            .map(str::to_owned),
                        text: text.to_owned(),
                    })
                })
                .collect()
        })
        .unwrap_or_default()
}

/// Splits line indexes into batches that stay under the prompt size limit.
fn batches(lines: &[CleanedLine]) -> Vec<Vec<usize>> {
    let mut batches: Vec<Vec<usize>> = vec![Vec::new()];
    let mut size = 0;

    for (index, line) in lines.iter().enumerate() {
        if size > 0 && size + line.text.len() > BATCH_CHAR_LIMIT {
            batches.push(Vec::new());
            size = 0;
        }
        size += line.text.len();
        if let Some(batch) = batches.last_mut() {
            batch.push(index);
        }
    }

    batches
}

fn user_message(lines: &[CleanedLine], batch: &[usize], context: &str) -> String {
    let hint = match context.trim() {
        "" => String::new(),
        context => format!(
            "Names and terms that may appear: {}\n\n",
            context.lines().collect::<Vec<_>>().join(", ")
        ),
    };
    let body = batch
        .iter()
        .map(|&index| format!("[{index}] {}", lines[index].text.replace('\n', " ")))
        .collect::<Vec<_>>()
        .join("\n");

    format!("{hint}Lines:\n{body}")
}

/// Parses `[id] text` lines, ignoring prose, unknown shapes and empty text.
pub(crate) fn parse_cleanup_reply(reply: &str) -> HashMap<usize, String> {
    reply
        .lines()
        .filter_map(|line| {
            let rest = line.trim().strip_prefix('[')?;
            let (id, text) = rest.split_once(']')?;
            let text = text.trim();

            (!text.is_empty())
                .then(|| {
                    id.trim()
                        .parse::<usize>()
                        .ok()
                        .map(|id| (id, text.to_owned()))
                })
                .flatten()
        })
        .collect()
}
