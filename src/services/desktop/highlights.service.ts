import { invoke } from '@tauri-apps/api/core';
import type { Highlight } from '../../types/desktop';

export const HIGHLIGHT_HOTKEY = 'CommandOrControl+Shift+H';

/** Marks the current moment of the active recording. */
export const markHighlight = () => invoke<Highlight>('mark_highlight');

export const listHighlights = (recordingId: string) =>
  invoke<Highlight[]>('list_highlights', { recordingId });

export const addHighlight = (recordingId: string, seconds: number, note = '') =>
  invoke<Highlight[]>('add_highlight', { input: { recordingId, seconds, note } });

export const updateHighlightNote = (recordingId: string, id: number, note: string) =>
  invoke<Highlight[]>('update_highlight_note', { recordingId, input: { id, note } });

export const deleteHighlight = (recordingId: string, highlightId: number) =>
  invoke<Highlight[]>('delete_highlight', { recordingId, highlightId });

/** Saves part of the recording audio as a .wav file; resolves with the clip length in seconds. */
export const exportAudioClip = (
  recordingId: string,
  startSeconds: number,
  endSeconds: number,
  path: string
) =>
  invoke<number>('export_audio_clip', {
    input: { recordingId, startSeconds, endSeconds, path }
  });
