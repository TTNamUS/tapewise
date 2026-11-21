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
    if base_url.trim().is_empty() {
        return ConnectionCheck::failed("Base URL is required");
    }

    let client = match reqwest::blocking::Client::builder()
        .timeout(CHECK_TIMEOUT)
        .build()
    {
        Ok(client) => client,
        Err(error) => return ConnectionCheck::failed(error.to_string()),
    };
    let url = endpoint(base_url, "models");
    let response = match authorized(client.get(&url), api_key).send() {
        Ok(response) => response,
        Err(error) => {
            return ConnectionCheck::failed(format!("Cannot reach {}: {error}", base_url.trim()));
        }
    };
    let status = response.status();
    let body = response.text().unwrap_or_default();

    interpret_models_response(status.as_u16(), &body, model)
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
        404 | 405 => ConnectionCheck::ok(format!(
            "Server reachable (HTTP {status}); it does not list models, so the key and model are unverified"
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
