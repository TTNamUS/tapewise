use tauri::{Emitter, State};

use crate::capture::audio::AudioCaptureBackend;
use crate::domain::types::{AppSettings, TapewiseState};
use crate::utils::lock_error;

/// Starts the capture session, then applies the "mute microphone by default"
/// setting so a recording can begin with the microphone already muted.
pub fn start_session_with_default_mute(
    recording_id: &str,
    settings: &AppSettings,
    capture_backend: &mut dyn AudioCaptureBackend,
) -> Result<(), String> {
    capture_backend.start(recording_id, settings)?;

    if settings.mic_muted_by_default {
        capture_backend.set_microphone_muted(true)?;
    }

    Ok(())
}

/// Mutes or unmutes the microphone of the active recording. The capture keeps
/// recording silence while muted, so the timeline stays aligned.
#[tauri::command]
pub fn set_microphone_muted(
    app: tauri::AppHandle,
    muted: bool,
    state: State<'_, TapewiseState>,
) -> Result<bool, String> {
    let mut capture_backend = state.capture_backend.lock().map_err(lock_error)?;
    capture_backend.set_microphone_muted(muted)?;

    let muted = capture_backend.microphone_muted();
    let _ = app.emit("microphone-mute-changed", muted);

    Ok(muted)
}

#[tauri::command]
pub fn get_microphone_muted(state: State<'_, TapewiseState>) -> Result<bool, String> {
    let capture_backend = state.capture_backend.lock().map_err(lock_error)?;

    Ok(capture_backend.microphone_muted())
}
