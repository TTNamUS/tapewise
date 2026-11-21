use crate::cloud::check::{interpret_models_response, interpret_transcription_probe};

#[test]
fn models_response_accepts_listed_model() {
    let body = r#"{"data":[{"id":"whisper-1"},{"id":"gpt-4o-mini"}]}"#;

    assert!(interpret_models_response(200, body, "whisper-1").ok);
}

#[test]
fn models_response_rejects_missing_model() {
    let body = r#"{"data":[{"id":"whisper-1"}]}"#;
    let check = interpret_models_response(200, body, "gpt-4o");

    assert!(!check.ok);
    assert!(check.message.contains("gpt-4o"));
}

#[test]
fn models_response_matches_ollama_latest_tag() {
    let body = r#"{"models":[{"name":"llama3:latest"}]}"#;

    assert!(interpret_models_response(200, body, "llama3").ok);
}

#[test]
fn models_response_flags_rejected_key() {
    assert!(!interpret_models_response(401, "", "x").ok);
    assert!(!interpret_models_response(403, "", "x").ok);
}

#[test]
fn models_response_tolerates_unparsable_list_but_flags_wrong_url() {
    assert!(interpret_models_response(200, "not json", "x").ok);
    assert!(!interpret_models_response(404, "", "x").ok);
    assert!(!interpret_models_response(500, "", "x").ok);
}

#[test]
fn transcription_probe_treats_validation_errors_as_reachable() {
    assert!(interpret_transcription_probe(422).ok);
    assert!(interpret_transcription_probe(400).ok);
}

#[test]
fn transcription_probe_flags_wrong_base_url_and_bad_key() {
    let missing = interpret_transcription_probe(404);

    assert!(!missing.ok);
    assert!(missing.message.contains("/v1"));
    assert!(!interpret_transcription_probe(401).ok);
    assert!(!interpret_transcription_probe(503).ok);
}
