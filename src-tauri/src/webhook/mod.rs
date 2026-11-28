#[cfg(test)]
mod tests;

use std::fs;
use std::path::Path;
use std::time::Duration;

use serde_json::{json, Value};

use crate::artifacts::summary_path;
use crate::ask::clock_label;
use crate::cloud::cleanup::{read_cleaned_lines, source_lines};
use crate::storage::repository::AppRepository;

const URL_LIMIT: usize = 500;
const TRANSCRIPT_CHAR_LIMIT: usize = 100_000;
const REQUEST_TIMEOUT: Duration = Duration::from_secs(20);

/// Accepts an empty URL (webhook off) or an http(s) URL.
pub(crate) fn validated_url(url: &str) -> Result<String, String> {
    let url = url.trim();

    if url.is_empty() {
        return Ok(String::new());
    }

    if url.chars().count() > URL_LIMIT || url.chars().any(char::is_whitespace) {
        return Err("The webhook URL is not valid".to_owned());
    }

    match url.starts_with("http://") || url.starts_with("https://") {
        true => Ok(url.to_owned()),
        false => Err("The webhook URL must start with http:// or https://".to_owned()),
    }
}

fn transcript_text(directory: &Path) -> String {
    let cleaned = read_cleaned_lines(directory);
    let lines = match cleaned.is_empty() {
        true => source_lines(directory).unwrap_or_default(),
        false => cleaned,
    };

    lines
        .iter()
        .map(|line| match line.speaker.as_deref() {
            Some(speaker) if !speaker.is_empty() => {
                format!("[{}] {speaker}: {}", clock_label(line.start), line.text)
            }
            _ => format!("[{}] {}", clock_label(line.start), line.text),
        })
        .collect::<Vec<_>>()
        .join("\n")
        .chars()
        .take(TRANSCRIPT_CHAR_LIMIT)
        .collect()
}

/// The JSON a webhook receives when a recording has been processed.
pub(crate) fn completed_payload(
    repository: &AppRepository,
    recording_id: &str,
) -> Result<Value, String> {
    let recording = repository
        .recording_by_id(recording_id)
        .map_err(|error| error.to_string())?
        .ok_or_else(|| format!("Recording {recording_id} was not found"))?;
    let directory = Path::new(&recording.artifact_directory);
    let summary = fs::read_to_string(summary_path(directory)).unwrap_or_default();
    let transcript = transcript_text(directory);
    let folder = repository
        .folder_name_of(recording_id)
        .map_err(|error| error.to_string())?;
    let tags = repository
        .tags_of(recording_id)
        .map_err(|error| error.to_string())?;
    let highlights: Vec<Value> = repository
        .highlights(recording_id)
        .map_err(|error| error.to_string())?
        .into_iter()
        .map(|highlight| json!({ "seconds": highlight.seconds, "note": highlight.note }))
        .collect();

    Ok(json!({
        "event": "recording.completed",
        "recording": {
            "id": recording.id,
            "title": recording.title,
            "startedAt": recording.started_at,
            "durationSeconds": recording.duration_seconds,
            "folder": folder,
            "tags": tags,
        },
        "summary": (!summary.trim().is_empty()).then_some(summary),
        "transcript": (!transcript.is_empty()).then_some(transcript),
        "highlights": highlights,
    }))
}

pub(crate) fn test_payload() -> Value {
    json!({ "event": "webhook.test", "message": "ActaVoces can reach this webhook" })
}

/// Posts a JSON payload; any non-2xx answer is an error. Returns the HTTP status.
pub(crate) fn post_json(url: &str, payload: &Value) -> Result<u16, String> {
    let response = reqwest::blocking::Client::builder()
        .timeout(REQUEST_TIMEOUT)
        .build()
        .map_err(|error| error.to_string())?
        .post(url)
        .json(payload)
        .send()
        .map_err(|error| format!("Webhook request failed: {error}"))?;
    let status = response.status();

    match status.is_success() {
        true => Ok(status.as_u16()),
        false => Err(format!("The webhook answered {status}")),
    }
}
