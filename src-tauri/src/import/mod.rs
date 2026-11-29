mod decode;
#[cfg(test)]
mod tests;

use std::fs;
use std::path::{Path, PathBuf};

use crate::artifacts::{
    artifact_directory, available_directory, capture_artifacts_with_readiness, meta_directory,
    mixed_audio_path,
};
use crate::domain::types::*;
use crate::storage::repository::{AppRepository, NewRecording};
use crate::utils::unix_timestamp;

pub(crate) use decode::{decode_mono_16k, TARGET_SAMPLE_RATE};

pub(crate) const SUPPORTED_EXTENSIONS: [&str; 9] = [
    "wav", "mp3", "m4a", "aac", "mp4", "mov", "flac", "ogg", "oga",
];

const FALLBACK_TITLE: &str = "Imported recording";
const TITLE_LIMIT: usize = 80;

/// Where an imported recording will live, reserved before the slow decode.
#[derive(Clone, Debug, Eq, PartialEq)]
pub(crate) struct ImportTarget {
    pub(crate) recording_id: String,
    pub(crate) title: String,
    pub(crate) started_at: u64,
    pub(crate) directory: PathBuf,
}

pub(crate) fn is_supported(path: &Path) -> bool {
    path.extension()
        .and_then(|value| value.to_str())
        .is_some_and(|extension| SUPPORTED_EXTENSIONS.contains(&extension.to_lowercase().as_str()))
}

pub(crate) fn title_from_path(path: &Path) -> String {
    let stem = path
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .replace(['_', '-'], " ");
    let title: String = stem
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .take(TITLE_LIMIT)
        .collect();

    match title.is_empty() {
        true => FALLBACK_TITLE.to_owned(),
        false => title,
    }
}

pub(crate) fn prepare_import(
    repository: &AppRepository,
    source: &Path,
) -> Result<ImportTarget, String> {
    if !is_supported(source) {
        return Err(format!(
            "Supported files: {}",
            SUPPORTED_EXTENSIONS.join(", ")
        ));
    }

    let settings = repository.settings().map_err(|error| error.to_string())?;
    let title = title_from_path(source);
    let started_at = unix_timestamp();
    let mut recording_id = format!("recording-{started_at}");
    let mut suffix = 1;

    while repository
        .recording_by_id(&recording_id)
        .map_err(|error| error.to_string())?
        .is_some()
    {
        suffix += 1;
        recording_id = format!("recording-{started_at}-{suffix}");
    }

    let directory = available_directory(&artifact_directory(
        &settings.output_directory,
        started_at,
        &title,
    ));

    fs::create_dir_all(meta_directory(&directory)).map_err(|error| error.to_string())?;

    Ok(ImportTarget {
        recording_id,
        title,
        started_at,
        directory,
    })
}

pub(crate) fn write_wav(path: &Path, samples: &[i16]) -> Result<(), String> {
    let spec = hound::WavSpec {
        channels: 1,
        sample_rate: TARGET_SAMPLE_RATE,
        bits_per_sample: 16,
        sample_format: hound::SampleFormat::Int,
    };
    let mut writer = hound::WavWriter::create(path, spec).map_err(|error| error.to_string())?;

    for sample in samples {
        writer
            .write_sample(*sample)
            .map_err(|error| error.to_string())?;
    }

    writer.finalize().map_err(|error| error.to_string())
}

/// Decodes `source` into the target's recording.wav (slow, call without the repository lock).
pub(crate) fn decode_into(source: &Path, target: &ImportTarget) -> Result<u64, String> {
    let samples = decode_mono_16k(source)?;

    write_wav(&mixed_audio_path(&target.directory), &samples)?;

    Ok((samples.len() as u64).div_ceil(u64::from(TARGET_SAMPLE_RATE)))
}

/// Registers the finished import so the normal pipeline picks it up.
pub(crate) fn register_import(
    repository: &mut AppRepository,
    target: &ImportTarget,
    duration_seconds: u64,
) -> Result<(), String> {
    let artifacts = capture_artifacts_with_readiness(&target.directory, true, false);

    repository
        .create_recording(NewRecording {
            id: target.recording_id.clone(),
            title: target.title.clone(),
            started_at: target.started_at.to_string(),
            artifact_directory: target.directory.display().to_string(),
        })
        .and_then(|()| {
            repository.finish_recording(
                &target.recording_id,
                (target.started_at + duration_seconds).to_string(),
                duration_seconds,
                Vec::new(),
                &artifacts,
            )
        })
        .and_then(|()| {
            repository.append_event(
                &target.recording_id,
                PipelineStageId::Recording,
                PipelineStageStatus::Complete,
                "Audio file imported",
            )
        })
        .and_then(|()| {
            repository.append_event(
                &target.recording_id,
                PipelineStageId::Transcription,
                PipelineStageStatus::Pending,
                "Transcription is ready to run",
            )
        })
        .map_err(|error| error.to_string())
}
