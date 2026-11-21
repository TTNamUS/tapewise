import type { JSX } from 'preact';
import type { LibraryModel } from '../hooks/useLibrary.hook';

type Match = LibraryModel['data']['transcriptMatches'][number];

interface TranscriptMatchRowProps {
  match: Match;
}

export const TranscriptMatchRow = ({ match }: TranscriptMatchRowProps): JSX.Element => (
  <button
    class='focus-ring flex flex-col gap-1.5 rounded-lg border-line border-b px-3 py-3 text-left transition-colors duration-fast hover:bg-canvas-2'
    onClick={match.onOpen}
    type='button'
  >
    <span class='truncate font-medium text-sm'>{match.title}</span>
    {match.lines.map((line) => (
      <span class='flex gap-3 text-[13px] text-ink-2' key={line.key}>
        <span class='shrink-0 font-mono text-[12px] text-ink-3 tabular-nums'>{line.timeLabel}</span>
        <span class='min-w-0'>
          {line.speaker === '' ? null : <span class='font-medium text-ink'>{line.speaker}: </span>}
          {line.parts.map((part, index) =>
            part.match ? (
              <mark class='rounded-sm bg-ember-soft text-ink' key={`${index}-${part.text}`}>
                {part.text}
              </mark>
            ) : (
              <span key={`${index}-${part.text}`}>{part.text}</span>
            )
          )}
        </span>
      </span>
    ))}
  </button>
);
