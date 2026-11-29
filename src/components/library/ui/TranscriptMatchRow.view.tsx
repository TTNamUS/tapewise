import type { JSX } from 'preact';
import type { LibraryModel } from '../hooks/useLibrary.hook';

type Match = LibraryModel['data']['transcriptMatches'][number];

interface TranscriptMatchRowProps {
  match: Match;
}

export const TranscriptMatchRow = ({ match }: TranscriptMatchRowProps): JSX.Element => (
  <div class='flex flex-col gap-1 rounded-lg border-line border-b px-1 py-2'>
    <button
      class='focus-ring truncate rounded-md px-2 py-1 text-left font-medium text-sm hover:bg-canvas-2'
      onClick={match.onOpen}
      type='button'
    >
      {match.title}
    </button>
    {match.lines.map((line) => (
      <button
        class='focus-ring flex gap-3 rounded-md px-2 py-1.5 text-left text-[13px] text-ink-2 transition-colors duration-fast hover:bg-canvas-2'
        key={line.key}
        onClick={line.onOpen}
        title='Open at this moment'
        type='button'
      >
        <span class='shrink-0 font-mono text-[12px] text-ink-3 tabular-nums'>{line.timeLabel}</span>
        <span class='min-w-0'>
          {line.speaker === '' ? null : <span class='font-medium text-ink'>{line.speaker}: </span>}
          {line.parts.map((part, index) =>
            part.match ? (
              <mark class='rounded-sm bg-accent-soft text-ink' key={`${index}-${part.text}`}>
                {part.text}
              </mark>
            ) : (
              <span key={`${index}-${part.text}`}>{part.text}</span>
            )
          )}
        </span>
      </button>
    ))}
  </div>
);
