#[cfg(test)]
mod tests;

use std::path::Path;

pub(crate) const DEFAULT_HIGHLIGHT_HOTKEY: &str = "CommandOrControl+Shift+H";
pub(crate) const CLIP_FILE_EXTENSION: &str = "wav";
const NOTE_LIMIT: usize = 200;

pub(crate) fn clean_note(note: &str) -> String {
    note.trim().chars().take(NOTE_LIMIT).collect()
}

/// Seconds since the recording started, from its unix start time string.
pub(crate) fn elapsed_seconds(started_at: &str, now_unix: u64) -> f64 {
    let started = started_at.parse::<u64>().unwrap_or(now_unix);

    now_unix.saturating_sub(started) as f64
}

pub(crate) fn is_clip_path(path: &Path) -> bool {
    path.extension()
        .and_then(|value| value.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case(CLIP_FILE_EXTENSION))
}

/// Copies the `[start, end)` seconds of a WAV file into a new WAV file.
/// Returns the length of the clip in seconds.
pub(crate) fn write_clip(
    source: &Path,
    start_seconds: f64,
    end_seconds: f64,
    destination: &Path,
) -> Result<f64, String> {
    if !is_clip_path(destination) {
        return Err("Clips are saved as .wav files".to_owned());
    }

    let mut reader = hound::WavReader::open(source)
        .map_err(|error| format!("Unable to read the recording audio: {error}"))?;
    let spec = reader.spec();
    let rate = f64::from(spec.sample_rate);
    let total_frames = reader.duration();
    let start_frame = ((start_seconds.max(0.0) * rate) as u32).min(total_frames);
    let end_frame = ((end_seconds.max(0.0) * rate) as u32).min(total_frames);

    if end_frame <= start_frame {
        return Err("The selected range is empty".to_owned());
    }

    reader
        .seek(start_frame)
        .map_err(|error| error.to_string())?;

    let count = (end_frame - start_frame) as usize * usize::from(spec.channels);
    let mut writer =
        hound::WavWriter::create(destination, spec).map_err(|error| error.to_string())?;

    match (spec.sample_format, spec.bits_per_sample) {
        (hound::SampleFormat::Float, 32) => {
            for sample in reader.samples::<f32>().take(count) {
                writer
                    .write_sample(sample.map_err(|error| error.to_string())?)
                    .map_err(|error| error.to_string())?;
            }
        }
        (hound::SampleFormat::Int, bits) if bits <= 16 => {
            for sample in reader.samples::<i16>().take(count) {
                writer
                    .write_sample(sample.map_err(|error| error.to_string())?)
                    .map_err(|error| error.to_string())?;
            }
        }
        (hound::SampleFormat::Int, _) => {
            for sample in reader.samples::<i32>().take(count) {
                writer
                    .write_sample(sample.map_err(|error| error.to_string())?)
                    .map_err(|error| error.to_string())?;
            }
        }
        _ => return Err("This audio format cannot be clipped".to_owned()),
    }

    writer.finalize().map_err(|error| error.to_string())?;

    Ok(f64::from(end_frame - start_frame) / rate)
}
