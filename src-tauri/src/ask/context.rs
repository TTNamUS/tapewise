use std::fs;
use std::path::Path;

use crate::artifacts::summary_path;
use crate::search::{backfill_index, reindex_recording};
use crate::storage::repository::{AppRepository, IndexLine};

use super::scope::{AskScope, ResolvedScope};
use super::{any_term_query, clock_label, search_terms, AskContext, AskSource};

const RECORDING_BUDGET: usize = 40_000;
const LIBRARY_BUDGET: usize = 28_000;
const MIN_BUDGET: usize = 3_000;
const MAX_LIBRARY_RECORDINGS: usize = 6;
const MAX_HITS_PER_RECORDING: usize = 6;
const HIT_NEIGHBOURS: usize = 2;
const SEARCH_LIMIT: usize = 40;
const RECORDING_SUMMARY_LIMIT: usize = 2_000;
const LIBRARY_SUMMARY_LIMIT: usize = 800;
const FALLBACK_RECORDINGS: usize = 5;
const FALLBACK_SUMMARY_LIMIT: usize = 1_500;

/// The character budget divided by `divisor` (used to retry with less material).
fn scaled(base: usize, divisor: usize) -> usize {
    (base / divisor.max(1)).max(MIN_BUDGET)
}

fn render_line(line: &IndexLine) -> String {
    match line.speaker.is_empty() {
        true => format!("[{}] {}", clock_label(line.start_seconds), line.text),
        false => format!(
            "[{}] {}: {}",
            clock_label(line.start_seconds),
            line.speaker,
            line.text
        ),
    }
}

fn line_size(line: &IndexLine) -> usize {
    line.text.chars().count() + line.speaker.chars().count() + 12
}

/// Renders the chosen line indexes in order, marking skipped stretches with an ellipsis.
pub(crate) fn render_selection(lines: &[IndexLine], chosen: &[usize]) -> String {
    let mut output: Vec<String> = Vec::new();
    let mut previous: Option<usize> = None;

    for &index in chosen {
        if previous.is_some_and(|last| index != last + 1) {
            output.push("…".to_owned());
        }

        output.push(render_line(&lines[index]));
        previous = Some(index);
    }

    output.join("\n")
}

/// Picks the lines to show within `budget` characters: everything when it fits,
/// else the lines matching the terms (with neighbours), else an even sample.
pub(crate) fn select_lines(lines: &[IndexLine], terms: &[String], budget: usize) -> Vec<usize> {
    let total: usize = lines.iter().map(line_size).sum();

    if total <= budget {
        return (0..lines.len()).collect();
    }

    let mut scored: Vec<(usize, usize)> = lines
        .iter()
        .enumerate()
        .map(|(index, line)| {
            let text = line.text.to_lowercase();

            (
                index,
                terms
                    .iter()
                    .filter(|term| text.contains(term.as_str()))
                    .count(),
            )
        })
        .filter(|(_, score)| *score > 0)
        .collect();

    scored.sort_by(|left, right| right.1.cmp(&left.1).then(left.0.cmp(&right.0)));

    let mut taken = vec![false; lines.len()];
    let mut used = 0;

    if scored.is_empty() {
        let stride = total.div_ceil(budget).max(1);

        for index in (0..lines.len()).step_by(stride) {
            taken[index] = true;
        }
    }

    'hits: for (index, _) in scored {
        let from = index.saturating_sub(HIT_NEIGHBOURS);
        let to = (index + HIT_NEIGHBOURS).min(lines.len() - 1);

        for neighbour in from..=to {
            if taken[neighbour] {
                continue;
            }

            if used + line_size(&lines[neighbour]) > budget {
                break 'hits;
            }

            used += line_size(&lines[neighbour]);
            taken[neighbour] = true;
        }
    }

    (0..lines.len()).filter(|index| taken[*index]).collect()
}

fn summary_text(directory: &str, limit: usize) -> String {
    fs::read_to_string(summary_path(Path::new(directory)))
        .unwrap_or_default()
        .trim()
        .chars()
        .take(limit)
        .collect()
}

fn indexed_lines(
    repository: &mut AppRepository,
    recording_id: &str,
) -> Result<Vec<IndexLine>, String> {
    if !repository
        .is_recording_indexed(recording_id)
        .map_err(|error| error.to_string())?
    {
        reindex_recording(repository, recording_id)?;
    }

    repository
        .transcript_lines(recording_id)
        .map_err(|error| error.to_string())
}

/// The summary and transcript (or the relevant parts of a long one) of one recording.
pub(crate) fn recording_context(
    repository: &mut AppRepository,
    recording_id: &str,
    question: &str,
    divisor: usize,
) -> Result<AskContext, String> {
    let recording = repository
        .recording_by_id(recording_id)
        .map_err(|error| error.to_string())?
        .ok_or_else(|| format!("Recording {recording_id} was not found"))?;
    let lines = indexed_lines(repository, recording_id)?;
    let summary = summary_text(&recording.artifact_directory, RECORDING_SUMMARY_LIMIT);

    if lines.is_empty() && summary.is_empty() {
        return Err("This recording has no transcript or summary yet".to_owned());
    }

    let chosen = select_lines(
        &lines,
        &search_terms(question),
        scaled(RECORDING_BUDGET, divisor),
    );
    let mut text = format!("Recording: \"{}\"\n", recording.title);

    if !summary.is_empty() {
        text.push_str(&format!("\nSummary:\n{summary}\n"));
    }

    text.push_str(&format!(
        "\nTranscript:\n{}",
        render_selection(&lines, &chosen)
    ));

    Ok(AskContext {
        text,
        sources: vec![AskSource {
            tag: "S1".to_owned(),
            recording_id: recording.id,
            title: recording.title,
        }],
        library: false,
    })
}

