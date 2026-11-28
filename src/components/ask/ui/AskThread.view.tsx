import { IconSend, IconSparkles } from '@tabler/icons-react';
import { clsx } from 'clsx';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Markdown } from '../../shared/ui/Markdown.view';
import { Textarea } from '../../shared/ui/Textarea.view';
import type { AskModel } from '../hooks/useAsk.hook';

interface AskThreadProps {
  ask: AskModel;
  placeholder: string;
}

type Message = AskModel['data']['messages'][number];

const MessageBubble = ({ message }: { message: Message }): JSX.Element => (
  <li class={clsx('flex flex-col gap-2', message.isUser && 'items-end')}>
    {message.isUser ? (
      <p class='max-w-[85%] select-text whitespace-pre-wrap rounded-lg bg-canvas-3 px-3 py-2 text-[14px]'>
        {message.text}
      </p>
    ) : (
      <div class='flex max-w-full flex-col gap-2'>
        {message.pending && message.text === '' ? (
          <p class='text-[13px] text-ink-3'>Thinking…</p>
        ) : (
          <Markdown
            blocks={message.blocks}
            citeLabel={message.citeLabel}
            class='select-text'
            onCite={message.onCite}
            onSeek={message.onSeek}
          />
        )}
        {message.error === null ? null : <p class='text-[13px] text-ember'>{message.error}</p>}
        {message.sources.length === 0 ? null : (
          <div class='flex flex-wrap items-center gap-2 text-[12px] text-ink-3'>
            Sources
            {message.sources.map((source) => (
              <button
                class='focus-ring rounded-full border border-line px-2 py-0.5 text-ink-2 hover:bg-canvas-3'
                key={source.tag}
                onClick={source.onOpen}
                type='button'
              >
                {source.title}
              </button>
            ))}
          </div>
        )}
      </div>
    )}
  </li>
);

export const AskThread = ({ ask, placeholder }: AskThreadProps): JSX.Element => (
  <div class='flex flex-col gap-5'>
    {ask.status.aiConfigured ? null : (
      <div class='flex flex-col items-start gap-2 rounded-lg bg-amber-soft px-4 py-3 text-[13px]'>
        Asking needs an AI provider. Add one in Settings to enable questions.
        <Button onClick={ask.actions.onOpenAiSettings} size='sm' variant='outline'>
          Open AI settings
        </Button>
      </div>
    )}

    {ask.data.messages.length === 0 ? (
      <div class='flex flex-col items-start gap-3'>
        <p class='flex items-center gap-2 text-[13px] text-ink-2'>
          <IconSparkles aria-hidden='true' size={15} stroke={1.75} />
          Try one of these
        </p>
        <div class='flex flex-wrap gap-2'>
          {ask.data.suggestions.map((suggestion) => (
            <button
              class='focus-ring rounded-full border border-line px-3 py-1.5 text-[13px] text-ink-2 hover:bg-canvas-3 disabled:opacity-50'
              disabled={!ask.status.aiConfigured || ask.status.sending}
              key={suggestion}
              onClick={() => ask.actions.onSuggestion(suggestion)}
              type='button'
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>
    ) : (
      <ul class='flex flex-col gap-5'>
        {ask.data.messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
      </ul>
    )}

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
        <div class='flex items-center gap-2'>
          {ask.status.canClear ? (
            <Button onClick={ask.actions.onClear} size='sm' variant='ghost'>
              Clear
            </Button>
          ) : null}
          <Button
            disabled={
              !ask.status.aiConfigured || ask.status.sending || ask.data.draft.trim() === ''
            }
            onClick={ask.actions.onSend}
            size='sm'
            variant='primary'
          >
            <IconSend aria-hidden='true' size={14} stroke={1.75} />
            {ask.status.sending ? 'Answering…' : 'Ask'}
          </Button>
        </div>
      </div>
      <div id='ask-end' />
    </div>
  </div>
);
