import { describe, expect, it } from 'vitest';
import type { RecordingContent } from '../types/desktop';
import {
  exportFileName,
  exportLinesFrom,
  renderExport,
  renderMarkdown,
  renderSrt,
  renderTxt,
  srtTime
} from '../utils/transcript-export';

const content = (overrides: Partial<RecordingContent>): RecordingContent => ({
  transcriptMarkdown: null,
  rawTranscriptMarkdown: null,
  summaryMarkdown: null,
  utterances: [],
  cleanedLines: [],
  audioPath: null,
  ...overrides
});

describe('exportLinesFrom', () => {
  it('prefers speaker labelled utterances', () => {
    const lines = exportLinesFrom(
      content({
        utterances: [{ speaker: 'Ann', start: 1, end: 3, text: ' Hello ' }],
        rawTranscriptMarkdown: '[00:00 - 00:05] raw'
      })
    );

    expect(lines).toEqual([{ speaker: 'Ann', start: 1, end: 3, text: 'Hello' }]);
  });

  it('falls back to the raw transcript lines', () => {
    const lines = exportLinesFrom(
      content({
        rawTranscriptMarkdown:
          '# Raw transcript\n\n[00:00 - 00:30] xin chào\n[01:05 - 01:40] tạm biệt\n'
      })
    );

    expect(lines).toEqual([
      { speaker: null, start: 0, end: 30, text: 'xin chào' },
      { speaker: null, start: 65, end: 100, text: 'tạm biệt' }
    ]);
  });

  it('returns nothing without content', () => {
    expect(exportLinesFrom(null)).toEqual([]);
    expect(exportLinesFrom(content({}))).toEqual([]);
  });
});

describe('renderers', () => {
  const lines = [
    { speaker: 'Ann', start: 0, end: 4.2, text: 'Hi there' },
    { speaker: null, start: 3725, end: 3725, text: 'Late' }
  ];

  it('formats srt timestamps and gives zero-length cues a duration', () => {
    expect(srtTime(3725.5)).toBe('01:02:05,500');
    expect(renderSrt(lines)).toBe(
      '1\n00:00:00,000 --> 00:00:04,200\nAnn: Hi there\n\n2\n01:02:05,000 --> 01:02:05,500\nLate\n'
    );
  });

  it('formats txt with clock stamps', () => {
    expect(renderTxt(lines)).toBe('[0:00] Ann: Hi there\n[1:02:05] Late\n');
  });

  it('formats markdown with a title', () => {
    expect(renderMarkdown('Weekly', lines)).toContain('# Weekly');
    expect(renderMarkdown('Weekly', lines)).toContain('**0:00** _Ann_: Hi there');
  });

  it('dispatches by format', () => {
    expect(renderExport('srt', 't', lines)).toBe(renderSrt(lines));
    expect(renderExport('txt', 't', lines)).toBe(renderTxt(lines));
  });
});

describe('exportFileName', () => {
  it('strips characters that are invalid in file names', () => {
    expect(exportFileName('Q3: plan/review?', 'srt')).toBe('Q3 plan review.srt');
    expect(exportFileName('  ', 'txt')).toBe('transcript.txt');
  });
});
