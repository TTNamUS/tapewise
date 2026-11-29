import type { RecordingContent } from '../types/desktop';

export type ExportFormat = 'txt' | 'md' | 'srt';
export type SaveFormat = ExportFormat | 'html';
export type FileFormat = SaveFormat | 'zip';

export interface ExportLine {
  start: number;
  end: number;
  speaker: string | null;
  text: string;
}

const RAW_LINE = /^\[(\d+):(\d{2}) - (\d+):(\d{2})\]\s+(.+)$/;

const parseRawLines = (markdown: string): ExportLine[] =>
  markdown.split('\n').flatMap((line) => {
    const match = RAW_LINE.exec(line.trim());

    if (match === null) {
      return [];
    }

    return [
      {
        start: Number(match[1]) * 60 + Number(match[2]),
        end: Number(match[3]) * 60 + Number(match[4]),
        speaker: null,
        text: match[5].trim()
      }
    ];
  });

/** Speaker-labelled utterances when available, otherwise the raw transcript. */
export const exportLinesFrom = (
  content: RecordingContent | null,
  preferCleaned = false
): ExportLine[] => {
  if (content === null) {
    return [];
  }

  if (preferCleaned && content.cleanedLines.length > 0) {
    return content.cleanedLines.map((line) => ({ ...line }));
  }

  if (content.utterances.length > 0) {
    return content.utterances.map((utterance) => ({
      start: utterance.start,
      end: utterance.end,
      speaker: utterance.speaker,
      text: utterance.text.trim()
    }));
  }

  return parseRawLines(content.rawTranscriptMarkdown ?? '');
};

export const clock = (totalSeconds: number): string => {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = (seconds % 60).toString().padStart(2, '0');

  return hours > 0
    ? `${hours}:${minutes.toString().padStart(2, '0')}:${rest}`
    : `${minutes}:${rest}`;
};

export const srtTime = (totalSeconds: number): string => {
  const milliseconds = Math.max(0, Math.round(totalSeconds * 1000));
  const pad = (value: number, width = 2) => value.toString().padStart(width, '0');

  return `${pad(Math.floor(milliseconds / 3_600_000))}:${pad(Math.floor((milliseconds % 3_600_000) / 60_000))}:${pad(Math.floor((milliseconds % 60_000) / 1000))},${pad(milliseconds % 1000, 3)}`;
};

const withSpeaker = (line: ExportLine): string =>
  line.speaker === null ? line.text : `${line.speaker}: ${line.text}`;

export const renderTxt = (lines: ExportLine[]): string =>
  `${lines.map((line) => `[${clock(line.start)}] ${withSpeaker(line)}`).join('\n')}\n`;

export const renderMarkdown = (title: string, lines: ExportLine[]): string =>
  [
    `# ${title}`,
    '',
    ...lines.map((line) =>
      line.speaker === null
        ? `**${clock(line.start)}** ${line.text}`
        : `**${clock(line.start)}** _${line.speaker}_: ${line.text}`
    ),
    ''
  ].join('\n\n');

export const renderSrt = (lines: ExportLine[]): string =>
  `${lines
    .map((line, index) => {
      const end = Math.max(line.end, line.start + 0.5);

      return `${index + 1}\n${srtTime(line.start)} --> ${srtTime(end)}\n${withSpeaker(line)}\n`;
    })
    .join('\n')}`;

export const renderExport = (format: ExportFormat, title: string, lines: ExportLine[]): string => {
  switch (format) {
    case 'md':
      return renderMarkdown(title, lines);
    case 'srt':
      return renderSrt(lines);
    default:
      return renderTxt(lines);
  }
};

export const exportFileName = (title: string, format: FileFormat): string => {
  const safe = title
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

  return `${safe === '' ? 'transcript' : safe}.${format}`;
};
