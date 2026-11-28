pub(crate) mod placeholders;
#[cfg(test)]
mod placeholders_tests;
#[cfg(test)]
mod tests;

use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

use crate::domain::types::Recording;
use crate::storage::repository::{AppRepository, CustomTemplate};

pub(crate) const GENERAL_TEMPLATE_ID: &str = "general";
const CUSTOM_ID_PREFIX: &str = "custom-";
const NAME_LIMIT: usize = 60;
const DESCRIPTION_LIMIT: usize = 120;
const PROMPT_LIMIT: usize = 4_000;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
struct BuiltInTemplate {
    id: &'static str,
    name: &'static str,
    description: &'static str,
    prompt: &'static str,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SummaryTemplateInfo {
    pub(crate) id: String,
    pub(crate) name: String,
    pub(crate) description: String,
    pub(crate) prompt: String,
    pub(crate) built_in: bool,
    /// A built-in template whose text was edited; it can be reset.
    pub(crate) modified: bool,
    pub(crate) is_default: bool,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SummaryTemplateInput {
    pub(crate) id: Option<String>,
    pub(crate) name: String,
    pub(crate) description: String,
    pub(crate) prompt: String,
}

/// `general` is not listed here: it always uses the prompt from Settings > AI.
const BUILT_IN: [BuiltInTemplate; 5] = [
    BuiltInTemplate {
        id: "sales-call",
        name: "Sales call",
        description: "Needs, objections, budget, next steps",
        prompt: "Summarize this sales call. Use these Markdown sections: ## Overview, ## Customer needs, ## Objections and concerns, ## Budget and timeline, ## Next steps (with owners).",
    },
    BuiltInTemplate {
        id: "client-discovery",
        name: "Client discovery",
        description: "Goals, pain points, requirements, open questions",
        prompt: "Summarize this client discovery conversation. Use these Markdown sections: ## Background, ## Goals, ## Pain points, ## Requirements, ## Open questions, ## Next steps (with owners).",
    },
    BuiltInTemplate {
        id: "one-on-one",
        name: "1:1",
        description: "Updates, feedback, blockers, action items",
        prompt: "Summarize this one-on-one meeting. Use these Markdown sections: ## Updates, ## Feedback, ## Blockers, ## Career and growth, ## Action items (with owners).",
    },
    BuiltInTemplate {
        id: "standup",
        name: "Standup",
        description: "Done, doing, blocked per person",
        prompt: "Summarize this standup. For each person list what they did, what they will do next, and any blockers, as Markdown sections named after each person. End with ## Blockers to resolve.",
    },
    BuiltInTemplate {
        id: "interview",
        name: "Interview",
        description: "Candidate background, strengths, concerns, verdict",
        prompt: "Summarize this interview. Use these Markdown sections: ## Candidate background, ## Strengths, ## Concerns, ## Notable answers, ## Recommendation.",
    },
];

pub(crate) fn list_templates(
    repository: &AppRepository,
    general_prompt: &str,
) -> Result<Vec<SummaryTemplateInfo>, String> {
    let default_id = repository
        .default_template_id()
        .map_err(|error| error.to_string())?;
    let info = |id: &str, name: &str, description: &str, prompt: &str, built_in: bool| {
        SummaryTemplateInfo {
            modified: false,
            id: id.to_owned(),
            name: name.to_owned(),
            description: description.to_owned(),
            prompt: prompt.to_owned(),
            built_in,
            is_default: id == default_id,
        }
    };
    let mut templates = vec![info(
        GENERAL_TEMPLATE_ID,
        "General",
        "Your own prompt from Settings > AI",
        general_prompt,
        true,
    )];

    let stored = repository
        .custom_templates()
        .map_err(|error| error.to_string())?;

    for template in &BUILT_IN {
        let edited = stored.iter().find(|item| item.id == template.id);
        let mut entry = match edited {
            Some(edited) => info(
                template.id,
                &edited.name,
                &edited.description,
                &edited.prompt,
                true,
            ),
            None => info(
                template.id,
                template.name,
                template.description,
                template.prompt,
                true,
            ),
        };

        entry.modified = edited.is_some();
        templates.push(entry);
    }

    templates.extend(
        stored
            .iter()
            .filter(|template| template.id.starts_with(CUSTOM_ID_PREFIX))
            .map(|template| {
                info(
                    &template.id,
                    &template.name,
                    &template.description,
                    &template.prompt,
                    false,
                )
            }),
    );

    Ok(templates)
}

/// A usable template id: general, a built-in, or an existing custom template.
pub(crate) fn is_known_template(
    repository: &AppRepository,
    template_id: &str,
) -> Result<bool, String> {
    Ok(template_id == GENERAL_TEMPLATE_ID
        || BUILT_IN.iter().any(|template| template.id == template_id)
        || repository
            .custom_template(template_id)
            .map_err(|error| error.to_string())?
            .is_some())
}

/// Picks the prompt for a recording: its own template, else its folder's
/// template, else the default template, else the general prompt. Unknown ids
/// fall back to general.
pub(crate) fn prompt_for_recording(
    repository: &AppRepository,
    recording_id: &str,
    general_prompt: &str,
) -> String {
    let own = repository
        .summary_template(recording_id)
        .unwrap_or_default();
    let template_id = match own.is_empty() {
        true => repository
            .folder_template(recording_id)
            .unwrap_or_else(|| repository.default_template_id().unwrap_or_default()),
        false => own,
    };

    prompt_for_template(repository, &template_id, general_prompt)
}

/// The prompt for a recording with `{{placeholders}}` filled in.
pub(crate) fn summary_prompt_for(
    repository: &AppRepository,
    recording: &Recording,
    general_prompt: &str,
) -> String {
    let prompt = prompt_for_recording(repository, &recording.id, general_prompt);

    placeholders::fill_placeholders(&prompt, &placeholders::context_for(repository, recording))
}

pub(crate) fn prompt_for_template(
    repository: &AppRepository,
    template_id: &str,
    general_prompt: &str,
) -> String {
    let stored = repository.custom_template(template_id).ok().flatten();

    match (stored, BUILT_IN.iter().find(|item| item.id == template_id)) {
        (Some(edited), _) => edited.prompt,
        (None, Some(built_in)) => built_in.prompt.to_owned(),
        (None, None) => general_prompt.to_owned(),
    }
}

pub(crate) fn validated_template(input: &SummaryTemplateInput) -> Result<CustomTemplate, String> {
    let name = input.name.trim();
    let prompt = input.prompt.trim();

    if name.is_empty() || name.chars().count() > NAME_LIMIT {
        return Err(format!(
            "Template name is required (max {NAME_LIMIT} characters)"
        ));
    }

    if prompt.is_empty() || prompt.chars().count() > PROMPT_LIMIT {
        return Err(format!(
            "Template prompt is required (max {PROMPT_LIMIT} characters)"
        ));
    }

    let id = match input.id.as_deref() {
        Some(GENERAL_TEMPLATE_ID) => {
            return Err("Edit the General prompt in the box above instead".to_owned())
        }
        Some(id) if id.starts_with(CUSTOM_ID_PREFIX) || is_built_in(id) => id.to_owned(),
        Some(_) => return Err("Unknown template".to_owned()),
        None => new_custom_id(),
    };

    Ok(CustomTemplate {
        id,
        name: name.to_owned(),
        description: input
            .description
            .trim()
            .chars()
            .take(DESCRIPTION_LIMIT)
            .collect(),
        prompt: prompt.to_owned(),
    })
}

fn is_built_in(id: &str) -> bool {
    BUILT_IN.iter().any(|template| template.id == id)
}

fn new_custom_id() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_nanos());

    format!("{CUSTOM_ID_PREFIX}{nanos}")
}
