import { IconBookmark } from '@tabler/icons-react';
import { clsx } from 'clsx';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Markdown } from '../../shared/ui/Markdown.view';
import type { RecordingDetailModel } from '../hooks/useRecordingDetail.hook';

interface TranscriptViewProps {
  detail: RecordingDetailModel;
}

type Groups = RecordingDetailModel['data']['groups'];

interface GroupedLinesProps {
  activeLine: number | null;
  groups: Groups;
  remaining: number;
  onShowMore: () => void;
}

const GroupedLines = ({
  activeLine,
  groups,
  remaining,
  onShowMore
}: GroupedLinesProps): JSX.Element => (
  <div class='select-text flex flex-col gap-5'>
    {groups.map((group) => (
      <section class='flex flex-col gap-1' key={group.lines[0].index}>
        {group.speaker === '' ? null : (
          <h3 class='flex items-center gap-2 font-semibold text-sm'>
            <span class={clsx('h-2 w-2 rounded-full', group.colorClass)} />
            {group.speaker}
          </h3>
        )}
        {group.lines.map((line) => (
          <div
            class={clsx(
              'flex gap-3 rounded-lg px-2 py-1 leading-relaxed',
              activeLine === line.index && 'bg-accent-soft'
            )}
            data-line={line.index}
            key={line.index}
          >
            <button
              class='focus-ring h-6 shrink-0 rounded-md font-mono text-[12px] text-ink-3 tabular-nums hover:text-accent'
              onClick={line.onSeek}
              type='button'
            >
              {line.timeLabel}
            </button>
            {line.marked ? (
              <IconBookmark
                aria-label='Highlighted moment'
                className='mt-1 shrink-0 text-accent'
                fill='currentColor'
                size={14}
                stroke={1.75}
              />
            ) : null}
            <p class='text-[15px]'>{line.text}</p>
          </div>
        ))}
      </section>
    ))}
    {remaining === 0 ? null : (
      <Button onClick={onShowMore} size='sm' variant='ghost'>
        Show {remaining.toLocaleString()} more lines
      </Button>
    )}
  </div>
);

export const TranscriptView = ({ detail }: TranscriptViewProps): JSX.Element => {
  if (detail.data.mode === 'raw') {
    return detail.data.rawBlocks === null ? (
      <p class='text-ink-2'>No raw transcript yet.</p>
    ) : (
      <Markdown blocks={detail.data.rawBlocks} />
    );
  }

  if (detail.data.mode === 'cleaned' && detail.data.hasCleaned) {
    return (
      <GroupedLines
        activeLine={detail.data.activeCleanedLine}
        groups={detail.data.cleanedGroups}
        onShowMore={detail.actions.onShowMoreLines}
        remaining={detail.data.transcriptRemaining}
      />
    );
  }

  if (detail.data.hasUtterances) {
    return (
      <GroupedLines
        activeLine={detail.data.activeLine}
        groups={detail.data.groups}
        onShowMore={detail.actions.onShowMoreLines}
        remaining={detail.data.transcriptRemaining}
      />
    );
  }

  return detail.data.transcriptBlocks === null ? (
    <p class='text-ink-2'>
      {detail.status.contentLoading ? 'Loading transcript…' : 'No transcript yet.'}
    </p>
  ) : (
    <Markdown blocks={detail.data.transcriptBlocks} />
  );
};
