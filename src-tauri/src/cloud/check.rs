use std::time::Duration;

use serde::Serialize;

use super::{authorized, endpoint};

const CHECK_TIMEOUT: Duration = Duration::from_secs(15);

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ConnectionCheck {
    pub(crate) ok: bool,
    pub(crate) message: String,
}

impl ConnectionCheck {
    fn ok(message: impl Into<String>) -> Self {
        Self {
            ok: true,
            message: message.into(),
        }
    }

    fn failed(message: impl Into<String>) -> Self {
        Self {
            ok: false,
            message: message.into(),
        }
    }
}

/// Probes an OpenAI-compatible server with `GET {base}/models`: reachability,
/// API key validity and (when the server lists models) model availability.
pub(crate) fn check_connection(base_url: &str, model: &str, api_key: &str) -> ConnectionCheck {
    send_probe(base_url, api_key, "models", false)
        .map(|(status, body)| interpret_models_response(status, &body, model))
        .unwrap_or_else(|failure| failure)
}

/// Probes the real `POST {base}/audio/transcriptions` route with an empty body.
/// Servers answer 4xx validation errors when the route exists, 404 when the
/// base URL is wrong, and 401/403 when the key is rejected. Many speech
/// servers (e.g. sherpa-onnx wrappers) have no `/models` route at all.
pub(crate) fn check_transcription_connection(base_url: &str, api_key: &str) -> ConnectionCheck {
    send_probe(base_url, api_key, "audio/transcriptions", true)
        .map(|(status, _)| interpret_transcription_probe(status))
        .unwrap_or_else(|failure| failure)
}

fn send_probe(
    base_url: &str,
    api_key: &str,
    path: &str,
    post: bool,
) -> Result<(u16, String), ConnectionCheck> {
    if base_url.trim().is_empty() {
        return Err(ConnectionCheck::failed("Base URL is required"));
    }

    let client = reqwest::blocking::Client::builder()
        .timeout(CHECK_TIMEOUT)
        .build()
        .map_err(|error| ConnectionCheck::failed(error.to_string()))?;
    let url = endpoint(base_url, path);
    let request = match post {
        true => client.post(&url),
        false => client.get(&url),
    };
    let response = authorized(request, api_key).send().map_err(|error| {
        ConnectionCheck::failed(format!("Cannot reach {}: {error}", base_url.trim()))
    })?;
    let status = response.status().as_u16();

    Ok((status, response.text().unwrap_or_default()))
}

pub(crate) fn interpret_transcription_probe(status: u16) -> ConnectionCheck {
    match status {
        401 | 403 => ConnectionCheck::failed(format!("API key rejected (HTTP {status})")),
        404 | 405 => ConnectionCheck::failed(format!(
            "Transcription endpoint not found (HTTP {status}). Check the Base URL, it usually ends with /v1"
        )),
        200..=299 | 400 | 415 | 422 => {
            ConnectionCheck::ok("Transcription endpoint reachable (model is not verified)")
        }
        _ => ConnectionCheck::failed(format!("Server answered HTTP {status}")),
    }
}

pub(crate) fn interpret_models_response(status: u16, body: &str, model: &str) -> ConnectionCheck {
    match status {
        401 | 403 => ConnectionCheck::failed(format!("API key rejected (HTTP {status})")),
        200..=299 => match listed_models(body) {
            Some(models) if model.trim().is_empty() || models_contain(&models, model) => {
                ConnectionCheck::ok("Connected")
            }
            Some(_) => ConnectionCheck::failed(format!(
                "Connected, but model \"{}\" is not available on this server",
                model.trim()
            )),
            None => ConnectionCheck::ok("Connected (server does not list models)"),
        },
        404 | 405 => ConnectionCheck::failed(format!(
            "Models endpoint not found (HTTP {status}). Check the Base URL, it usually ends with /v1"
        )),
        _ => ConnectionCheck::failed(format!("Server answered HTTP {status}")),
    }
}

fn listed_models(body: &str) -> Option<Vec<String>> {
    let value: serde_json::Value = serde_json::from_str(body).ok()?;
    let items = value
        .get("data")
        .or_else(|| value.get("models"))?
        .as_array()?;

    Some(
        items
            .iter()
            .filter_map(|item| {
                item.get("id")
                    .or_else(|| item.get("name"))
                    .and_then(|name| name.as_str())
                    .map(str::to_owned)
            })
            .collect(),
    )
}

fn models_contain(models: &[String], model: &str) -> bool {
    let wanted = model.trim();

    models
        .iter()
        .any(|listed| listed == wanted || listed.strip_suffix(":latest") == Some(wanted))
}
