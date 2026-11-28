import { invoke } from '@tauri-apps/api/core';

/** Imports an audio or video file as a new recording; resolves with the new recording id. */
export const importAudioFile = (path: string) => invoke<string>('import_audio_file', { path });
