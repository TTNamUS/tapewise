import { IconFolder, IconHash } from '@tabler/icons-react';
import { clsx } from 'clsx';
import type { JSX } from 'preact';
import type { LibraryModel } from '../hooks/useLibrary.hook';

type Chip = LibraryModel['data']['folderChips'][number];

interface LibraryFiltersProps {
  library: LibraryModel;
}

interface ChipRowProps {
  chips: Chip[];
  icon: JSX.Element;
  label: string;
}

const ChipRow = ({ chips, icon, label }: ChipRowProps): JSX.Element | null =>
  chips.length === 0 ? null : (
    <div aria-label={label} class='flex flex-wrap items-center gap-2' role='group'>
      <span class='text-ink-3'>{icon}</span>
      {chips.map((chip) => (
        <button
          aria-pressed={chip.active}
          class={clsx(
            'focus-ring inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors duration-fast',
            chip.active
              ? 'border-accent bg-accent text-on-accent'
              : 'border-line text-ink-2 hover:bg-canvas-3 hover:text-ink'
          )}
          key={chip.key}
          onClick={chip.onSelect}
          type='button'
        >
          {chip.label}
          <span class='font-mono text-[11px] tabular-nums opacity-70'>{chip.count}</span>
        </button>
      ))}
    </div>
  );

export const LibraryFilters = ({ library }: LibraryFiltersProps): JSX.Element | null => {
  const { folderChips, tagChips } = library.data;

  if (folderChips.length === 0 && tagChips.length === 0) {
    return null;
  }

  return (
    <div class='flex flex-col gap-2'>
      <ChipRow
        chips={folderChips}
        icon={<IconFolder aria-hidden='true' size={15} stroke={1.75} />}
        label='Filter by folder'
      />
      <ChipRow
        chips={tagChips}
        icon={<IconHash aria-hidden='true' size={15} stroke={1.75} />}
        label='Filter by tag'
      />
    </div>
  );
};
