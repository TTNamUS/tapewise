import { IconFolder, IconHash, IconX } from '@tabler/icons-react';
import { clsx } from 'clsx';
import type { JSX } from 'preact';
import { Select } from '../../shared/ui/Select.view';
import type { LibraryModel } from '../hooks/useLibrary.hook';

type FilterSelect = LibraryModel['data']['folderSelect'];

interface LibraryFiltersProps {
  library: LibraryModel;
}

interface FilterFieldProps {
  field: FilterSelect;
  icon: JSX.Element;
}

const FilterField = ({ field, icon }: FilterFieldProps): JSX.Element | null =>
  field.options.length < 2 ? null : (
    <div class='relative min-w-0 flex-1'>
      <span
        class={clsx(
          'pointer-events-none absolute top-1/2 left-2.5 z-10 -translate-y-1/2',
          field.active ? 'text-accent' : 'text-ink-3'
        )}
      >
        {icon}
      </span>
      <Select
        class={clsx('h-8 pr-2 pl-8 text-[13px]', field.active && 'border-accent bg-accent-soft')}
        onValueChange={field.onChange}
        options={field.options}
        value={field.value}
      />
    </div>
  );

export const LibraryFilters = ({ library }: LibraryFiltersProps): JSX.Element | null => {
  const { filtersActive, folderSelect, hasFilters, tagSelect } = library.data;

  if (!hasFilters) {
    return null;
  }

  return (
    <div class='flex flex-col gap-1.5'>
      <div class='flex items-center gap-2'>
        <FilterField
          field={folderSelect}
          icon={<IconFolder aria-hidden='true' size={14} stroke={1.75} />}
        />
        <FilterField
          field={tagSelect}
          icon={<IconHash aria-hidden='true' size={14} stroke={1.75} />}
        />
      </div>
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
