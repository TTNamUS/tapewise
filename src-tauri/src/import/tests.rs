use super::decode::Resampler;
use super::*;
use crate::artifacts::mixed_audio_path;

fn directory(name: &str) -> PathBuf {
    let path = std::env::temp_dir().join(format!("actavoces-import-{name}-{}", std::process::id()));
    let _ = fs::remove_dir_all(&path);
    fs::create_dir_all(&path).unwrap();

    path
}

fn repository(name: &str) -> AppRepository {
    let path =
        std::env::temp_dir().join(format!("actavoces-import-{name}-{}.db", std::process::id()));
    let _ = fs::remove_file(&path);

    AppRepository::open(&path).expect("open repository")
}

fn write_tone(path: &Path, sample_rate: u32, channels: u16, seconds: u32) {
    let spec = hound::WavSpec {
        channels,
        sample_rate,
        bits_per_sample: 16,
        sample_format: hound::SampleFormat::Int,
    };
    let mut writer = hound::WavWriter::create(path, spec).unwrap();

    for frame in 0..sample_rate * seconds {
        let value = ((frame as f32 / 20.0).sin() * 8_000.0) as i16;

        for _ in 0..channels {
            writer.write_sample(value).unwrap();
        }
    }

    writer.finalize().unwrap();
}

#[test]
fn resampler_downsamples_by_averaging_and_keeps_levels() {
    let mut resampler = Resampler::new(48_000, 16_000);

    for _ in 0..4_800 {
        resampler.push(0.5);
    }

    let output = resampler.finish();

    assert_eq!(output.len(), 1_600);
    assert!(output.iter().all(|sample| (*sample - 16_383).abs() <= 1));
}

#[test]
fn resampler_upsamples_and_flushes_a_partial_bin() {
    let mut resampler = Resampler::new(8_000, 16_000);

    for _ in 0..100 {
        resampler.push(-1.0);
    }

    let output = resampler.finish();

    assert_eq!(output.len(), 200);
    assert!(output.iter().all(|sample| *sample == -i16::MAX));
}

#[test]
fn decodes_wav_of_any_rate_and_channel_count_to_mono_16k() {
    let root = directory("decode");

    for (rate, channels) in [(16_000, 1), (44_100, 2), (8_000, 1)] {
        let path = root.join(format!("tone-{rate}-{channels}.wav"));

        write_tone(&path, rate, channels, 2);

        let samples = decode_mono_16k(&path).unwrap();

        assert!(
            (samples.len() as i64 - 32_000).abs() <= 2,
            "{rate} Hz x{channels} gave {} samples",
            samples.len()
        );
        assert!(samples.iter().any(|sample| sample.abs() > 1_000));
    }

    let _ = fs::remove_dir_all(root);
}

#[test]
fn rejects_files_that_are_not_audio() {
    let root = directory("reject");
    let path = root.join("notes.wav");

    fs::write(&path, b"this is definitely not audio").unwrap();

    assert!(decode_mono_16k(&path).is_err());
    assert!(decode_mono_16k(&root.join("missing.wav")).is_err());
    let _ = fs::remove_dir_all(root);
}

#[test]
fn checks_extensions_and_builds_titles() {
    assert!(is_supported(Path::new("C:/a/Meeting.MP3")));
    assert!(is_supported(Path::new("call.m4a")));
    assert!(!is_supported(Path::new("notes.txt")));
    assert!(!is_supported(Path::new("noextension")));
    assert_eq!(
        title_from_path(Path::new("C:/x/weekly_sync-2026  11.mp3")),
        "weekly sync 2026 11"
    );
    assert_eq!(title_from_path(Path::new("___.mp3")), "Imported recording");
}

#[test]
fn imports_a_file_into_a_processing_recording_with_a_wav_and_pending_pipeline() {
    let root = directory("register");
    let mut repository = repository("register");
    let source = root.join("Team call.wav");

    write_tone(&source, 22_050, 1, 3);

    let target = prepare_import(&repository, &source).unwrap();
    let duration = decode_into(&source, &target).unwrap();

    register_import(&mut repository, &target, duration).unwrap();

    let recording = repository
        .recording_by_id(&target.recording_id)
        .unwrap()
        .expect("recording exists");

    assert_eq!(recording.title, "Team call");
    assert_eq!(recording.status, RecordingStatus::Processing);
    assert_eq!(recording.duration_seconds, Some(3));
    assert!(mixed_audio_path(&target.directory).exists());
    assert!(recording
        .artifacts
        .iter()
        .any(|artifact| artifact.kind == ArtifactKind::Audio && artifact.ready));
    assert_eq!(
        recording
            .stages
            .iter()
            .find(|stage| stage.id == PipelineStageId::Transcription)
            .map(|stage| stage.status),
        Some(PipelineStageStatus::Pending)
    );

    let second = prepare_import(&repository, &source).unwrap();

    assert_ne!(second.recording_id, target.recording_id);
    assert_ne!(second.directory, target.directory);

    let _ = fs::remove_dir_all(root);
    let _ = fs::remove_dir_all(&target.directory);
    let _ = fs::remove_dir_all(&second.directory);
}

#[test]
fn refuses_unsupported_extensions_before_touching_disk() {
    let repository = repository("unsupported");

    assert!(prepare_import(&repository, Path::new("slides.pdf")).is_err());
}
