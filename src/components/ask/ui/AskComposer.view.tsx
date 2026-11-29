import { IconSend } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Textarea } from '../../shared/ui/Textarea.view';
import type { AskModel } from '../hooks/useAsk.hook';

interface AskComposerProps {
  ask: AskModel;
  placeholder: string;
}

export const AskComposer = ({ ask, placeholder }: AskComposerProps): JSX.Element => (
  <div class='flex flex-col gap-2'>
    <Textarea
      aria-label='Ask a question'
      class='min-h-20 resize-none'
      disabled={!ask.status.aiConfigured}
      onInput={ask.actions.onDraft}
      onKeyDown={ask.actions.onKeyDown}
      placeholder={placeholder}
      value={ask.data.draft}
    />
    <div class='flex items-center justify-between gap-3'>
      <span class='text-[12px] text-ink-3'>Enter to send, Shift+Enter for a new line</span>
      <Button
        disabled={!ask.status.aiConfigured || ask.status.sending || ask.data.draft.trim() === ''}
        onClick={ask.actions.onSend}
        size='sm'
        variant='primary'
      >
        <IconSend aria-hidden='true' size={14} stroke={1.75} />
        {ask.status.sending ? 'Answering…' : 'Ask'}
      </Button>
    </div>
  </div>
);
