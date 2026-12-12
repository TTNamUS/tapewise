import { invoke } from '@tauri-apps/api/core';
import type {
  AppSettingsUpdate,
  AppSnapshot,
  ConnectionCheckInput,
  ConnectionCheckResult,
  DiagnosticLogInput,
  WorkerStatus
} from '../../types/desktop';

export const getAppSnapshot = () => invoke<AppSnapshot>('get_app_snapshot');

export const updateAppSettings = (input: AppSettingsUpdate) =>
  invoke<AppSnapshot>('update_app_settings', { input });

export const clearSummaryProviderApiKey = () =>
  invoke<AppSnapshot>('clear_summary_provider_api_key');

export const clearHuggingFaceToken = () => invoke<AppSnapshot>('clear_hugging_face_token');

export const setupDiarizationRuntime = (huggingFaceToken: string) =>
  invoke<AppSnapshot>('setup_diarization_runtime', {
    input: { huggingFaceToken }
  });

export const setupSpeakerLabels = () => invoke<AppSnapshot>('setup_speaker_labels');
export const uninstallLocalRuntime = () => invoke<AppSnapshot>('uninstall_local_runtime');
export const uninstallSpeakerLabels = () => invoke<AppSnapshot>('uninstall_speaker_labels');

export const clearTranscriptionCloudApiKey = () =>
  invoke<AppSnapshot>('clear_transcription_cloud_api_key');

export const startRecording = () => invoke<AppSnapshot>('start_recording');

export const stopRecording = () => invoke<AppSnapshot>('stop_recording');

export const deleteRecording = (recordingId: string, deleteArtifacts = true) =>
  invoke<AppSnapshot>('delete_recording', {
    input: { recordingId, deleteArtifacts }
  });

export const openLocalPath = (path: string) =>
  invoke<void>('open_local_path', {
    input: { path }
  });

export const retryRecordingJobs = (recordingId: string) =>
  invoke<AppSnapshot>('retry_recording_jobs', {
    input: { recordingId }
  });

export const rerunSummaryJob = (recordingId: string) =>
  invoke<AppSnapshot>('rerun_summary_job', {
    input: { recordingId }
  });

export const renameRecordingTitle = (recordingId: string, title: string) =>
  invoke<AppSnapshot>('rename_recording_title', {
    input: { recordingId, title }
  });

export const renameSpeakerLabel = (recordingId: string, speaker: string, replacement: string) =>
  invoke<AppSnapshot>('rename_speaker_label', {
    input: { recordingId, speaker, replacement }
  });

export const toggleRecordingFromShortcut = () =>
  invoke<AppSnapshot>('toggle_recording_from_shortcut');

export const setMicrophoneMuted = (muted: boolean) =>
  invoke<boolean>('set_microphone_muted', { muted });

export const getMicrophoneMuted = () => invoke<boolean>('get_microphone_muted');

export const hideRecordingOverlay = () => invoke<void>('hide_recording_overlay');

export const resumePendingJobs = () => invoke<AppSnapshot>('resume_pending_jobs');

export const bootstrapWorkerRuntime = () => invoke<AppSnapshot>('bootstrap_worker_runtime');

export const refreshModelInventory = () => invoke<AppSnapshot>('refresh_model_inventory');

export const installTranscriptionModel = (model: string) =>
  invoke<AppSnapshot>('install_transcription_model', { input: { model } });

export const getWorkerStatus = () => invoke<WorkerStatus>('get_worker_status');

export const startWorker = () => invoke<WorkerStatus>('start_worker');

export const stopWorker = () => invoke<WorkerStatus>('stop_worker');

export const checkWorkerHealth = () => invoke<WorkerStatus>('check_worker_health');

export const writeDiagnosticLog = (input: DiagnosticLogInput) =>
  invoke<void>('write_diagnostic_log', { input });

export const checkCloudConnection = (input: ConnectionCheckInput) =>
  invoke<ConnectionCheckResult>('check_cloud_connection', { input });

export const rerunSummaryWithTemplate = (recordingId: string, templateId: string) =>
  invoke<AppSnapshot>('rerun_summary_with_template', { input: { recordingId, templateId } });
