import { invoke } from '@tauri-apps/api/core';

export interface BundleFile {
  name: string;
  content: string;
}

export const getWebhookUrl = () => invoke<string>('get_webhook_url');

/** Saves the webhook URL (empty turns it off); resolves with what was stored. */
export const saveWebhookUrl = (url: string) => invoke<string>('save_webhook_url', { url });

/** Sends a test message; resolves with the HTTP status. */
export const testWebhook = (url: string) => invoke<number>('test_webhook', { url });

export const sendRecordingWebhook = (recordingId: string) =>
  invoke<number>('send_recording_webhook', { recordingId });

/** Writes a zip with the given text files (and the audio); resolves with the file count. */
export const writeShareBundle = (
  recordingId: string,
  path: string,
  files: BundleFile[],
  includeAudio: boolean
) => invoke<number>('write_share_bundle', { input: { recordingId, path, files, includeAudio } });
