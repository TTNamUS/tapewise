import { IconFolder } from '@tabler/icons-react';
import { clsx } from 'clsx';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Input } from '../../shared/ui/Input.view';
import { Menu } from '../../shared/ui/Menu.view';
import { StatusBadge } from '../../shared/ui/StatusBadge.view';
import type { LibraryModel } from '../hooks/useLibrary.hook';

type Row = LibraryModel['data']['groups'][number]['rows'][number];

interface RecordingRowProps {
  row: Row;
}

export const RecordingRow = ({ row }: RecordingRowProps): JSX.Element => (
  <div
    class={clsx(
      'group flex items-start gap-1 rounded-lg px-3 py-2.5 transition-colors duration-fast',
      row.isActive ? 'bg-accent-soft' : 'hover:bg-canvas-2'
    )}
  >
    {row.isRenaming ? (
      <form class='flex min-w-0 flex-1 items-center gap-2' onSubmit={row.onRenameSubmit}>
        <Input
          aria-label='Recording title'
          autofocus
          class='min-w-0 flex-1'
          onInput={row.onRenameInput}
          onKeyDown={row.onRenameKeyDown}
          value={row.renameValue}
        />
        <Button type='submit' variant='primary'>
          Save
        </Button>
      </form>
    ) : (
      <button
        aria-current={row.isActive ? 'true' : undefined}
        class='focus-ring flex min-w-0 flex-1 flex-col gap-1 rounded-md text-left'
        onClick={row.onOpen}
        type='button'
      >
        <span class='flex items-center gap-2'>
          <span class='min-w-0 flex-1 truncate font-medium text-sm'>{row.title}</span>
          <span class='shrink-0 font-mono text-[12px] text-ink-3 tabular-nums'>
            {row.durationLabel}
          </span>
        </span>
        <span class='flex min-w-0 items-center gap-2 text-[12px] text-ink-3'>
          <span class='shrink-0'>
            {row.dateLabel} · {row.timeLabel}
          </span>
          {row.status === 'complete' ? null : <StatusBadge status={row.status} />}
          {row.folderName === null ? null : (
            <span class='inline-flex min-w-0 items-center gap-1 truncate text-ink-2'>
              <IconFolder aria-hidden='true' className='shrink-0' size={12} stroke={1.75} />
              {row.folderName}
            </span>
          )}
        </span>
        {row.tags.length === 0 ? null : (
          <span class='flex flex-wrap items-center gap-1 text-[11px]'>
            {row.visibleTags.map((tag) => (
              <span class='max-w-28 truncate rounded-full bg-canvas-3 px-1.5 text-ink-2' key={tag}>
                #{tag}
              </span>
            ))}
            {row.hiddenTagCount === 0 ? null : (
              <span class='text-ink-3' title={row.tags.slice(row.visibleTags.length).join(', ')}>
                +{row.hiddenTagCount}
              </span>
            )}
          </span>
        )}
      </button>
    )}
    <div class='shrink-0 opacity-0 transition-opacity duration-fast focus-within:opacity-100 group-hover:opacity-100'>
      <Menu ariaLabel={`Actions for ${row.title}`} items={row.menuItems} />
    </div>
  </div>
);
