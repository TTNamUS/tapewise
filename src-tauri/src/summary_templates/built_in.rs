#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(super) struct BuiltInTemplate {
    pub(super) id: &'static str,
    pub(super) name: &'static str,
    pub(super) description: &'static str,
    pub(super) prompt: &'static str,
}

/// `general` is not listed here: it always uses the prompt from Settings > AI.
pub(super) const BUILT_IN: [BuiltInTemplate; 14] = [
    BuiltInTemplate {
        id: "action-items",
        name: "Action items",
        description: "Tasks with owner and deadline, decisions, open questions",
        prompt: "Extract every action item from this conversation. Use these Markdown sections: ## Action items (a table with the columns Task, Owner, Deadline, Priority; write \"-\" when something was not said and never invent owners or dates), ## Decisions made, ## Open questions, ## Follow-ups to schedule. When the transcript has timestamps, add the [mm:ss] where each item was said.",
    },
    BuiltInTemplate {
        id: "meeting-minutes",
        name: "Meeting minutes",
        description: "Formal, neutral record of the meeting",
        prompt: "Write formal meeting minutes in a neutral, third-person tone without filler. Use these Markdown sections: ## Meeting info (purpose and the participants who were named), ## Agenda and discussion (one bullet group per topic), ## Decisions, ## Action items (with owners and deadlines), ## Next meeting.",
    },
    BuiltInTemplate {
        id: "executive-brief",
        name: "Executive brief",
        description: "TL;DR, key numbers, risks, what needs a decision",
        prompt: "Write an executive brief for someone who did not attend and has two minutes. Use these Markdown sections: ## TL;DR (at most three sentences), ## Key points (at most seven bullets), ## Numbers and facts (figures, dates, names and versions that were mentioned), ## Risks and concerns, ## Needs a decision.",
    },
    BuiltInTemplate {
        id: "topic-timeline",
        name: "Topic timeline",
        description: "Topics in order with timestamps you can jump to",
        prompt: "Break the conversation into a timeline of topics. For each topic write a heading like \"### [mm:ss] Topic title\" using the timestamp from the transcript where the topic starts, followed by one to three bullets with what was said and any decision. End with ## Topics at a glance: one line per topic.",
    },
    BuiltInTemplate {
        id: "decisions-risks",
        name: "Decisions and risks",
        description: "What was decided and why, risks, assumptions",
        prompt: "Analyse the decisions and risks in this conversation. Use these Markdown sections: ## Decisions (what, why, and who decided), ## Risks and blockers (the risk, its impact, and the mitigation if one was mentioned), ## Assumptions and dependencies, ## Open questions. Only include what was actually said.",
    },
    BuiltInTemplate {
        id: "technical-notes",
        name: "Technical notes",
        description: "Design decisions, APIs and tools, problems and fixes",
        prompt: "Write technical notes of this discussion for engineers. Use these Markdown sections: ## Context, ## Technical decisions (with the reasoning and the alternatives that were considered), ## Architecture and design points, ## APIs, services and tools mentioned, ## Problems and proposed fixes, ## Tasks (with owners). Keep exact names of services, endpoints, fields, commands and versions.",
    },
    BuiltInTemplate {
        id: "qa-faq",
        name: "Questions and answers",
        description: "Every question asked, the answer, and what is unresolved",
        prompt: "Turn the conversation into questions and answers. Use these Markdown sections: ## Questions and answers (each question that was asked or clearly implied, with the answer that was given), ## Unanswered questions, ## Questions to ask next time.",
    },
    BuiltInTemplate {
        id: "learning-notes",
        name: "Learning notes",
        description: "Concepts, examples, procedures and a short quiz",
        prompt: "Write study notes for this talk, lecture or training session. Use these Markdown sections: ## Key concepts (term: short definition), ## Explanations and examples, ## Step-by-step procedures, ## Things to remember, ## Quiz (five questions, each with a short answer).",
    },
    BuiltInTemplate {
        id: "meeting-insights",
        name: "Meeting insights",
        description: "Tone, agreement and tension, recurring topics, how to improve",
        prompt: "Analyse how this conversation went. Use these Markdown sections: ## Overall tone, ## Who drove the discussion (only when speakers are named), ## Points of agreement, ## Points of disagreement or tension, ## Topics that came up repeatedly, ## Suggestions for the next meeting. Base every point on what was actually said.",
    },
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
