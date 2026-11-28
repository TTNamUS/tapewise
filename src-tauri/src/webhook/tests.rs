use std::fs;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::path::PathBuf;
use std::sync::mpsc;
use std::thread;

use super::*;
use crate::artifacts::{raw_segments_path, summary_path};
use crate::storage::repository::{FolderRow, NewRecording};

fn repository(name: &str) -> AppRepository {
    let path = std::env::temp_dir().join(format!(
        "actavoces-webhook-{name}-{}.db",
        std::process::id()
    ));
    let _ = fs::remove_file(&path);

    AppRepository::open(&path).expect("open repository")
}

fn directory(name: &str) -> PathBuf {
    let path =
        std::env::temp_dir().join(format!("actavoces-webhook-{name}-{}", std::process::id()));
    let _ = fs::remove_dir_all(&path);
    fs::create_dir_all(&path).unwrap();

    path
}

/// Answers one request with `status`, handing the request body back to the test.
fn serve_once(status: &'static str) -> (String, mpsc::Receiver<String>) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let address = listener.local_addr().unwrap();
    let (sender, receiver) = mpsc::channel();

    thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        let mut request = Vec::new();
        let mut buffer = [0u8; 4096];

        loop {
            let read = stream.read(&mut buffer).unwrap();

            request.extend_from_slice(&buffer[..read]);

            let text = String::from_utf8_lossy(&request).to_string();

            if let Some((head, body)) = text.split_once("\r\n\r\n") {
                let length = head
                    .lines()
                    .find_map(|line| {
                        line.to_lowercase()
                            .strip_prefix("content-length:")
                            .map(str::to_owned)
                    })
                    .and_then(|value| value.trim().parse::<usize>().ok())
                    .unwrap_or(0);

                if body.len() >= length {
                    sender.send(body.to_owned()).unwrap();
                    break;
                }
            }

            if read == 0 {
                break;
            }
        }

        let _ = stream.write_all(
            format!("HTTP/1.1 {status}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                .as_bytes(),
        );
    });

    (format!("http://{address}/hook"), receiver)
}

#[test]
fn validates_webhook_urls() {
    assert_eq!(validated_url("  ").unwrap(), "");
    assert_eq!(
        validated_url(" https://example.com/hook?a=1 ").unwrap(),
        "https://example.com/hook?a=1"
    );
    assert!(validated_url("http://localhost:5678/webhook").is_ok());
    assert!(validated_url("ftp://example.com").is_err());
    assert!(validated_url("example.com/hook").is_err());
    assert!(validated_url("https://exa mple.com").is_err());
    assert!(validated_url(&format!("https://example.com/{}", "a".repeat(500))).is_err());
}

#[test]
fn remembers_the_url_and_which_recordings_were_sent() {
    let mut repository = repository("state");

    assert_eq!(repository.webhook_url().unwrap(), "");
    repository
        .set_webhook_url("https://example.com/hook")
        .unwrap();
    assert_eq!(
        repository.webhook_url().unwrap(),
        "https://example.com/hook"
    );

    assert!(!repository.webhook_sent("r1").unwrap());
    repository.mark_webhook_sent("r1").unwrap();
    assert!(repository.webhook_sent("r1").unwrap());
    assert!(!repository.webhook_sent("r2").unwrap());
}

#[test]
fn payload_carries_the_recording_summary_transcript_folder_tags_and_highlights() {
    let mut repository = repository("payload");
    let root = directory("payload");

    repository
        .create_recording(NewRecording {
            id: "r1".to_owned(),
            title: "Pricing review".to_owned(),
            started_at: "1000".to_owned(),
            artifact_directory: root.display().to_string(),
        })
        .unwrap();
    repository
        .finish_recording("r1", "1060".to_owned(), 60, Vec::new(), &[])
        .unwrap();
    fs::write(summary_path(&root), "## Decisions\n- Keep the price").unwrap();
    fs::create_dir_all(raw_segments_path(&root).parent().unwrap()).unwrap();
    fs::write(
        raw_segments_path(&root),
        r#"{"segments":[{"start":65.0,"end":70.0,"text":"Let's keep it"}]}"#,
    )
    .unwrap();
    repository
        .upsert_folder(&FolderRow {
            id: "f1".to_owned(),
            name: "Clients".to_owned(),
            default_template_id: String::new(),
        })
        .unwrap();
    repository.set_recording_folder("r1", Some("f1")).unwrap();
    repository
        .set_recording_tags("r1", &["budget".to_owned(), "Q4".to_owned()])
        .unwrap();
    repository.add_highlight("r1", 65.0, "decision").unwrap();

    let payload = completed_payload(&repository, "r1").unwrap();

    assert_eq!(payload["event"], "recording.completed");
    assert_eq!(payload["recording"]["id"], "r1");
    assert_eq!(payload["recording"]["title"], "Pricing review");
    assert_eq!(payload["recording"]["durationSeconds"], 60);
    assert_eq!(payload["recording"]["folder"], "Clients");
    assert_eq!(
        payload["recording"]["tags"],
        serde_json::json!(["budget", "Q4"])
    );
    assert!(payload["summary"]
        .as_str()
        .unwrap()
        .contains("Keep the price"));
    assert_eq!(payload["transcript"], "[1:05] Let's keep it");
    assert_eq!(payload["highlights"][0]["note"], "decision");
    assert!(completed_payload(&repository, "missing").is_err());
    let _ = fs::remove_dir_all(root);
}

#[test]
fn payload_leaves_out_missing_summary_and_transcript() {
    let mut repository = repository("bare");
    let root = directory("bare");

    repository
        .create_recording(NewRecording {
            id: "r1".to_owned(),
            title: "Bare".to_owned(),
            started_at: "1".to_owned(),
            artifact_directory: root.display().to_string(),
        })
        .unwrap();

    let payload = completed_payload(&repository, "r1").unwrap();

    assert!(payload["summary"].is_null());
    assert!(payload["transcript"].is_null());
    assert!(payload["recording"]["folder"].is_null());
    let _ = fs::remove_dir_all(root);
}

#[test]
fn posts_json_and_reports_the_status() {
    let (url, body) = serve_once("200 OK");
    let status = post_json(&url, &test_payload()).unwrap();
    let received: serde_json::Value = serde_json::from_str(&body.recv().unwrap()).unwrap();

    assert_eq!(status, 200);
    assert_eq!(received["event"], "webhook.test");
}

#[test]
fn treats_error_statuses_and_unreachable_hosts_as_failures() {
    let (url, _body) = serve_once("500 Internal Server Error");

    assert!(post_json(&url, &test_payload())
        .unwrap_err()
        .contains("500"));
    assert!(post_json("http://127.0.0.1:9/none", &test_payload()).is_err());
}
