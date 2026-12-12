use std::thread;
use std::time::Duration;

pub(crate) const RETRY_DELAYS: [Duration; 3] = [
    Duration::from_secs(2),
    Duration::from_secs(6),
    Duration::from_secs(20),
];

#[derive(Debug, Eq, PartialEq)]
pub(crate) struct RequestFailure {
    pub(crate) message: String,
    pub(crate) retryable: bool,
}

impl RequestFailure {
    pub(crate) fn retryable(message: impl Into<String>) -> Self {
        Self {
            message: message.into(),
            retryable: true,
        }
    }

    pub(crate) fn fatal(message: impl Into<String>) -> Self {
        Self {
            message: message.into(),
            retryable: false,
        }
    }
}

/// Runs `attempt`, sleeping `delays[n]` before retry `n + 1` while the failure is retryable.
pub(crate) fn with_retries<T, F>(delays: &[Duration], mut attempt: F) -> Result<T, String>
where
    F: FnMut() -> Result<T, RequestFailure>,
{
    let mut tries = 1;

    loop {
        match attempt() {
            Ok(value) => return Ok(value),
            Err(failure) if !failure.retryable => return Err(failure.message),
            Err(failure) if tries > delays.len() => {
                return Err(format!(
                    "{} (gave up after {tries} attempts; progress is saved, run transcription again to resume)",
                    failure.message
                ));
            }
            Err(_) => {
                thread::sleep(delays[tries - 1]);
                tries += 1;
            }
        }
    }
}
