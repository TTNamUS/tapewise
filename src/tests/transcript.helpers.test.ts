import { describe, expect, it } from 'vitest';
import {
  activeUtteranceIndex,
  groupUtterances,
  speakerColorClass,
  TRANSCRIPT_LINE_WINDOW,
  talkTimeShares,
  utteranceIndexAt,
  windowUtterances
} from '../components/recording-detail/hooks/transcript.helpers';
import type { Utterance } from '../types/desktop';

const utterances: Utterance[] = [
  { speaker: 'Alex', start: 0, end: 4, text: 'Hi' },
  { speaker: 'Alex', start: 4, end: 8, text: 'again' },
  { speaker: 'Priya', start: 9, end: 12, text: 'Hello' },
  { speaker: 'Alex', start: 12, end: 15, text: 'Back' }
];

describe('groupUtterances', () => {
  it('merges consecutive lines from the same speaker and keeps global indexes', () => {
    const groups = groupUtterances(utterances);

    expect(groups.map((group) => [group.speaker, group.lines.length])).toEqual([
      ['Alex', 2],
      ['Priya', 1],
      ['Alex', 1]
    ]);
    expect(groups[2].lines[0].index).toBe(3);
  });

  it('returns nothing for no utterances', () => {
    expect(groupUtterances([])).toEqual([]);
  });
});

describe('activeUtteranceIndex', () => {
  it('finds the line containing the playback time', () => {
    expect(activeUtteranceIndex(utterances, 5)).toBe(1);
    expect(activeUtteranceIndex(utterances, 12)).toBe(3);
  });

  it('is null before the first line, in gaps, and when idle', () => {
    expect(activeUtteranceIndex(utterances, 8.5)).toBeNull();
    expect(activeUtteranceIndex([{ speaker: 'A', start: 2, end: 3, text: 'x' }], 0)).toBeNull();
    expect(activeUtteranceIndex(utterances, null)).toBeNull();
  });
});

describe('speakerColorClass', () => {
  it('cycles through six tokens by first-appearance order', () => {
    const order = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

    expect(speakerColorClass(order, 'a')).toBe('bg-speaker-1');
    expect(speakerColorClass(order, 'g')).toBe('bg-speaker-1');
    expect(speakerColorClass(order, 'zzz')).toBe('bg-speaker-1');
  });
});

describe('talkTimeShares', () => {
  it('splits speaking time by speaker, largest first', () => {
    const shares = talkTimeShares(utterances);

    expect(shares.map((share) => share.speaker)).toEqual(['Alex', 'Priya']);
    expect(shares[0].seconds).toBe(11);
    expect(shares[0].percent).toBeCloseTo(78.57, 1);
    expect(shares[1].percent).toBeCloseTo(21.43, 1);
  });

  it('is empty without speaking time', () => {
    expect(talkTimeShares([])).toEqual([]);
    expect(talkTimeShares([{ speaker: 'A', start: 3, end: 3, text: '' }])).toEqual([]);
  });
});

describe('utteranceIndexAt', () => {
  it('returns the last utterance starting at or before the moment', () => {
    expect(utteranceIndexAt(utterances, 0)).toBe(0);
    expect(utteranceIndexAt(utterances, 10)).toBe(2);
    expect(utteranceIndexAt(utterances, 8.7)).toBe(2);
    expect(utteranceIndexAt(utterances, 99)).toBe(3);
  });

  it('is null for an empty transcript', () => {
    expect(utteranceIndexAt([], 5)).toBeNull();
  });
});

describe('windowUtterances', () => {
  it('keeps everything when it fits the window', () => {
    expect(windowUtterances([1, 2, 3], TRANSCRIPT_LINE_WINDOW)).toEqual([1, 2, 3]);
  });

  it('keeps only the first lines of a long transcript', () => {
    const all = Array.from({ length: TRANSCRIPT_LINE_WINDOW + 50 }, (_, index) => index);

    expect(windowUtterances(all, TRANSCRIPT_LINE_WINDOW)).toHaveLength(TRANSCRIPT_LINE_WINDOW);
  });
});
