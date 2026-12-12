use std::io::{BufRead, BufReader};

use serde::Serialize;
use serde_json::Value;

use super::{authorized, endpoint, http_client, read_json_response};
use crate::settings::language::OutputLanguage;

/// Connection details for an OpenAI-compatible chat completions endpoint.
#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct ChatEndpoint {
    pub(crate) base_url: String,
    pub(crate) model: String,
    pub(crate) api_key: String,
    pub(crate) language: OutputLanguage,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub(crate) struct ChatMessage {
    pub(crate) role: String,
    pub(crate) content: String,
}

impl ChatMessage {
    pub(crate) fn new(role: &str, content: &str) -> Self {
        Self {
            role: role.to_owned(),
            content: content.to_owned(),
        }
    }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) enum StreamEvent {
    Delta(String),
    Done,
    Ignore,
}

pub(crate) fn chat_completion(
    chat: &ChatEndpoint,
    system: &str,
    user: &str,
    temperature: f64,
) -> Result<String, String> {
    let body = serde_json::json!({
        "model": chat.model,
        "temperature": temperature,
        "messages": [
            { "role": "system", "content": system },
            { "role": "user", "content": user },
        ],
    });
    let response = authorized(
        http_client()?.post(endpoint(&chat.base_url, "chat/completions")),
        &chat.api_key,
    )
    .json(&body)
    .send()
    .map_err(|error| format!("AI request failed: {error}"))?;
    let value = read_json_response(response, "AI request")?;

    value
        .pointer("/choices/0/message/content")
        .and_then(Value::as_str)
        .map(str::to_owned)
        .ok_or_else(|| "AI provider returned no content".to_owned())
}

/// Reads one line of a server-sent-events chat stream.
pub(crate) fn parse_stream_line(line: &str) -> StreamEvent {
    let Some(data) = line.trim().strip_prefix("data:") else {
        return StreamEvent::Ignore;
    };
    let data = data.trim();

    if data == "[DONE]" {
        return StreamEvent::Done;
    }

    serde_json::from_str::<Value>(data)
        .ok()
        .and_then(|value| {
            value
                .pointer("/choices/0/delta/content")
                .and_then(Value::as_str)
                .filter(|text| !text.is_empty())
                .map(str::to_owned)
        })
        .map_or(StreamEvent::Ignore, StreamEvent::Delta)
}

/// Streams a chat completion, calling `on_delta` for every piece of text. Servers
/// that ignore `stream` and answer with plain JSON are handled too. Returns the full text.
pub(crate) fn chat_completion_stream(
    chat: &ChatEndpoint,
    messages: &[ChatMessage],
    temperature: f64,
    mut on_delta: impl FnMut(&str),
) -> Result<String, String> {
    let body = serde_json::json!({
        "model": chat.model,
        "temperature": temperature,
        "stream": true,
        "messages": messages,
    });
    let response = authorized(
        http_client()?.post(endpoint(&chat.base_url, "chat/completions")),
        &chat.api_key,
    )
    .json(&body)
    .send()
    .map_err(|error| format!("AI request failed: {error}"))?;
    let streamed = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| value.contains("text/event-stream"));

    if !response.status().is_success() || !streamed {
        let value = read_json_response(response, "AI request")?;
        let text = value
            .pointer("/choices/0/message/content")
            .and_then(Value::as_str)
            .map(str::to_owned)
            .ok_or_else(|| "AI provider returned no content".to_owned())?;

        on_delta(&text);

        return Ok(text);
    }

    let mut text = String::new();

    for line in BufReader::new(response).lines() {
        let line = line.map_err(|error| format!("AI stream interrupted: {error}"))?;

        match parse_stream_line(&line) {
            StreamEvent::Delta(delta) => {
                on_delta(&delta);
                text.push_str(&delta);
            }
            StreamEvent::Done => break,
            StreamEvent::Ignore => (),
        }
    }

    match text.trim().is_empty() {
        true => Err("AI provider returned no content".to_owned()),
        false => Ok(text),
    }
}
