import type { Utterance } from '../../../types/desktop';

export interface TranscriptLine {
  index: number;
  start: number;
  text: string;
}

export interface TranscriptGroup {
  speaker: string;
  lines: TranscriptLine[];
}

/** Utterances rendered at once; the rest load through "Show more lines". */
export const TRANSCRIPT_LINE_WINDOW = 400;

/** Keeps only the first `visibleCount` utterances so huge transcripts stay fast. */
export const windowUtterances = <T>(utterances: T[], visibleCount: number): T[] =>
  utterances.length <= visibleCount ? utterances : utterances.slice(0, visibleCount);

const SPEAKER_CLASSES = [
  'bg-speaker-1',
  'bg-speaker-2',
  'bg-speaker-3',
  'bg-speaker-4',
  'bg-speaker-5',
  'bg-speaker-6'
];

export const groupUtterances = (utterances: Utterance[]): TranscriptGroup[] => {
  const groups: TranscriptGroup[] = [];

  for (const [index, utterance] of utterances.entries()) {
    const line = { index, start: utterance.start, text: utterance.text };
    const last = groups[groups.length - 1];

    if (last?.speaker === utterance.speaker) {
      last.lines.push(line);
    } else {
      groups.push({ speaker: utterance.speaker, lines: [line] });
    }
  }

  return groups;
};

export const activeUtteranceIndex = (
  utterances: Utterance[],
  currentTime: number | null
): number | null => {
  if (currentTime === null) {
    return null;
  }

  const index = utterances.findIndex(
    (utterance) => currentTime >= utterance.start && currentTime < utterance.end
  );

  return index === -1 ? null : index;
};

/** Index of the last utterance that starts at or before `seconds` (small tolerance for rounding). */
export const utteranceIndexAt = (
  utterances: { start: number }[],
  seconds: number
): number | null => {
  let found: number | null = null;

  for (const [index, utterance] of utterances.entries()) {
    if (utterance.start <= seconds + 0.5) {
      found = index;
    }
  }

  return found;
};

export const speakerColorClass = (speakers: string[], speaker: string): string => {
  const position = Math.max(0, speakers.indexOf(speaker));

  return SPEAKER_CLASSES[position % SPEAKER_CLASSES.length];
};

export interface TalkTimeShare {
  speaker: string;
  seconds: number;
  percent: number;
}

/** Share of total speaking time per speaker, largest first. */
export const talkTimeShares = (utterances: Utterance[]): TalkTimeShare[] => {
  const totals = new Map<string, number>();

  for (const utterance of utterances) {
    totals.set(
      utterance.speaker,
      (totals.get(utterance.speaker) ?? 0) + Math.max(0, utterance.end - utterance.start)
    );
  }

  const total = [...totals.values()].reduce((sum, seconds) => sum + seconds, 0);

  if (total === 0) {
    return [];
  }

  return [...totals.entries()]
    .map(([speaker, seconds]) => ({ speaker, seconds, percent: (seconds / total) * 100 }))
    .sort((left, right) => right.seconds - left.seconds);
};
