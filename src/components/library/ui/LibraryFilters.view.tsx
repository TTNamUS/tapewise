import { IconFolder, IconHash, IconX } from '@tabler/icons-react';
import { clsx } from 'clsx';
import type { JSX } from 'preact';
import type { LibraryModel } from '../hooks/useLibrary.hook';

type Chip = LibraryModel['data']['folderChips'][number];

interface LibraryFiltersProps {
  library: LibraryModel;
}

interface ChipGroupProps {
  chips: Chip[];
  icon: JSX.Element;
  label: string;
  prefix?: string;
}

const ChipGroup = ({ chips, icon, label, prefix }: ChipGroupProps): JSX.Element | null =>
  chips.length === 0 ? null : (
    <div class='flex flex-col gap-1.5'>
      <span class='flex items-center gap-1.5 px-1 font-semibold text-[11px] text-ink-3 uppercase tracking-[0.12em]'>
        {icon}
        {label}
      </span>
      <div
        aria-label={`Filter by ${label.toLowerCase()}`}
        class='scroll-pane flex max-h-[4.75rem] flex-wrap items-center gap-1.5 pr-1'
        role='group'
      >
        {chips.map((chip) => (
          <button
            aria-pressed={chip.active}
            class={clsx(
              'focus-ring inline-flex h-6 max-w-full items-center gap-1.5 rounded-full px-2.5 text-[12px] transition-colors duration-fast',
              chip.active
                ? 'bg-accent text-on-accent'
                : 'bg-canvas-3 text-ink-2 hover:bg-line hover:text-ink'
            )}
            key={chip.key}
            onClick={chip.onSelect}
            title={chip.label}
            type='button'
          >
            <span class='truncate'>
              {prefix}
              {chip.label}
            </span>
            <span class='shrink-0 font-mono text-[11px] tabular-nums opacity-70'>{chip.count}</span>
          </button>
        ))}
      </div>
    </div>
  );

export const LibraryFilters = ({ library }: LibraryFiltersProps): JSX.Element | null => {
  const { filtersActive, folderChips, tagChips } = library.data;

  if (folderChips.length === 0 && tagChips.length === 0) {
    return null;
  }

  return (
    <div class='flex flex-col gap-2.5 rounded-lg border border-line bg-canvas-2 p-2.5'>
      <ChipGroup
        chips={folderChips}
        icon={<IconFolder aria-hidden='true' size={12} stroke={2} />}
        label='Folders'
      />
      <ChipGroup
        chips={tagChips}
        icon={<IconHash aria-hidden='true' size={12} stroke={2} />}
        label='Tags'
        prefix='#'
      />
      {filtersActive ? (
        <button
          class='focus-ring inline-flex h-6 items-center gap-1 self-start rounded-md px-1.5 text-[12px] text-ink-2 hover:bg-canvas-3 hover:text-ink'
          onClick={library.actions.onClearFilters}
          type='button'
        >
          <IconX aria-hidden='true' size={12} stroke={2} />
          Clear filters
        </button>
      ) : null}
    </div>
  );
};
