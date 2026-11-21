use super::*;
use crate::storage::repository::IndexLine;

fn repository() -> AppRepository {
    let path = std::env::temp_dir().join(format!(
        "actavoces-search-{}-{}.db",
        std::process::id(),
        std::thread::current()
            .name()
            .unwrap_or("t")
            .replace("::", "_")
    ));
    let _ = std::fs::remove_file(&path);

    AppRepository::open(&path).expect("open repository")
}

fn line(start: f64, speaker: &str, text: &str) -> IndexLine {
    IndexLine {
        start_seconds: start,
        speaker: speaker.to_owned(),
        text: text.to_owned(),
    }
}

fn add_recording(repository: &AppRepository, id: &str, title: &str) {
    repository
        .connection
        .execute(
            "INSERT INTO recordings (id, title, started_at, status, artifact_directory)
             VALUES (?1, ?2, '1', 'complete', '/nowhere')",
            [id, title],
        )
        .expect("insert recording");
}

#[test]
fn fts_query_requires_every_word_and_prefixes_the_last() {
    assert_eq!(
        fts_query("kế hoạch quý"),
        Some("\"kế\" \"hoạch\" \"quý\"*".to_owned())
    );
    assert_eq!(
        fts_query("  \"weird\" -- input! "),
        Some("\"weird\" \"input\"*".to_owned())
    );
    assert_eq!(fts_query("  ?! "), None);
}

#[test]
fn search_finds_lines_ignoring_diacritics_and_returns_markers() {
    let mut repository = repository();

    add_recording(&repository, "r1", "Họp tuần");
    repository
        .replace_transcript_index(
            "r1",
            &[
                line(0.0, "Alex", "chúng ta bàn về kế hoạch năm sau"),
                line(12.5, "Priya", "ngân sách còn thiếu"),
            ],
        )
        .unwrap();

    let hits = repository
        .search_transcripts(&fts_query("ke hoach nam").unwrap(), 10)
        .unwrap();

    assert_eq!(hits.len(), 1);
    assert_eq!(hits[0].recording_id, "r1");
    assert_eq!(hits[0].title, "Họp tuần");
    assert_eq!(hits[0].speaker, "Alex");
    assert!(hits[0].snippet.contains('\u{E000}'));
}

#[test]
fn reindexing_replaces_old_rows_and_ignores_deleted_recordings() {
    let mut repository = repository();

    add_recording(&repository, "r1", "One");
    repository
        .replace_transcript_index("r1", &[line(1.0, "", "alpha beta")])
        .unwrap();
    repository
        .replace_transcript_index("r1", &[line(2.0, "", "gamma delta")])
        .unwrap();

    assert!(repository
        .search_transcripts("\"alpha\"", 10)
        .unwrap()
        .is_empty());
    assert_eq!(
        repository.search_transcripts("\"gamma\"", 10).unwrap()[0].start_seconds,
        2.0
    );
    assert!(repository.is_recording_indexed("r1").unwrap());
    assert!(!repository.is_recording_indexed("nope").unwrap());

    repository
        .connection
        .execute("DELETE FROM recordings WHERE id = 'r1'", [])
        .unwrap();
    assert!(repository
        .search_transcripts("\"gamma\"", 10)
        .unwrap()
        .is_empty());
}
