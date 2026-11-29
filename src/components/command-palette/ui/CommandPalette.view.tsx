import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { IconSearch } from '@tabler/icons-react';
import { clsx } from 'clsx';
import type { JSX } from 'preact';
import { Input } from '../../shared/ui/Input.view';
import { Kbd } from '../../shared/ui/Kbd.view';
import type { CommandPaletteModel } from '../hooks/useCommandPalette.hook';

interface CommandPaletteViewProps {
  palette: CommandPaletteModel;
}

export const CommandPaletteView = ({ palette }: CommandPaletteViewProps): JSX.Element => (
  <BaseDialog.Root onOpenChange={palette.actions.onOpenChange} open={palette.status.open}>
    <BaseDialog.Portal>
      <BaseDialog.Backdrop class='fixed inset-0 z-40 bg-ink/30' />
      <BaseDialog.Popup class='rise fixed top-[12vh] left-1/2 z-50 flex max-h-[min(520px,76vh)] w-[min(620px,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-line bg-canvas shadow-float outline-none'>
        <BaseDialog.Title class='sr-only'>Search and commands</BaseDialog.Title>
        <div class='flex items-center gap-2 border-line border-b px-4'>
          <IconSearch aria-hidden='true' class='shrink-0 text-ink-3' size={17} stroke={1.75} />
          <Input
            aria-label='Search recordings, transcripts and commands'
            autofocus
            class='h-12 flex-1 border-0 bg-transparent px-0 focus:border-0'
            onInput={palette.actions.onInput}
            onKeyDown={palette.actions.onKeyDown}
            placeholder='Search recordings, transcripts, commands…'
            value={palette.data.query}
          />
          <Kbd>Esc</Kbd>
        </div>

        <div class='scroll-pane flex min-h-0 flex-1 flex-col gap-3 p-2' role='listbox'>
          {palette.data.hasResults ? null : (
            <p class='px-3 py-8 text-center text-ink-2'>Nothing matches “{palette.data.query}”.</p>
          )}
          {palette.data.groups.map((group) => (
            <div class='flex flex-col gap-0.5' key={group.label}>
              <h2 class='px-3 py-1 font-semibold text-[11px] text-ink-3 uppercase tracking-[0.12em]'>
                {group.label}
              </h2>
              {group.entries.map((entry) => (
                <button
                  aria-selected={entry.isActive}
                  class={clsx(
                    'flex h-10 w-full items-center gap-3 rounded-md px-3 text-left transition-colors duration-fast',
                    entry.isActive ? 'bg-accent-soft' : 'hover:bg-canvas-2'
                  )}
                  data-palette-active={entry.isActive}
                  key={entry.id}
                  onClick={entry.onSelect}
                  onMouseMove={entry.onHover}
                  role='option'
                  type='button'
                >
                  <entry.icon
                    aria-hidden='true'
                    class={entry.isActive ? 'text-accent' : 'text-ink-3'}
                    size={17}
                    stroke={1.75}
                  />
                  <span class='min-w-0 flex-1 truncate text-sm'>{entry.title}</span>
                  <span class='max-w-[45%] shrink-0 truncate text-[12px] text-ink-3'>
                    {entry.subtitle}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>

        <div class='flex items-center gap-4 border-line border-t px-4 py-2 text-[12px] text-ink-3'>
          <span class='flex items-center gap-1.5'>
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd>
            move
          </span>
          <span class='flex items-center gap-1.5'>
            <Kbd>Enter</Kbd>
            open
          </span>
        </div>
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  </BaseDialog.Root>
);
