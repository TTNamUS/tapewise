use crate::cloud::check::interpret_models_response;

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
fn models_response_tolerates_servers_without_model_list() {
    assert!(interpret_models_response(404, "", "x").ok);
    assert!(interpret_models_response(200, "not json", "x").ok);
    assert!(!interpret_models_response(500, "", "x").ok);
}
