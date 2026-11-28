mod context;
#[cfg(test)]
mod tests;

use serde::{Deserialize, Serialize};

use crate::cloud::chat::ChatMessage;

pub(crate) use context::{library_context, recording_context};

/// How much less material to send on each retry after the model says it is too much.
pub(crate) const BUDGET_DIVISORS: [usize; 4] = [1, 2, 4, 8];

const OVERFLOW_HINTS: [&str; 10] = [
    "context length",
    "context_length",
    "context window",
    "maximum context",
    "too many tokens",
    "token limit",
    "input is too long",
    "prompt is too long",
    "reduce the length",
    "max_model_len",
];
const MAX_TERMS: usize = 12;
const MAX_HISTORY_TURNS: usize = 8;
const TURN_CHAR_LIMIT: usize = 4_000;
const QUESTION_CHAR_LIMIT: usize = 2_000;

const STOP_WORDS: &[&str] = &[
    "là",
    "gì",
    "nào",
    "sao",
    "cho",
    "với",
    "the",
    "and",
    "for",
    "with",
    "what",
    "which",
    "who",
    "whom",
    "when",
    "where",
    "why",
    "how",
    "are",
    "was",
    "were",
    "been",
    "does",
    "did",
    "you",
    "they",
    "this",
    "that",
    "these",
    "those",
    "about",
    "from",
    "any",
    "all",
    "can",
    "could",
    "should",
    "would",
    "there",
    "their",
    "our",
    "your",
    "said",
    "say",
    "tell",
    "discuss",
    "discussed",
    "talk",
    "talked",
    "mention",
    "mentioned",
    "have",
    "has",
    "had",
    "not",
    "but",
    "into",
    "than",
    "then",
    "also",
    "last",
    "meeting",
    "recording",
    "call",
    "của",
    "và",
    "những",
    "được",
    "không",
    "trong",
];

const RECORDING_SYSTEM: &str = "You answer questions about one recorded conversation using only the transcript and summary provided. \
Cite the moments you rely on with their timestamps exactly as written in the transcript, for example [12:05]. \
If the answer is not in the material, say so plainly instead of guessing. \
Answer in the language of the question, concisely, using Markdown lists when it helps.";

const LIBRARY_SYSTEM: &str = "You answer questions across a library of recorded conversations using only the excerpts provided. \
Every source is tagged like S1, S2. Cite the moments you rely on as the tag plus the timestamp from the excerpt, for example [S2 14:05]. \
If the answer is not in the excerpts, say so plainly instead of guessing, and never invent sources. \
Answer in the language of the question, concisely, using Markdown lists when it helps.";

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AskSource {
    pub(crate) tag: String,
    pub(crate) recording_id: String,
    pub(crate) title: String,
}

#[derive(Clone, Debug, Deserialize)]
pub struct AskTurn {
    pub(crate) role: String,
    pub(crate) content: String,
}

/// Material handed to the model plus the sources it may cite.
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub(crate) struct AskContext {
    pub(crate) text: String,
    pub(crate) sources: Vec<AskSource>,
}

/// One letter, or two plain ASCII letters (we, is, of): never useful as a search term.
fn is_too_short(word: &str) -> bool {
    let length = word.chars().count();

    length < 2
        || (length == 2
            && word
                .chars()
                .all(|character| character.is_ascii_alphabetic()))
}

/// True when an AI provider error says the request was larger than the model's context.
pub(crate) fn is_context_overflow(error: &str) -> bool {
    let error = error.to_lowercase();

    (error.contains("400") || error.contains("413"))
        && OVERFLOW_HINTS.iter().any(|hint| error.contains(hint))
}

/// Words of a question worth searching for: lowercase, deduplicated, no filler.
pub(crate) fn search_terms(question: &str) -> Vec<String> {
    let mut terms: Vec<String> = Vec::new();

    for word in question.split(|character: char| !character.is_alphanumeric()) {
        let word = word.to_lowercase();

        if is_too_short(&word) || STOP_WORDS.contains(&word.as_str()) || terms.contains(&word) {
            continue;
        }

        terms.push(word);
    }

    terms.truncate(MAX_TERMS);

    terms
}

/// FTS5 query matching any of the terms.
pub(crate) fn any_term_query(terms: &[String]) -> Option<String> {
    match terms.is_empty() {
        true => None,
        false => Some(
            terms
                .iter()
                .map(|term| format!("\"{term}\""))
                .collect::<Vec<_>>()
                .join(" OR "),
        ),
    }
}

pub(crate) fn clock_label(seconds: f64) -> String {
    let total = seconds.max(0.0) as u64;
    let (hours, minutes, rest) = (total / 3600, (total % 3600) / 60, total % 60);

    match hours > 0 {
        true => format!("{hours}:{minutes:02}:{rest:02}"),
        false => format!("{minutes}:{rest:02}"),
    }
}

pub(crate) fn system_prompt(library: bool) -> &'static str {
    match library {
        true => LIBRARY_SYSTEM,
        false => RECORDING_SYSTEM,
    }
}

/// System prompt, the material, recent turns and the new question as chat messages.
pub(crate) fn build_messages(
    library: bool,
    context: &str,
    history: &[AskTurn],
    question: &str,
) -> Vec<ChatMessage> {
    // Strict chat templates (vLLM, Mistral, ...) accept a single system message at the
    // very start, then user/assistant turns that alternate beginning with the user.
    let mut messages = vec![ChatMessage::new(
        "system",
        &format!("{}\n\nMaterial:\n\n{context}", system_prompt(library)),
    )];
    let recent = history.len().saturating_sub(MAX_HISTORY_TURNS);
    let question: String = question.trim().chars().take(QUESTION_CHAR_LIMIT).collect();
    let turns = history[recent..]
        .iter()
        .filter_map(|turn| {
            let role = match turn.role.as_str() {
                "assistant" => "assistant",
                "user" => "user",
                _ => return None,
            };
            let content: String = turn.content.chars().take(TURN_CHAR_LIMIT).collect();

            (!content.trim().is_empty()).then_some((role, content))
        })
        .chain([("user", question)]);

    for (role, content) in turns {
        match messages.last_mut() {
            Some(last) if last.role == role => {
                last.content.push_str("\n\n");
                last.content.push_str(&content);
            }
            Some(last) if last.role == "system" && role == "assistant" => (),
            _ => messages.push(ChatMessage::new(role, &content)),
        }
    }

    messages
}
