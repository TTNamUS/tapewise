use std::fs;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::path::PathBuf;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;

use crate::cloud::checkpoint;
use crate::cloud::transcribe::{transcribe_audio_with_retries, CloudTranscriptionConfig};

const NO_WAIT: [Duration; 3] = [Duration::ZERO, Duration::ZERO, Duration::ZERO];

/// Text-only transcription server: answers `{"text":"c<request number>"}`, and
/// drops the connection without a response from request `fail_from` on.
struct FakeServer {
    base_url: String,
    requests: Arc<AtomicUsize>,
    fail_from: Arc<AtomicUsize>,
}

fn read_request(stream: &mut std::net::TcpStream) -> Option<()> {
    let mut received = Vec::new();
    let mut buffer = [0_u8; 8192];

    let header_end = loop {
        let read = stream.read(&mut buffer).ok()?;

        if read == 0 {
            return None;
        }
        received.extend_from_slice(&buffer[..read]);

        if let Some(position) = received.windows(4).position(|part| part == b"\r\n\r\n") {
            break position + 4;
        }
    };
    let headers = String::from_utf8_lossy(&received[..header_end]).to_lowercase();
    let length: usize = headers
        .lines()
        .find_map(|line| line.strip_prefix("content-length:"))
        .and_then(|value| value.trim().parse().ok())?;

    while received.len() < header_end + length {
        let read = stream.read(&mut buffer).ok()?;

        if read == 0 {
            return None;
        }
        received.extend_from_slice(&buffer[..read]);
    }

    Some(())
}

fn spawn_server() -> FakeServer {
    let listener = TcpListener::bind("127.0.0.1:0").expect("bind");
    let base_url = format!("http://{}/v1", listener.local_addr().expect("addr"));
    let requests = Arc::new(AtomicUsize::new(0));
    let fail_from = Arc::new(AtomicUsize::new(usize::MAX));
    let (seen, failing) = (Arc::clone(&requests), Arc::clone(&fail_from));

    thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            let mut stream = stream;
            let number = seen.fetch_add(1, Ordering::SeqCst) + 1;

            if number >= failing.load(Ordering::SeqCst) || read_request(&mut stream).is_none() {
                continue;
            }

            let body = format!(r#"{{"text":"c{number}"}}"#);
            let response = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                body.len()
            );

            let _ = stream.write_all(response.as_bytes());
        }
    });

    FakeServer {
        base_url,
        requests,
        fail_from,
    }
}

fn silent_wav(name: &str, seconds: u32) -> PathBuf {
    let directory =
        std::env::temp_dir().join(format!("tapewise-transcribe-{name}-{}", std::process::id()));

    fs::create_dir_all(&directory).expect("scratch directory");

    let path = directory.join("recording.wav");
    let spec = hound::WavSpec {
        channels: 1,
        sample_rate: 16_000,
        bits_per_sample: 16,
        sample_format: hound::SampleFormat::Int,
    };
    let mut writer = hound::WavWriter::create(&path, spec).expect("wav");

    for _ in 0..16_000 * seconds {
        writer.write_sample(0_i16).expect("sample");
    }
    writer.finalize().expect("finalize");

    path
}

#[test]
fn a_dropped_connection_resumes_at_the_failed_chunk() {
    let server = spawn_server();
    let audio = silent_wav("resume", 70);
    let checkpoint_file = audio.with_file_name("cloud-transcript-checkpoint.json");
    let config = CloudTranscriptionConfig {
        base_url: server.base_url.clone(),
        model: "zipformer".to_owned(),
        api_key: String::new(),
        language: "vi".to_owned(),
        context: None,
    };

    // Request 1 probes with the long window (text only, so it switches to 30 s
    // windows), request 2 transcribes the first window, request 3 onwards fail.
    server.fail_from.store(3, Ordering::SeqCst);
    let failure = transcribe_audio_with_retries(&config, &audio, &checkpoint_file, &NO_WAIT)
        .expect_err("connection drops");

    assert!(failure.contains("resume"), "{failure}");
    assert_eq!(server.requests.load(Ordering::SeqCst), 6);
    assert!(checkpoint_file.exists());

    server.fail_from.store(usize::MAX, Ordering::SeqCst);
    let transcript = transcribe_audio_with_retries(&config, &audio, &checkpoint_file, &NO_WAIT)
        .expect("resumed run completes");
    let texts: Vec<&str> = transcript
        .segments
        .iter()
        .map(|segment| segment.text.as_str())
        .collect();

    // Resuming skips the long-window probe and the already transcribed window.
    assert_eq!(server.requests.load(Ordering::SeqCst), 8);
    assert_eq!(texts, ["c2", "c7", "c8"]);
    assert_eq!(transcript.segments[0].start, 0.0);
    assert!(transcript
        .segments
        .windows(2)
        .all(|pair| pair[1].start >= pair[0].end - 1e-6));

    checkpoint::clear(&checkpoint_file);
    let _ = fs::remove_dir_all(audio.parent().expect("directory"));
}
