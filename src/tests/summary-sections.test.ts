import { describe, expect, it } from 'vitest';
import { highlightCopyText, highlightKind, splitSummary } from '../utils/summary-sections';

const summary = `Intro line.

## Overview

We met about launch.

## Decisions

- Ship on Friday [1:05]

## Notes

Keep it simple.

## Action items (with owners)

- Alex: send the plan
- Priya: book the room
`;

describe('highlightKind', () => {
  it('recognises decision and action sections regardless of case and suffixes', () => {
    expect(highlightKind('Decisions')).toBe('decisions');
    expect(highlightKind('Key decisions')).toBe('decisions');
    expect(highlightKind('ACTION ITEMS (with owners)')).toBe('actions');
    expect(highlightKind('Next steps:')).toBe('actions');
    expect(highlightKind('Overview')).toBeNull();
  });
});

describe('splitSummary', () => {
  it('pulls decisions and action items out and keeps the rest in order', () => {
    const { highlights, rest } = splitSummary(summary);

    expect(highlights.map((item) => [item.kind, item.title])).toEqual([
      ['decisions', 'Decisions'],
      ['actions', 'Action items (with owners)']
    ]);
    expect(highlights[0].markdown).toBe('- Ship on Friday [1:05]');
    expect(highlights[1].markdown).toBe('- Alex: send the plan\n- Priya: book the room');
    expect(rest).toBe(
      'Intro line.\n\n## Overview\n\nWe met about launch.\n\n## Notes\n\nKeep it simple.'
    );
  });

  it('leaves a summary without those sections untouched', () => {
    const plain = '## Overview\n\nAll good.';

    expect(splitSummary(plain)).toEqual({ highlights: [], rest: plain });
  });

  it('ignores headings inside code fences and deeper headings', () => {
    const text = '## Overview\n\n```\n## Decisions\n```\n\n### Decisions\n\nsub';

    expect(splitSummary(text).highlights).toEqual([]);
  });

  it('drops empty highlight sections and copies with the title', () => {
    expect(splitSummary('## Decisions\n\n## Notes\n\nx').highlights).toEqual([]);
    expect(highlightCopyText({ kind: 'actions', title: 'Next steps', markdown: '- a' })).toBe(
      'Next steps\n- a\n'
    );
  });
});