fn recent_recordings(repository: &AppRepository) -> Result<Vec<(String, String, String)>, String> {
    let mut recordings = repository
        .snapshot()
        .map_err(|error| error.to_string())?
        .recordings;

    recordings.sort_by(|left, right| {
        right
            .started_at
            .parse::<u64>()
            .unwrap_or(0)
            .cmp(&left.started_at.parse::<u64>().unwrap_or(0))
    });

    Ok(recordings
        .into_iter()
        .map(|recording| (recording.id, recording.title, recording.artifact_directory))
        .collect())
}

/// Excerpts from the recordings that best match the question across the whole library.
pub(crate) fn library_context(
    repository: &mut AppRepository,
    question: &str,
    divisor: usize,
    only: Option<&[String]>,
) -> Result<AskContext, String> {
    backfill_index(repository)?;

    let terms = search_terms(question);
    let hits = match any_term_query(&terms) {
        Some(query) => repository
            .search_transcripts_in(&query, only, SEARCH_LIMIT)
            .map_err(|error| error.to_string())?,
        None => Vec::new(),
    };

    let mut order: Vec<String> = Vec::new();

    for hit in &hits {
        if !order.contains(&hit.recording_id) && order.len() < MAX_LIBRARY_RECORDINGS {
            order.push(hit.recording_id.clone());
        }
    }

    if order.is_empty() {
        return summaries_only(repository, only);
    }

    let per_recording = scaled(LIBRARY_BUDGET, divisor) / order.len();
    let mut context = AskContext {
        library: true,
        ..AskContext::default()
    };

    for (position, recording_id) in order.iter().enumerate() {
        let Some(recording) = repository
            .recording_by_id(recording_id)
            .map_err(|error| error.to_string())?
        else {
            continue;
        };
        let lines = repository
            .transcript_lines(recording_id)
            .map_err(|error| error.to_string())?;
        let mut chosen: Vec<usize> = Vec::new();

        for hit in hits
            .iter()
            .filter(|hit| &hit.recording_id == recording_id)
            .take(MAX_HITS_PER_RECORDING)
        {
            let Some(center) = lines
                .iter()
                .position(|line| (line.start_seconds - hit.start_seconds).abs() < 0.001)
            else {
                continue;
            };
            let from = center.saturating_sub(HIT_NEIGHBOURS);
            let to = (center + HIT_NEIGHBOURS).min(lines.len().saturating_sub(1));

            chosen.extend(from..=to);
        }

        chosen.sort_unstable();
        chosen.dedup();
        trim_to_budget(&lines, &mut chosen, per_recording);

        let tag = format!("S{}", position + 1);
        let summary = summary_text(&recording.artifact_directory, LIBRARY_SUMMARY_LIMIT);

        context.text.push_str(&format!(
            "Source {tag}: \"{}\"\n{}Excerpts:\n{}\n\n",
            recording.title,
            match summary.is_empty() {
                true => String::new(),
                false => format!("Summary: {summary}\n"),
            },
            render_selection(&lines, &chosen)
        ));
        context.sources.push(AskSource {
            tag,
            recording_id: recording.id,
            title: recording.title,
        });
    }

    Ok(context)
}

fn trim_to_budget(lines: &[IndexLine], chosen: &mut Vec<usize>, budget: usize) {
    let mut used = 0;

    chosen.retain(|index| {
        used += line_size(&lines[*index]);

        used <= budget
    });
}

/// Questions with no keyword match fall back to the summaries of the latest recordings.
fn summaries_only(
    repository: &AppRepository,
    only: Option<&[String]>,
) -> Result<AskContext, String> {
    let mut context = AskContext {
        library: true,
        ..AskContext::default()
    };

    for (id, title, directory) in recent_recordings(repository)? {
        if only.is_some_and(|ids| !ids.contains(&id)) {
            continue;
        }

        let summary = summary_text(&directory, FALLBACK_SUMMARY_LIMIT);

        if summary.is_empty() {
            continue;
        }

        let tag = format!("S{}", context.sources.len() + 1);

        context.text.push_str(&format!(
            "Source {tag}: \"{title}\"\nOnly the summary is available here.\nSummary: {summary}\n\n"
        ));
        context.sources.push(AskSource {
            tag,
            recording_id: id,
            title,
        });

        if context.sources.len() == FALLBACK_RECORDINGS {
            break;
        }
    }

    match context.sources.is_empty() {
        true => {
            Err("Nothing in the library matches yet. Record or import something first".to_owned())
        }
        false => Ok(context),
    }
}

/// Material for the recordings a scope covers: the whole transcript for a single recording,
/// the best-matching excerpts for several, or for the whole library.
pub(crate) fn scope_context(
    repository: &mut AppRepository,
    scope: &AskScope,
    question: &str,
    divisor: usize,
) -> Result<AskContext, String> {
    match scope.resolve(repository)? {
        ResolvedScope::Everything => library_context(repository, question, divisor, None),
        ResolvedScope::Only(ids) if ids.len() == 1 => {
            recording_context(repository, &ids[0], question, divisor)
        }
        ResolvedScope::Only(ids) => library_context(repository, question, divisor, Some(&ids)),
    }
}
