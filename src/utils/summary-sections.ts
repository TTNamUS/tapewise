export type HighlightKind = 'decisions' | 'actions';

export interface SummaryHighlight {
  kind: HighlightKind;
  title: string;
  /** Markdown body of the section, without its heading. */
  markdown: string;
}

export interface SplitSummary {
  highlights: SummaryHighlight[];
  /** Everything else, in the original order. */
  rest: string;
}

const SECTION_HEADING = /^(#{1,2})\s+(.*?)\s*#*\s*$/;

const KIND_BY_TITLE: [string, HighlightKind][] = [
  ['key decisions', 'decisions'],
  ['decisions', 'decisions'],
  ['decision', 'decisions'],
  ['action items', 'actions'],
  ['action points', 'actions'],
  ['next steps', 'actions'],
  ['actions', 'actions']
];

const normalizeTitle = (title: string): string =>
  title
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

export const highlightKind = (title: string): HighlightKind | null =>
  KIND_BY_TITLE.find(([name]) => normalizeTitle(title) === name)?.[1] ?? null;

/** Pulls the Decisions / Action items sections out of a Markdown summary. */
export const splitSummary = (markdown: string): SplitSummary => {
  const highlights: SummaryHighlight[] = [];
  const rest: string[] = [];
  let current: { kind: HighlightKind; title: string; lines: string[] } | null = null;
  let inFence = false;

  const closeCurrent = () => {
    if (current !== null) {
      highlights.push({
        kind: current.kind,
        title: current.title,
        markdown: current.lines.join('\n').trim()
      });
      current = null;
    }
  };

  for (const line of markdown.replace(/\r\n/g, '\n').split('\n')) {
    if (line.startsWith('```')) {
      inFence = !inFence;
    }

    const heading = inFence ? null : SECTION_HEADING.exec(line);

    if (heading !== null) {
      closeCurrent();

      const kind = heading[1].length === 2 ? highlightKind(heading[2]) : null;

      if (kind !== null) {
        current = { kind, title: heading[2], lines: [] };
        continue;
      }
    }

    if (current === null) {
      rest.push(line);
    } else {
      current.lines.push(line);
    }
  }

  closeCurrent();

  return {
    highlights: highlights.filter((item) => item.markdown !== ''),
    rest: rest.join('\n').trim()
  };
};

export const highlightCopyText = (highlight: SummaryHighlight): string =>
  `${highlight.title}\n${highlight.markdown}\n`;
