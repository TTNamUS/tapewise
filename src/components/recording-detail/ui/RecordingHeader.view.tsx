import { IconFolderOpen, IconPencil, IconRefresh, IconShare, IconTrash } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Input } from '../../shared/ui/Input.view';
import { Menu } from '../../shared/ui/Menu.view';
import { StatusBadge } from '../../shared/ui/StatusBadge.view';
import type { RecordingDetailModel } from '../hooks/useRecordingDetail.hook';

interface RecordingHeaderProps {
  detail: RecordingDetailModel;
  title: string;
}

export const RecordingHeader = ({ detail, title }: RecordingHeaderProps): JSX.Element => (
  <header class='flex items-start justify-between gap-4'>
    <div class='flex min-w-0 flex-1 flex-col gap-2'>
      {detail.status.editingTitle ? (
        <form class='flex items-center gap-2' onSubmit={detail.actions.onSubmitTitle}>
          <Input
            aria-label='Recording title'
            autofocus
            class='h-10 flex-1 font-semibold text-[18px]'
            onInput={detail.actions.onTitleInput}
            onKeyDown={detail.actions.onTitleKeyDown}
            value={detail.data.titleDraft ?? ''}
          />
          <Button disabled={detail.status.busy} type='submit' variant='primary'>
            Save
          </Button>
        </form>
      ) : (
        <div class='flex items-center gap-2'>
          <h1 class='truncate font-semibold text-[22px] leading-tight tracking-tight'>{title}</h1>
          <Button
            aria-label='Rename recording'
            onClick={detail.actions.onStartTitleEdit}
            size='iconSm'
            variant='ghost'
          >
            <IconPencil aria-hidden='true' size={16} stroke={1.75} />
          </Button>
        </div>
      )}
      <p class='flex items-center gap-2 text-ink-2'>
        {detail.data.dateLabel}
        <span class='font-mono text-[13px] tabular-nums'>{detail.data.durationLabel}</span>
        <StatusBadge status={detail.data.status} />
      </p>
    </div>
    <div class='flex shrink-0 items-center gap-2'>
      <Button
        aria-label='Open folder'
        onClick={detail.actions.onOpenFolder}
        size='iconSm'
        title='Open the recording folder'
        variant='ghost'
      >
        <IconFolderOpen aria-hidden='true' size={16} stroke={1.75} />
      </Button>
      <Menu
        ariaLabel='Share'
        icon={<IconShare aria-hidden='true' size={15} stroke={1.75} />}
        items={detail.share.items}
        label='Share'
      />
      <Menu
        ariaLabel='Re-run summary'
        icon={<IconRefresh aria-hidden='true' size={15} stroke={1.75} />}
        items={detail.data.rerunItems.map((item) => ({
          ...item,
          disabled: item.disabled || detail.status.busy
        }))}
        label='Re-run'
      />
      <Button
        aria-label='Delete recording'
        onClick={detail.actions.onAskDelete}
        size='iconSm'
        variant='danger'
      >
        <IconTrash aria-hidden='true' size={15} stroke={1.75} />
      </Button>
    </div>
  </header>
);
