use std::fs;
use std::io::Read;
use std::path::PathBuf;

use super::*;

fn directory(name: &str) -> PathBuf {
    let path = std::env::temp_dir().join(format!("actavoces-share-{name}-{}", std::process::id()));
    let _ = fs::remove_dir_all(&path);
    fs::create_dir_all(&path).unwrap();

    path
}

fn file(name: &str, content: &str) -> BundleFile {
    BundleFile {
        name: name.to_owned(),
        content: content.to_owned(),
    }
}

fn read_entry(archive: &mut zip::ZipArchive<fs::File>, name: &str) -> Vec<u8> {
    let mut bytes = Vec::new();

    archive
        .by_name(name)
        .unwrap()
        .read_to_end(&mut bytes)
        .unwrap();

    bytes
}

#[test]
fn accepts_plain_file_names_only() {
    for name in [
        "summary.md",
        "Weekly sync (1).html",
        "bản ghi.txt",
        "a-b_c.srt",
    ] {
        assert!(valid_file_name(name), "{name}");
    }

    for name in [
        "",
        ".hidden",
        "../escape.txt",
        "folder/file.txt",
        "folder\\file.txt",
        "C:evil.txt",
        "star*.txt",
    ] {
        assert!(!valid_file_name(name), "{name}");
    }

    assert!(!valid_file_name(&"x".repeat(101)));
}

#[test]
fn writes_text_files_and_the_audio_into_a_zip() {
    let root = directory("write");
    let audio = root.join("recording.wav");
    let target = root.join("bundle.ZIP");

    fs::write(&audio, b"RIFF-fake-wav-bytes").unwrap();

    let count = write_bundle(
        &target,
        &[
            file("summary.md", "# Recap"),
            file("transcript.txt", "[0:05] Hi"),
        ],
        Some(&audio),
    )
    .unwrap();
    let mut archive = zip::ZipArchive::new(fs::File::open(&target).unwrap()).unwrap();

    assert_eq!(count, 3);
    assert_eq!(archive.len(), 3);
    assert_eq!(read_entry(&mut archive, "summary.md"), b"# Recap");
    assert_eq!(read_entry(&mut archive, "transcript.txt"), b"[0:05] Hi");
    assert_eq!(
        read_entry(&mut archive, "audio.wav"),
        b"RIFF-fake-wav-bytes"
    );
    let _ = fs::remove_dir_all(root);
}

#[test]
fn rejects_bad_requests_without_creating_the_file() {
    let root = directory("reject");
    let target = root.join("bundle.zip");
    let good = file("summary.md", "x");

    assert!(write_bundle(&root.join("bundle.rar"), std::slice::from_ref(&good), None).is_err());
    assert!(write_bundle(&target, &[], None).is_err());
    assert!(write_bundle(&target, &[file("../up.md", "x")], None).is_err());
    assert!(write_bundle(&target, &[file("audio.wav", "x")], None).is_err());
    assert!(write_bundle(&target, &[good.clone(), good.clone()], None).is_err());
    assert!(write_bundle(
        &target,
        &(0..13)
            .map(|index| file(&format!("f{index}.md"), "x"))
            .collect::<Vec<_>>(),
        None
    )
    .is_err());
    assert!(!target.exists());
    assert!(write_bundle(&target, &[good], Some(&root.join("missing.wav"))).is_err());
    let _ = fs::remove_dir_all(root);
}
