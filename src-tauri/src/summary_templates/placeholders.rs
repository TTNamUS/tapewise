use crate::domain::types::Recording;
use crate::storage::repository::AppRepository;

/// Values a template prompt can reference as `{{title}}`, `{{date}}`, ...
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub(crate) struct PromptContext {
    pub(crate) title: String,
    pub(crate) date: String,
    pub(crate) time: String,
    pub(crate) duration: String,
    pub(crate) speakers: String,
}

impl PromptContext {
    fn value(&self, key: &str) -> Option<&str> {
        match key {
            "title" => Some(&self.title),
            "date" => Some(&self.date),
            "time" => Some(&self.time),
            "duration" => Some(&self.duration),
            "speakers" => Some(&self.speakers),
            _ => None,
        }
    }
}

pub(crate) fn context_for(repository: &AppRepository, recording: &Recording) -> PromptContext {
    let (date, time) = recording
        .started_at
        .parse::<i64>()
        .ok()
        .and_then(|seconds| repository.local_date_time(seconds))
        .unwrap_or_default();
    let speakers: Vec<&str> = recording
        .speaker_labels
        .iter()
        .map(|speaker| speaker.name.as_str())
        .collect();

    PromptContext {
        title: recording.title.clone(),
        date,
        time,
        duration: recording
            .duration_seconds
            .map(duration_label)
            .unwrap_or_default(),
        speakers: speakers.join(", "),
    }
}

pub(crate) fn duration_label(seconds: u64) -> String {
    let minutes = seconds.div_ceil(60).max(1);

    match minutes >= 60 {
        true => format!("{}h {:02}m", minutes / 60, minutes % 60),
        false => format!("{minutes} min"),
    }
}

/// Replaces known `{{name}}` placeholders (case-insensitive, spaces allowed);
/// anything unknown is left exactly as written.
pub(crate) fn fill_placeholders(prompt: &str, context: &PromptContext) -> String {
    let mut output = String::with_capacity(prompt.len());
    let mut rest = prompt;

    while let Some(start) = rest.find("{{") {
        output.push_str(&rest[..start]);

        let after = &rest[start + 2..];
        let Some(end) = after.find("}}") else {
            rest = &rest[start..];
            break;
        };
        let key = after[..end].trim().to_lowercase();

        match context.value(&key) {
            Some(value) => output.push_str(value),
            None => output.push_str(&rest[start..start + 2 + end + 2]),
        }

        rest = &after[end + 2..];
    }

    output.push_str(rest);

    output
}
