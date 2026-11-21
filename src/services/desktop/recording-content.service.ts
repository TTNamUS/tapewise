import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import type {
  RecordingContent,
  SummaryTemplateInfo,
  TranscriptSearchHit
} from '../../types/desktop';

export const getRecordingContent = (recordingId: string) =>
  invoke<RecordingContent>('get_recording_content', { input: { recordingId } });

export const writeTextExport = (path: string, content: string) =>
  invoke<void>('write_text_export', { path, content });

export const audioSourceUrl = (audioPath: string | null): string | null => {
  if (audioPath === null) {
    return null;
  }

  try {
    return convertFileSrc(audioPath);
  } catch {
    return null;
  }
};

export const cleanupRecordingTranscript = (recordingId: string) =>
  invoke<number>('cleanup_recording_transcript', { input: { recordingId } });

export const searchTranscripts = (query: string) =>
  invoke<TranscriptSearchHit[]>('search_transcripts', { query });

export const listSummaryTemplates = () => invoke<SummaryTemplateInfo[]>('list_summary_templates');

export const generateFollowupEmail = (recordingId: string) =>
  invoke<string>('generate_followup_email', { input: { recordingId } });
