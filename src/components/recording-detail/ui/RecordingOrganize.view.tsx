import { IconFolder, IconX } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Input } from '../../shared/ui/Input.view';
import { Menu } from '../../shared/ui/Menu.view';
import type { RecordingDetailModel } from '../hooks/useRecordingDetail.hook';

interface RecordingOrganizeProps {
  detail: RecordingDetailModel;
}

export const RecordingOrganize = ({ detail }: RecordingOrganizeProps): JSX.Element => {
  const { data, status, actions } = detail.organize;

  return (
    <div class='flex flex-col gap-2'>
      <div class='flex flex-wrap items-center gap-2'>
        {data.folderDraft === null ? (
          <Menu
            ariaLabel='Folder'
            icon={<IconFolder aria-hidden='true' size={15} stroke={1.75} />}
            items={data.folderItems.map((item) => ({ ...item, disabled: status.busy }))}
            label={data.folderLabel}
          />
        ) : (
          <form class='flex items-center gap-2' onSubmit={actions.onFolderSubmit}>
            <Input
              aria-label='New folder name'
              autofocus
              class='h-8 w-44'
              onInput={actions.onFolderInput}
              onKeyDown={actions.onFolderKeyDown}
              placeholder='Folder name'
              value={data.folderDraft}
            />
            <Button disabled={status.busy} size='sm' type='submit' variant='primary'>
              Create
            </Button>
            <Button onClick={actions.onCancelFolder} size='sm' variant='ghost'>
              Cancel
            </Button>
          </form>
        )}
        {data.tags.map((item) => (
          <span
            class='inline-flex h-7 items-center gap-1 rounded-full bg-canvas-3 pr-1 pl-3 text-[13px] text-ink-2'
            key={item.tag}
          >
            #{item.tag}
            <button
              aria-label={`Remove tag ${item.tag}`}
              class='focus-ring inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-canvas hover:text-ink'
              disabled={status.busy}
              onClick={item.onRemove}
              type='button'
            >
              <IconX aria-hidden='true' size={12} stroke={2} />
            </button>
          </span>
        ))}
        <form onSubmit={actions.onTagSubmit}>
          <Input
            aria-label='Add tag'
            class='h-7 w-28 text-[13px]'
            onInput={actions.onTagInput}
            placeholder='+ add tag'
            value={data.tagDraft}
          />
        </form>
      </div>
      {data.error === null ? null : <p class='text-[13px] text-ember'>{data.error}</p>}
    </div>
  );
};
