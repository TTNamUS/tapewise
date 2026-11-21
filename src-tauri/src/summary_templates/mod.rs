#[cfg(test)]
mod tests;

use serde::Serialize;

pub(crate) const GENERAL_TEMPLATE_ID: &str = "general";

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

pub(crate) fn list_templates() -> Vec<SummaryTemplateInfo> {
    std::iter::once(SummaryTemplateInfo {
        id: GENERAL_TEMPLATE_ID.to_owned(),
        name: "General".to_owned(),
        description: "Your own prompt from Settings > AI".to_owned(),
    })
    .chain(BUILT_IN.iter().map(|template| SummaryTemplateInfo {
        id: template.id.to_owned(),
        name: template.name.to_owned(),
        description: template.description.to_owned(),
    }))
    .collect()
}

pub(crate) fn is_known_template(template_id: &str) -> bool {
    template_id == GENERAL_TEMPLATE_ID || BUILT_IN.iter().any(|template| template.id == template_id)
}

/// Unknown or empty ids fall back to the general prompt from Settings.
pub(crate) fn resolve_prompt(template_id: &str, general_prompt: &str) -> String {
    BUILT_IN
        .iter()
        .find(|template| template.id == template_id)
        .map_or_else(
            || general_prompt.to_owned(),
            |template| template.prompt.to_owned(),
        )
}
