use std::time::Duration;

use crate::cloud::retry::{with_retries, RequestFailure};

const NO_WAIT: [Duration; 3] = [Duration::ZERO, Duration::ZERO, Duration::ZERO];

#[test]
fn succeeds_after_transient_failures() {
    let mut calls = 0;
    let result = with_retries(&NO_WAIT, || {
        calls += 1;

        match calls {
            1 | 2 => Err(RequestFailure::retryable("connection reset")),
            _ => Ok("done"),
        }
    });

    assert_eq!(result, Ok("done"));
    assert_eq!(calls, 3);
}

#[test]
fn gives_up_after_every_delay_is_used_and_mentions_resume() {
    let mut calls = 0;
    let result: Result<(), String> = with_retries(&NO_WAIT, || {
        calls += 1;

        Err(RequestFailure::retryable("connection reset"))
    });
    let message = result.expect_err("must fail");

    assert_eq!(calls, 4);
    assert!(message.contains("connection reset"));
    assert!(message.contains("4 attempts"));
    assert!(message.contains("resume"));
}

#[test]
fn fatal_failures_are_not_retried() {
    let mut calls = 0;
    let result: Result<(), String> = with_retries(&NO_WAIT, || {
        calls += 1;

        Err(RequestFailure::fatal("HTTP 401"))
    });

    assert_eq!(result, Err("HTTP 401".to_owned()));
    assert_eq!(calls, 1);
}
