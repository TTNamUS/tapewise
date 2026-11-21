use std::fs;

use crate::cloud::cleanup::{parse_cleanup_reply, read_cleaned_lines, source_lines};

fn scratch(name: &str) -> std::path::PathBuf {
    let root =
        std::env::temp_dir().join(format!("actavoces-cleanup-{name}-{}", std::process::id()));

    let _ = fs::remove_dir_all(&root);
    fs::create_dir_all(root.join("meta")).unwrap();
    root
}

#[test]
fn parse_cleanup_reply_reads_id_lines_and_ignores_prose() {
    let reply = "Sure, here you go:\n[0] Xin chào các bạn.\n[2]   Tạm biệt.\n[x] bad\n[1]\nthanks";
    let parsed = parse_cleanup_reply(reply);

    assert_eq!(parsed.len(), 2);
    assert_eq!(parsed[&0], "Xin chào các bạn.");
    assert_eq!(parsed[&2], "Tạm biệt.");
}

#[test]
fn source_lines_prefer_speaker_utterances_over_raw_segments() {
    let root = scratch("source");

    fs::write(
        root.join("meta/raw-segments.json"),
        r#"{"segments":[{"id":0,"start":0.0,"end":5.0,"text":"raw text"}]}"#,
    )
    .unwrap();

    let raw = source_lines(&root).unwrap();

    assert_eq!(raw.len(), 1);
    assert_eq!(raw[0].speaker, None);

    fs::write(
        root.join("meta/speaker-labeled-utterances.json"),
        r#"{"utterances":[{"speaker":"Ann","start":1.0,"end":2.0,"text":"hi"}]}"#,
    )
    .unwrap();

    let labelled = source_lines(&root).unwrap();

    assert_eq!(labelled[0].speaker.as_deref(), Some("Ann"));
    let _ = fs::remove_dir_all(root);
}

#[test]
fn read_cleaned_lines_is_empty_when_nothing_was_cleaned() {
    let root = scratch("empty");

    assert!(read_cleaned_lines(&root).is_empty());
    let _ = fs::remove_dir_all(root);
}
