import { IconTrash } from '@tabler/icons-react';
import { clsx } from 'clsx';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { SectionTitle } from '../../shared/ui/SectionTitle.view';
import type { AskModel } from '../hooks/useAsk.hook';

interface ConversationListProps {
  ask: AskModel;
}

export const ConversationList = ({ ask }: ConversationListProps): JSX.Element => (
  <nav aria-label='Chats' class='flex flex-col gap-2'>
    <SectionTitle class='px-2'>Chats</SectionTitle>
    {ask.data.conversations.length === 0 ? (
      <p class='px-2 text-[13px] text-ink-3'>Your chats are saved here.</p>
    ) : (
      <ul class='flex flex-col gap-0.5'>
        {ask.data.conversations.map((conversation) => (
          <li
            class={clsx(
              'group flex items-center gap-1 rounded-md pr-1 hover:bg-canvas-2',
              conversation.isActive && 'bg-accent-soft'
            )}
            key={conversation.id}
          >
            <button
              class='focus-ring flex min-w-0 flex-1 flex-col gap-0.5 rounded-md px-2 py-2 text-left'
              onClick={conversation.onSelect}
              type='button'
            >
              <span class='truncate text-[13px] font-medium'>{conversation.title}</span>
              <span class='truncate text-[11px] text-ink-3'>
                {conversation.scopeLabel} · {conversation.timeLabel}
              </span>
            </button>
            <Button
              aria-label={`Delete chat ${conversation.title}`}
              class='opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
              onClick={conversation.onDelete}
              size='iconSm'
              variant='ghost'
            >
              <IconTrash aria-hidden='true' size={14} stroke={1.75} />
            </Button>
          </li>
        ))}
      </ul>
    )}
  </nav>
);
