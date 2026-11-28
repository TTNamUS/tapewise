use std::sync::atomic::{AtomicUsize, Ordering};

use super::*;

fn repository(name: &str) -> AppRepository {
    let path = std::env::temp_dir().join(format!("actavoces-ai-{name}-{}.db", std::process::id()));
    let _ = std::fs::remove_file(&path);

    AppRepository::open(&path).expect("open repository")
}

const OVERFLOW: &str =
    r#"AI request failed (400 Bad Request): {"message":"maximum context length is 8192 tokens"}"#;
const OTHER_400: &str = r#"AI request failed (400 Bad Request): {"message":"System message must be at the beginning."}"#;

#[test]
fn provider_endpoint_needs_a_model_and_reads_the_settings() {
    let mut repository = repository("endpoint");

    assert_eq!(provider_endpoint(&repository).unwrap_err(), NOT_CONFIGURED);

    repository
        .set_setting("providerBaseUrl", "http://localhost:8000/v1")
        .unwrap();
    repository.set_setting("providerModel", "qwen").unwrap();

    let endpoint = provider_endpoint(&repository).unwrap();

    assert_eq!(endpoint.base_url, "http://localhost:8000/v1");
    assert_eq!(endpoint.model, "qwen");
    assert_eq!(endpoint.api_key, "");
}

#[test]
fn recognises_context_overflow_errors_from_common_servers() {
    for error in [
        OVERFLOW,
        r#"AI request failed (400 Bad Request): {"error":"input is too long for max_model_len=4096"}"#,
        "AI request failed (413 Payload Too Large): too many tokens",
        r#"AI request failed (400 Bad Request): {"error":"exceeds the context window"}"#,
    ] {
        assert!(is_context_overflow(error), "{error}");
    }

    for error in [
        OTHER_400,
        "AI request failed (401 Unauthorized): bad key, context length is fine",
        "AI request failed: connection refused",
    ] {
        assert!(!is_context_overflow(error), "{error}");
    }
}

#[test]
fn retries_with_less_material_until_the_model_accepts_it() {
    let step = AtomicUsize::new(0);
    let mut divisors = Vec::new();
    let result = with_smaller_context(&step, |divisor| {
        divisors.push(divisor);

        match divisor < 4 {
            true => Err(OVERFLOW.to_owned()),
            false => Ok("answer"),
        }
    });

    assert_eq!(result.unwrap(), "answer");
    assert_eq!(divisors, vec![1, 2, 4]);
    assert_eq!(step.load(Ordering::Relaxed), 2);

    let mut later = Vec::new();

    with_smaller_context(&step, |divisor| {
        later.push(divisor);

        Ok(())
    })
    .unwrap();
    assert_eq!(later, vec![4]);
}

#[test]
fn stops_on_other_errors_and_gives_up_after_the_smallest_budget() {
    let step = AtomicUsize::new(0);
    let mut calls = 0;
    let error = with_smaller_context::<()>(&step, |_| {
        calls += 1;

        Err(OTHER_400.to_owned())
    })
    .unwrap_err();

    assert_eq!(calls, 1);
    assert_eq!(error, OTHER_400);

    let mut attempts = 0;
    let error = with_smaller_context::<()>(&step, |_| {
        attempts += 1;

        Err(OVERFLOW.to_owned())
    })
    .unwrap_err();

    assert_eq!(attempts, BUDGET_DIVISORS.len());
    assert_eq!(error, CONTEXT_TOO_SMALL);
    assert_eq!(step.load(Ordering::Relaxed), 0);
}
