//! Building blocks shared by every AI feature (summary, clean-up, follow-up email, Ask, ...).
//!
//! A feature reads the provider with `provider_endpoint`, builds its material within a size
//! budget, calls `chat_completion` / `chat_completion_stream` from `cloud::chat`, and wraps the
//! call in `with_smaller_context` so a model with a small context window still answers.

#[cfg(test)]
mod tests;

use std::sync::atomic::{AtomicUsize, Ordering};

use crate::cloud::chat::ChatEndpoint;
use crate::storage::repository::AppRepository;

pub(crate) const NOT_CONFIGURED: &str = "Set an AI provider URL and model in Settings > AI first";
pub(crate) const CONTEXT_TOO_SMALL: &str = "The AI model's context window is too small for this material, even after trimming it. Use a model with a larger context in Settings > AI";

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

/// The chat endpoint from Settings > AI, or an error asking the user to set it up.
pub(crate) fn provider_endpoint(repository: &AppRepository) -> Result<ChatEndpoint, String> {
    let settings = repository.settings().map_err(|error| error.to_string())?;

    if settings.provider_base_url.trim().is_empty() || settings.provider_model.trim().is_empty() {
        return Err(NOT_CONFIGURED.to_owned());
    }

    let api_key = repository
        .read_summary_provider_api_key()
        .map_err(|error| error.to_string())?
        .unwrap_or_default();

    Ok(ChatEndpoint {
        base_url: settings.provider_base_url,
        model: settings.provider_model,
        api_key,
        language: settings.output_language,
    })
}

/// True when an AI provider error says the request was larger than the model's context.
pub(crate) fn is_context_overflow(error: &str) -> bool {
    let error = error.to_lowercase();

    (error.contains("400") || error.contains("413"))
        && OVERFLOW_HINTS.iter().any(|hint| error.contains(hint))
}

/// Runs `attempt(divisor)` with the full material first and with less each time the
/// provider reports a context overflow. `working_step` remembers which step last worked
/// so later calls skip the failed ones. Other errors are returned straight away.
pub(crate) fn with_smaller_context<T>(
    working_step: &AtomicUsize,
    mut attempt: impl FnMut(usize) -> Result<T, String>,
) -> Result<T, String> {
    let first = working_step
        .load(Ordering::Relaxed)
        .min(BUDGET_DIVISORS.len() - 1);

    for (step, divisor) in BUDGET_DIVISORS.iter().enumerate().skip(first) {
        match attempt(*divisor) {
            Ok(value) => {
                working_step.store(step, Ordering::Relaxed);

                return Ok(value);
            }
            Err(error) if is_context_overflow(&error) => continue,
            Err(error) => return Err(error),
        }
    }

    Err(CONTEXT_TOO_SMALL.to_owned())
}
