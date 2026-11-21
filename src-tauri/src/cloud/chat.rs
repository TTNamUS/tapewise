use serde_json::Value;

use super::{authorized, endpoint, http_client, read_json_response};

/// Connection details for an OpenAI-compatible chat completions endpoint.
#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct ChatEndpoint {
    pub(crate) base_url: String,
    pub(crate) model: String,
    pub(crate) api_key: String,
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
