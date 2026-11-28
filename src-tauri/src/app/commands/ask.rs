use std::sync::atomic::{AtomicUsize, Ordering};

use serde::{Deserialize, Serialize};
use tauri::{Emitter, Manager};

use crate::ask::{
    build_messages, is_context_overflow, library_context, recording_context, AskSource, AskTurn,
    BUDGET_DIVISORS,
};
use crate::cloud::chat::{chat_completion_stream, ChatEndpoint};
use crate::domain::types::*;

const ANSWER_TEMPERATURE: f64 = 0.2;
const QUESTION_REQUIRED: &str = "Type a question first";
const TOO_LARGE: &str = "The AI model's context window is too small for this material, even after trimming it. Use a model with a larger context in Settings > AI";

/// Index into `BUDGET_DIVISORS` that last worked, so later questions skip the failed attempts.
static WORKING_STEP: AtomicUsize = AtomicUsize::new(0);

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

fn answer_once(
    app: &tauri::AppHandle,
    input: &AskInput,
    divisor: usize,
) -> Result<AskAnswer, String> {
    let state = app.state::<ActavocesState>();
    let (chat, context) = {
        let mut repository = state.repository()?;
        let settings = repository.settings().map_err(|error| error.to_string())?;

        if settings.provider_base_url.trim().is_empty() || settings.provider_model.trim().is_empty()
        {
            return Err("Set an AI provider URL and model in Settings > AI first".to_owned());
        }

        let api_key = repository
            .read_summary_provider_api_key()
            .map_err(|error| error.to_string())?
            .unwrap_or_default();
        let context = match input.recording_id.as_deref() {
            Some(id) => recording_context(&mut repository, id, &input.question, divisor)?,
            None => library_context(&mut repository, &input.question, divisor)?,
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
}

/// Tries with the full material first; when the model reports it is too much,
/// retries with less and remembers what worked.
fn answer_with_retries(app: &tauri::AppHandle, input: &AskInput) -> Result<AskAnswer, String> {
    let first = WORKING_STEP
        .load(Ordering::Relaxed)
        .min(BUDGET_DIVISORS.len() - 1);

    for (step, divisor) in BUDGET_DIVISORS.iter().enumerate().skip(first) {
        match answer_once(app, input, *divisor) {
            Ok(answer) => {
                WORKING_STEP.store(step, Ordering::Relaxed);

                return Ok(answer);
            }
            Err(error) if is_context_overflow(&error) => continue,
            Err(error) => return Err(error),
        }
    }

    Err(TOO_LARGE.to_owned())
}

/// Answers a question about one recording (or the whole library) with the AI provider
/// from Settings, streaming the text to the window as `ask-delta` events.
#[tauri::command]
pub async fn ask_question(app: tauri::AppHandle, input: AskInput) -> Result<AskAnswer, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if input.question.trim().is_empty() {
            return Err(QUESTION_REQUIRED.to_owned());
        }

        answer_with_retries(&app, &input)
    })
    .await
    .map_err(|error| format!("Ask task failed: {error}"))?
}
