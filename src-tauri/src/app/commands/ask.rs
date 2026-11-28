use serde::{Deserialize, Serialize};
use tauri::{Emitter, Manager};

use crate::ask::{
    build_messages, library_context, recording_context, AskContext, AskSource, AskTurn,
};
use crate::cloud::chat::{chat_completion_stream, ChatEndpoint};
use crate::domain::types::*;

const ANSWER_TEMPERATURE: f64 = 0.2;
const QUESTION_REQUIRED: &str = "Type a question first";

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AskInput {
    pub request_id: String,
    /// `None` asks across the whole library.
    pub recording_id: Option<String>,
    pub question: String,
    pub history: Vec<AskTurn>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AskAnswer {
    pub text: String,
    pub sources: Vec<AskSource>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AskDelta {
    request_id: String,
    delta: String,
}

/// Answers a question about one recording (or the whole library) with the AI provider
/// from Settings, streaming the text to the window as `ask-delta` events.
#[tauri::command]
pub async fn ask_question(app: tauri::AppHandle, input: AskInput) -> Result<AskAnswer, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if input.question.trim().is_empty() {
            return Err(QUESTION_REQUIRED.to_owned());
        }

        let state = app.state::<ActavocesState>();
        let (chat, context) = {
            let mut repository = state.repository()?;
            let settings = repository.settings().map_err(|error| error.to_string())?;

            if settings.provider_base_url.trim().is_empty()
                || settings.provider_model.trim().is_empty()
            {
                return Err("Set an AI provider URL and model in Settings > AI first".to_owned());
            }

            let api_key = repository
                .read_summary_provider_api_key()
                .map_err(|error| error.to_string())?
                .unwrap_or_default();
            let context: AskContext = match input.recording_id.as_deref() {
                Some(id) => recording_context(&mut repository, id, &input.question)?,
                None => library_context(&mut repository, &input.question)?,
            };

            (
                ChatEndpoint {
                    base_url: settings.provider_base_url,
                    model: settings.provider_model,
                    api_key,
                },
                context,
            )
        };
        let messages = build_messages(
            input.recording_id.is_none(),
            &context.text,
            &input.history,
            &input.question,
        );
        let text = chat_completion_stream(&chat, &messages, ANSWER_TEMPERATURE, |delta| {
            let _ = app.emit(
                "ask-delta",
                AskDelta {
                    request_id: input.request_id.clone(),
                    delta: delta.to_owned(),
                },
            );
        })?;

        Ok(AskAnswer {
            text,
            sources: context.sources,
        })
    })
    .await
    .map_err(|error| format!("Ask task failed: {error}"))?
}
