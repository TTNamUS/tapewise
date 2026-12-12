pub(crate) mod ask;
pub(crate) mod audio_import;
pub(crate) mod cleanup;
pub(crate) mod connection;
pub(crate) mod content;
pub(crate) mod export;
pub(crate) mod highlights;
pub(crate) mod microphone;
pub(crate) mod models;
pub(crate) mod organization;
pub(crate) mod overlay;
pub(crate) mod pipeline;
pub(crate) mod pipeline_cloud;
pub(crate) mod recordings;
pub(crate) mod search;
pub(crate) mod settings;
pub(crate) mod share;
pub(crate) mod snapshot;
pub(crate) mod speaker_labels;
pub(crate) mod summary_tools;
pub(crate) mod tray;
pub(crate) mod uninstall;
pub(crate) mod worker;

pub use overlay::{create_recording_overlay, sync_recording_overlay};
pub use pipeline::{emit_snapshot_update, spawn_pipeline_processing};
pub use settings::{register_global_hotkey, sync_launch_at_login};
pub use tray::{init_tray, sync_tray_recording_icon};

#[cfg(test)]
pub(crate) use pipeline::{normalized_transcription_context, resume_pipeline_jobs};
#[cfg(test)]
pub(crate) use recordings::{
    rename_recording_outputs, start_recording_session, stop_recording_session,
};
#[cfg(test)]
pub(crate) use speaker_labels::rewrite_speaker_label;
