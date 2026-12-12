import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import type {
  ExtraSummary,
  RecordingContent,
  SummaryTemplateInfo,
  SummaryTemplateInput,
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

export const saveSummaryTemplate = (input: SummaryTemplateInput) =>
  invoke<SummaryTemplateInfo[]>('save_summary_template', { input });

export const deleteSummaryTemplate = (templateId: string) =>
  invoke<SummaryTemplateInfo[]>('delete_summary_template', { templateId });

export const setDefaultSummaryTemplate = (templateId: string) =>
  invoke<SummaryTemplateInfo[]>('set_default_summary_template', { templateId });

export const listExtraSummaries = (recordingId: string) =>
  invoke<ExtraSummary[]>('list_extra_summaries', { input: { recordingId } });

export const generateExtraSummary = (recordingId: string, templateId: string) =>
  invoke<ExtraSummary[]>('generate_extra_summary', { input: { recordingId, templateId } });

export const deleteExtraSummary = (recordingId: string, templateId: string) =>
  invoke<ExtraSummary[]>('delete_extra_summary', { input: { recordingId, templateId } });
