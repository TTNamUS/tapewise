import { IconFilter, IconHistory, IconPlus } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Menu } from '../../shared/ui/Menu.view';
import type { AskModel } from '../hooks/useAsk.hook';
import type { AskScopePickerModel } from '../hooks/useAskScopePicker.hook';

interface AskToolbarProps {
  ask: AskModel;
  /** Only on the Ask page, where the scope can be changed. */
  picker?: AskScopePickerModel;
}

export const AskToolbar = ({ ask, picker }: AskToolbarProps): JSX.Element => (
  <div class='flex flex-wrap items-center justify-between gap-2'>
    {picker === undefined ? (
      <span class='text-[13px] text-ink-3'>Only this recording is used to answer.</span>
    ) : (
      <Button onClick={picker.actions.onOpen} size='sm' variant='outline'>
        <IconFilter aria-hidden='true' size={14} stroke={1.75} />
        <span class='max-w-72 truncate'>{ask.data.scopeLabel}</span>
      </Button>
    )}
    <div class='flex items-center gap-2'>
      {picker === undefined && ask.data.conversations.length > 0 ? (
        <Menu
          ariaLabel='Earlier chats'
          icon={<IconHistory aria-hidden='true' size={15} stroke={1.75} />}
          items={ask.data.conversations.map((conversation) => ({
            label: `${conversation.title} · ${conversation.timeLabel}`,
            onSelect: conversation.onSelect
          }))}
          label='History'
        />
      ) : null}
      <Button
        disabled={!ask.status.hasMessages}
        onClick={ask.actions.onNewChat}
        size='sm'
        variant='outline'
      >
        <IconPlus aria-hidden='true' size={14} stroke={1.75} />
        New chat
      </Button>
    </div>
  </div>
);
