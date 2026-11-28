use std::fs;
use std::path::PathBuf;

use super::*;
use crate::app::commands::highlights::mark_active_highlight;
use crate::storage::repository::{AppRepository, NewRecording};

fn directory(name: &str) -> PathBuf {
    let path = std::env::temp_dir().join(format!(
        "actavoces-highlights-{name}-{}",
        std::process::id()
    ));
    let _ = fs::remove_dir_all(&path);
    fs::create_dir_all(&path).unwrap();

    path
}

fn repository(name: &str) -> AppRepository {
    let path = std::env::temp_dir().join(format!(
        "actavoces-highlights-{name}-{}.db",
        std::process::id()
    ));
    let _ = fs::remove_file(&path);

    AppRepository::open(&path).expect("open repository")
}

fn write_ramp(path: &Path, sample_rate: u32, channels: u16, seconds: u32) {
    let spec = hound::WavSpec {
        channels,
        sample_rate,
        bits_per_sample: 16,
        sample_format: hound::SampleFormat::Int,
    };
    let mut writer = hound::WavWriter::create(path, spec).unwrap();

    for frame in 0..sample_rate * seconds {
        for _ in 0..channels {
            writer
                .write_sample((frame / sample_rate) as i16 + 1)
                .unwrap();
        }
    }

    writer.finalize().unwrap();
}

#[test]
fn notes_are_trimmed_and_limited() {
    assert_eq!(clean_note("  budget  "), "budget");
    assert_eq!(clean_note(&"x".repeat(500)).chars().count(), 200);
}

#[test]
fn elapsed_seconds_counts_from_the_start_and_never_goes_negative() {
    assert_eq!(elapsed_seconds("1000", 1075), 75.0);
    assert_eq!(elapsed_seconds("2000", 1000), 0.0);
    assert_eq!(elapsed_seconds("garbage", 1000), 0.0);
}

#[test]
fn clips_a_range_of_seconds_and_keeps_the_audio_format() {
    let root = directory("clip");
    let source = root.join("recording.wav");
    let clip = root.join("clip.wav");

    write_ramp(&source, 8_000, 2, 10);

    let length = write_clip(&source, 3.0, 6.0, &clip).unwrap();
    let mut reader = hound::WavReader::open(&clip).unwrap();
    let samples: Vec<i16> = reader.samples::<i16>().map(Result::unwrap).collect();

    assert_eq!(length, 3.0);
    assert_eq!(reader.spec().channels, 2);
    assert_eq!(reader.spec().sample_rate, 8_000);
    assert_eq!(samples.len(), 3 * 8_000 * 2);
    assert_eq!(samples[0], 4);
    assert_eq!(*samples.last().unwrap(), 6);
    let _ = fs::remove_dir_all(root);
}

#[test]
fn clamps_the_range_to_the_recording_and_rejects_empty_or_non_wav_targets() {
    let root = directory("clamp");
    let source = root.join("recording.wav");

    write_ramp(&source, 8_000, 1, 5);

    assert_eq!(
        write_clip(&source, -5.0, 100.0, &root.join("all.wav")).unwrap(),
        5.0
    );
    assert!(write_clip(&source, 9.0, 12.0, &root.join("late.wav")).is_err());
    assert!(write_clip(&source, 3.0, 3.0, &root.join("zero.wav")).is_err());
    assert!(write_clip(&source, 0.0, 1.0, &root.join("clip.mp3")).is_err());
    assert!(write_clip(&root.join("missing.wav"), 0.0, 1.0, &root.join("x.wav")).is_err());
    let _ = fs::remove_dir_all(root);
}

#[test]
fn stores_lists_edits_and_deletes_highlights_in_time_order() {
    let mut repository = repository("crud");

    let late = repository.add_highlight("r1", 90.0, "").unwrap();
    let early = repository.add_highlight("r1", 12.5, "pricing").unwrap();

    repository.add_highlight("r2", 1.0, "other").unwrap();

    let listed = repository.highlights("r1").unwrap();

    assert_eq!(
        listed.iter().map(|item| item.seconds).collect::<Vec<_>>(),
        vec![12.5, 90.0]
    );

    repository
        .update_highlight_note(late.id, "decision")
        .unwrap();
    repository.delete_highlight(early.id).unwrap();

    let listed = repository.highlights("r1").unwrap();

    assert_eq!(listed.len(), 1);
    assert_eq!(listed[0].note, "decision");
    assert_eq!(repository.highlights("r2").unwrap().len(), 1);
}

#[test]
fn marks_the_active_recording_and_refuses_when_idle() {
    let mut repository = repository("mark");

    assert!(mark_active_highlight(&mut repository).is_err());

    let started = crate::utils::unix_timestamp() - 42;

    repository
        .create_recording(NewRecording {
            id: "r1".to_owned(),
            title: "Live".to_owned(),
            started_at: started.to_string(),
            artifact_directory: "/nowhere".to_owned(),
        })
        .unwrap();

    let highlight = mark_active_highlight(&mut repository).unwrap();

    assert_eq!(highlight.recording_id, "r1");
    assert!((41.0..=44.0).contains(&highlight.seconds));
    assert_eq!(repository.highlights("r1").unwrap().len(), 1);
}

#[test]
fn deleting_a_recording_removes_its_highlights() {
    let mut repository = repository("cascade");

    repository
        .create_recording(NewRecording {
            id: "r1".to_owned(),
            title: "Done".to_owned(),
            started_at: "1".to_owned(),
            artifact_directory: "/nowhere".to_owned(),
        })
        .unwrap();
    repository
        .finish_recording("r1", "2".to_owned(), 1, Vec::new(), &[])
        .unwrap();
    repository.add_highlight("r1", 0.5, "").unwrap();
    repository.delete_recording("r1", false).unwrap();

    assert!(repository.highlights("r1").unwrap().is_empty());
}
