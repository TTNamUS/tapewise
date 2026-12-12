use std::io::{Read, Write};
use std::net::TcpListener;
use std::thread;

use crate::cloud::chat::{
    chat_completion_stream, parse_stream_line, ChatEndpoint, ChatMessage, StreamEvent,
};

fn serve_once(content_type: &'static str, body: String, status: &'static str) -> String {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let address = listener.local_addr().unwrap();

    thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        let mut buffer = [0u8; 8192];
        let _ = stream.read(&mut buffer);
        let response = format!(
            "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        );

        stream.write_all(response.as_bytes()).unwrap();
    });

    format!("http://{address}")
}

fn endpoint(base_url: String) -> ChatEndpoint {
    ChatEndpoint {
        base_url,
        model: "test".to_owned(),
        api_key: String::new(),
        language: Default::default(),
    }
}

fn delta(text: &str) -> String {
    format!("data: {{\"choices\":[{{\"delta\":{{\"content\":\"{text}\"}}}}]}}\n\n")
}

#[test]
fn parses_stream_lines() {
    assert_eq!(
        parse_stream_line("data: {\"choices\":[{\"delta\":{\"content\":\"Hi\"}}]}"),
        StreamEvent::Delta("Hi".to_owned())
    );
    assert_eq!(parse_stream_line("data: [DONE]"), StreamEvent::Done);
    assert_eq!(parse_stream_line("data:[DONE]"), StreamEvent::Done);
    assert_eq!(parse_stream_line(": keep-alive"), StreamEvent::Ignore);
    assert_eq!(parse_stream_line(""), StreamEvent::Ignore);
    assert_eq!(parse_stream_line("data: not json"), StreamEvent::Ignore);
    assert_eq!(
        parse_stream_line("data: {\"choices\":[{\"delta\":{\"role\":\"assistant\"}}]}"),
        StreamEvent::Ignore
    );
}

#[test]
fn streams_deltas_in_order_and_returns_the_full_text() {
    let body = format!(
        "{}{}{}data: [DONE]\n\n",
        delta("Hel"),
        delta("lo "),
        delta("[1:05]")
    );
    let base = serve_once("text/event-stream", body, "200 OK");
    let mut seen: Vec<String> = Vec::new();
    let text = chat_completion_stream(
        &endpoint(base),
        &[ChatMessage::new("user", "hi")],
        0.2,
        |piece| seen.push(piece.to_owned()),
    )
    .unwrap();

    assert_eq!(seen, vec!["Hel", "lo ", "[1:05]"]);
    assert_eq!(text, "Hello [1:05]");
}

#[test]
fn falls_back_to_a_plain_json_answer() {
    let body = r#"{"choices":[{"message":{"content":"All at once"}}]}"#.to_owned();
    let base = serve_once("application/json", body, "200 OK");
    let mut seen: Vec<String> = Vec::new();
    let text = chat_completion_stream(
        &endpoint(base),
        &[ChatMessage::new("user", "hi")],
        0.2,
        |piece| seen.push(piece.to_owned()),
    )
    .unwrap();

    assert_eq!(text, "All at once");
    assert_eq!(seen, vec!["All at once"]);
}

#[test]
fn reports_http_errors_and_empty_streams() {
    let base = serve_once(
        "application/json",
        r#"{"error":"bad key"}"#.to_owned(),
        "401 Unauthorized",
    );
    let error = chat_completion_stream(&endpoint(base), &[], 0.2, |_| ()).unwrap_err();

    assert!(error.contains("401"), "{error}");

    let base = serve_once("text/event-stream", "data: [DONE]\n\n".to_owned(), "200 OK");

    assert!(chat_completion_stream(&endpoint(base), &[], 0.2, |_| ()).is_err());
}
