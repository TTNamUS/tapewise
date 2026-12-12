use std::fs;
use std::path::PathBuf;

use crate::cloud::checkpoint::{clear, fingerprint, load, save, Checkpoint};
use crate::cloud::transcribe::{CloudTranscript, CloudTranscriptionConfig};
use crate::diarization::{TranscriptSegment, TranscriptWord};

fn config(model: &str, language: &str) -> CloudTranscriptionConfig {
    CloudTranscriptionConfig {
        base_url: "http://localhost:8050/v1".to_owned(),
        model: model.to_owned(),
        api_key: String::new(),
        language: language.to_owned(),
        context: None,
    }
}

fn scratch(name: &str) -> PathBuf {
    let directory =
        std::env::temp_dir().join(format!("tapewise-checkpoint-{name}-{}", std::process::id()));

    fs::create_dir_all(&directory).expect("scratch directory");

    directory.join("cloud-transcript-checkpoint.json")
}

fn progress(key: &str, next_sample: usize) -> Checkpoint {
    Checkpoint {
        fingerprint: key.to_owned(),
        window_seconds: 30,
        next_sample,
        transcript: CloudTranscript {
            segments: vec![TranscriptSegment {
                start: 0.0,
                end: 29.5,
                text: "xin chào".to_owned(),
            }],
            words: vec![TranscriptWord {
                segment_id: 0,
                text: "xin".to_owned(),
                start: 0.0,
                end: 0.4,
                probability: None,
            }],
        },
    }
}

#[test]
fn saved_progress_loads_back_unchanged() {
    let path = scratch("roundtrip");
    let key = fingerprint(&config("zipformer", "vi"), 1_000);
    let saved = progress(&key, 480_000);

    save(&path, &saved).expect("save");

    assert_eq!(load(&path, &key, 1_000_000), Some(saved));
    assert!(!path.with_extension("json.tmp").exists());
    clear(&path);
}

#[test]
fn progress_for_other_audio_or_settings_is_ignored() {
    let path = scratch("mismatch");
    let key = fingerprint(&config("zipformer", "vi"), 1_000_000);

    save(&path, &progress(&key, 480_000)).expect("save");

    let other_audio = fingerprint(&config("zipformer", "vi"), 2_000_000);
    let other_model = fingerprint(&config("whisper-1", "vi"), 1_000_000);

    assert_eq!(load(&path, &other_audio, 2_000_000), None);
    assert_eq!(load(&path, &other_model, 1_000_000), None);
    clear(&path);
}

#[test]
fn progress_past_the_end_of_the_audio_is_ignored() {
    let path = scratch("past-end");
    let key = fingerprint(&config("zipformer", "vi"), 1_000);

    save(&path, &progress(&key, 5_000)).expect("save");

    assert_eq!(load(&path, &key, 1_000), None);
    clear(&path);
}

#[test]
fn missing_or_corrupt_files_start_from_scratch() {
    let path = scratch("corrupt");

    assert_eq!(load(&path, "key", 1_000), None);

    fs::write(&path, "{ not json").expect("write");

    assert_eq!(load(&path, "key", 1_000), None);
    clear(&path);
    assert!(!path.exists());
}
