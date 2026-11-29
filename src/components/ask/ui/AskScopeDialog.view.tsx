import { clsx } from 'clsx';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Dialog } from '../../shared/ui/Dialog.view';
import { Input } from '../../shared/ui/Input.view';
import { SectionTitle } from '../../shared/ui/SectionTitle.view';
import type { AskScopePickerModel } from '../hooks/useAskScopePicker.hook';

interface AskScopeDialogProps {
  picker: AskScopePickerModel;
}

interface ChipProps {
  checked: boolean;
  count: number;
  label: string;
  onToggle: () => void;
}

const Chip = ({ checked, count, label, onToggle }: ChipProps): JSX.Element => (
  <button
    aria-pressed={checked}
    class={clsx(
      'focus-ring inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors duration-fast',
      checked
        ? 'border-ink bg-ink text-canvas'
        : 'border-line text-ink-2 hover:bg-canvas-3 hover:text-ink'
    )}
    onClick={onToggle}
    type='button'
  >
    {label}
    <span class='font-mono text-[11px] tabular-nums opacity-70'>{count}</span>
  </button>
);

export const AskScopeDialog = ({ picker }: AskScopeDialogProps): JSX.Element => {
  const { actions, data } = picker;

  return (
    <Dialog
      actions={
        <>
          <Button onClick={actions.onClear} variant='ghost'>
            All recordings
          </Button>
          <Button onClick={actions.onCancel} variant='ghost'>
            Cancel
          </Button>
          <Button onClick={actions.onApply} variant='primary'>
            Use this selection
          </Button>
        </>
      }
      onOpenChange={actions.onCancel}
      open={data.open}
      size='lg'
      title='What should this chat cover?'
    >
      <div class='flex flex-col gap-5 text-[13px]'>
        <p class='text-ink-2'>
          Pick recordings, folders or tags. Answers use the union of everything you pick. Leave it
          empty to search all recordings. Selected: <strong>{data.summary}</strong>
        </p>

        {data.folders.length === 0 ? null : (
          <section class='flex flex-col gap-2'>
            <SectionTitle>Folders</SectionTitle>
            <div class='flex flex-wrap gap-2'>
              {data.folders.map((folder) => (
                <Chip
                  checked={folder.checked}
                  count={folder.count}
                  key={folder.id}
                  label={folder.name}
                  onToggle={folder.onToggle}
                />
              ))}
            </div>
          </section>
        )}

        {data.tags.length === 0 ? null : (
          <section class='flex flex-col gap-2'>
            <SectionTitle>Tags</SectionTitle>
            <div class='flex flex-wrap gap-2'>
              {data.tags.map((item) => (
                <Chip
                  checked={item.checked}
                  count={item.count}
                  key={item.tag}
                  label={`#${item.tag}`}
                  onToggle={item.onToggle}
                />
              ))}
            </div>
          </section>
        )}

        <section class='flex flex-col gap-2'>
          <SectionTitle>Recordings</SectionTitle>
          <Input
            aria-label='Search recordings'
            onInput={actions.onQuery}
            placeholder='Search by title'
            value={data.query}
          />
          <ul class='flex max-h-56 flex-col overflow-y-auto rounded-lg border border-line'>
            {data.recordings.map((recording) => (
              <li class='border-line border-b last:border-b-0' key={recording.id}>
                <button
                  aria-pressed={recording.checked}
                  class={clsx(
                    'focus-ring flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-canvas-2',
                    recording.checked && 'bg-accent-soft'
                  )}
                  onClick={recording.onToggle}
                  type='button'
                >
                  <span class='w-4 text-accent'>{recording.checked ? '✓' : ''}</span>
                  <span class='min-w-0 flex-1 truncate'>{recording.title}</span>
                  <span class='shrink-0 text-ink-3'>{recording.dateLabel}</span>
                </button>
              </li>
            ))}
          </ul>
          {data.hiddenCount === 0 ? null : (
            <p class='text-ink-3'>{data.hiddenCount} more, narrow the search to see them.</p>
          )}
        </section>
      </div>
    </Dialog>
  );
};
