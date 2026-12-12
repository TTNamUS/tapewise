use std::sync::atomic::AtomicUsize;

use serde::{Deserialize, Serialize};
use tauri::{Emitter, Manager};

use crate::ai::{provider_endpoint, with_smaller_context};
use crate::ask::{
    build_messages, history_from, info_from, message_from, new_conversation_id, scope_context,
    title_from_question, AskScope, AskSource, ConversationDetail, ConversationInfo,
};
use crate::cloud::chat::chat_completion_stream;
use crate::domain::types::*;
use crate::storage::repository::AppRepository;

const ANSWER_TEMPERATURE: f64 = 0.2;
const QUESTION_REQUIRED: &str = "Type a question first";

/// Index into `BUDGET_DIVISORS` that last worked, so later questions skip the failed attempts.
static WORKING_STEP: AtomicUsize = AtomicUsize::new(0);

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AskInput {
    pub request_id: String,
    pub conversation_id: String,
    pub question: String,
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

fn conversation_info(repository: &AppRepository, id: &str) -> Result<ConversationInfo, String> {
    repository
        .conversation(id)
        .map_err(|error| error.to_string())?
        .map(info_from)
        .ok_or_else(|| "This conversation no longer exists".to_owned())
}

fn scope_json(scope: AskScope) -> Result<String, String> {
    serde_json::to_string(&scope.validated()?).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_ask_conversations(
    state: tauri::State<'_, TapewiseState>,
) -> Result<Vec<ConversationInfo>, String> {
    let repository = state.repository()?;

    Ok(repository
        .conversations()
        .map_err(|error| error.to_string())?
        .into_iter()
        .map(info_from)
        .collect())
}

#[tauri::command]
pub fn get_ask_conversation(
    id: String,
    state: tauri::State<'_, TapewiseState>,
) -> Result<ConversationDetail, String> {
    let repository = state.repository()?;
    let messages = repository
        .conversation_messages(&id)
        .map_err(|error| error.to_string())?
        .into_iter()
        .map(message_from)
        .collect();

    Ok(ConversationDetail {
        info: conversation_info(&repository, &id)?,
        messages,
    })
}

#[tauri::command]
pub fn create_ask_conversation(
    scope: AskScope,
    state: tauri::State<'_, TapewiseState>,
) -> Result<ConversationInfo, String> {
    let id = new_conversation_id();
    let json = scope_json(scope)?;
    let mut repository = state.repository()?;

    repository
        .create_conversation(&id, &json)
        .map_err(|error| error.to_string())?;

    conversation_info(&repository, &id)
}

#[tauri::command]
pub fn set_ask_scope(
    id: String,
    scope: AskScope,
    state: tauri::State<'_, TapewiseState>,
) -> Result<ConversationInfo, String> {
    let json = scope_json(scope)?;
    let mut repository = state.repository()?;

    repository
        .set_conversation_scope(&id, &json)
        .map_err(|error| error.to_string())?;

    conversation_info(&repository, &id)
}

#[tauri::command]
pub fn delete_ask_conversation(
    id: String,
    state: tauri::State<'_, TapewiseState>,
) -> Result<(), String> {
    let mut repository = state.repository()?;

    repository
        .delete_conversation(&id)
        .map_err(|error| error.to_string())
}

/// Answers one question in a conversation with the AI provider from Settings, streaming the
/// text as `ask-delta` events. Both the question and the answer (or the error) are saved.
#[tauri::command]
pub async fn ask_question(app: tauri::AppHandle, input: AskInput) -> Result<AskAnswer, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let question = input.question.trim().to_owned();

        if question.is_empty() {
            return Err(QUESTION_REQUIRED.to_owned());
        }

        let state = app.state::<TapewiseState>();
        let (scope, history) = {
            let mut repository = state.repository()?;

            provider_endpoint(&repository)?;

            let info = conversation_info(&repository, &input.conversation_id)?;
            let rows = repository
                .conversation_messages(&input.conversation_id)
                .map_err(|error| error.to_string())?;

            repository
                .add_message(&input.conversation_id, "user", &question, "[]", None)
                .map_err(|error| error.to_string())?;

            if info.title.is_empty() {
                repository
                    .set_conversation_title(&input.conversation_id, &title_from_question(&question))
                    .map_err(|error| error.to_string())?;
            }

            (info.scope, history_from(&rows))
        };

        let outcome = with_smaller_context(&WORKING_STEP, |divisor| {
            let (chat, context) = {
                let mut repository = state.repository()?;

                (
                    provider_endpoint(&repository)?,
                    scope_context(&mut repository, &scope, &question, divisor)?,
                )
            };
            let messages = build_messages(
                context.library,
                chat.language,
                &context.text,
                &history,
                &question,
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
        });
        let mut repository = state.repository()?;

        match &outcome {
            Ok(answer) => {
                let sources =
                    serde_json::to_string(&answer.sources).map_err(|error| error.to_string())?;

                repository
                    .add_message(
                        &input.conversation_id,
                        "assistant",
                        &answer.text,
                        &sources,
                        None,
                    )
                    .map_err(|error| error.to_string())?;
            }
            Err(error) => {
                repository
                    .add_message(&input.conversation_id, "assistant", "", "[]", Some(error))
                    .map_err(|failure| failure.to_string())?;
            }
        }

        outcome
    })
    .await
    .map_err(|error| format!("Ask task failed: {error}"))?
}
