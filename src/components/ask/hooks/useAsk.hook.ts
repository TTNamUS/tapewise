import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { askQuestion, listenAskDeltas } from '../../../services/desktop/ask.service';
import type { AskSource, AskTurn } from '../../../types/desktop';
import { parseMarkdown } from '../../../utils/markdown';
import { errorMessage } from '../../app-shell/hooks/appRuntime.helpers';

interface AskMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  pending: boolean;
  error: string | null;
  sources: AskSource[];
}

interface AskOptions {
  /** `null` asks across the whole library. */
  recordingId: string | null;
  aiConfigured: boolean;
  suggestions: string[];
  /** Plays the recording from a moment (single-recording answers). */
  onSeek?: (seconds: number) => void;
  /** Opens another recording at a moment (library answers). */
  onOpenSource?: (recordingId: string, seconds: number) => void;
  onOpenAiSettings?: () => void;
}

const HISTORY_TURNS = 8;
let counter = 0;

const nextId = (prefix: string): string => {
  counter += 1;

  return `${prefix}-${Date.now()}-${counter}`;
};

export const useAsk = ({
  aiConfigured,
  onOpenAiSettings,
  onOpenSource,
  onSeek,
  recordingId,
  suggestions
}: AskOptions) => {
  const messages = useSignal<AskMessage[]>([]);
  const draft = useSignal('');
  const sending = useSignal(false);

  const patch = (id: string, change: Partial<AskMessage>) => {
    messages.value = messages.value.map((message) =>
      message.id === id ? { ...message, ...change } : message
    );
  };

  useEffect(() => {
    messages.value = [];
    draft.value = '';
    sending.value = false;
  }, [recordingId]);

  useEffect(() => {
    if (!('__TAURI_INTERNALS__' in window)) {
      return;
    }

    const stop = listenAskDeltas(({ delta, requestId }) => {
      const current = messages.value.find((message) => message.id === requestId);

      if (current !== undefined) {
        patch(requestId, { text: current.text + delta });
      }
    });

    return () => {
      void stop.then((unlisten) => unlisten());
    };
  }, []);

  useEffect(() => {
    document.getElementById('ask-end')?.scrollIntoView({ block: 'end' });
  }, [messages.value]);

  const send = async (text: string) => {
    const question = text.trim();

    if (question === '' || sending.value || !aiConfigured) {
      return;
    }

    const answerId = nextId('answer');
    const history: AskTurn[] = messages.value
      .filter((message) => !message.pending && message.error === null && message.text !== '')
      .slice(-HISTORY_TURNS)
      .map((message) => ({ role: message.role, content: message.text }));

    messages.value = [
      ...messages.value,
      {
        id: nextId('question'),
        role: 'user',
        text: question,
        pending: false,
        error: null,
        sources: []
      },
      { id: answerId, role: 'assistant', text: '', pending: true, error: null, sources: [] }
    ];
    draft.value = '';
    sending.value = true;

    try {
      const answer = await askQuestion({ requestId: answerId, recordingId, question, history });

      patch(answerId, { text: answer.text, sources: answer.sources, pending: false });
    } catch (error) {
      patch(answerId, { pending: false, error: errorMessage(error, 'Unable to answer') });
    } finally {
      sending.value = false;
    }
  };

  const sourceFor = (message: AskMessage, tag: string) =>
    message.sources.find((source) => source.tag === tag);

  return {
    data: {
      draft: draft.value,
      suggestions,
      messages: messages.value.map((message) => ({
        id: message.id,
        isUser: message.role === 'user',
        text: message.text,
        blocks: message.role === 'user' ? [] : parseMarkdown(message.text),
        pending: message.pending,
        error: message.error,
        sources: message.sources.map((source) => ({
          ...source,
          onOpen: () => onOpenSource?.(source.recordingId, 0)
        })),
        onSeek: (seconds: number) => onSeek?.(seconds),
        onCite: (tag: string, seconds: number) => {
          const source = sourceFor(message, tag);

          if (source !== undefined) {
            onOpenSource?.(source.recordingId, seconds);
          }
        },
        citeLabel: (tag: string) => sourceFor(message, tag)?.title ?? tag
      }))
    },
    status: { sending: sending.value, aiConfigured, canClear: messages.value.length > 0 },
    actions: {
      onDraft: (event: JSX.TargetedEvent<HTMLTextAreaElement>) => {
        draft.value = event.currentTarget.value;
      },
      onKeyDown: (event: JSX.TargetedKeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          void send(draft.value);
        }
      },
      onSend: () => send(draft.value),
      onSuggestion: (text: string) => send(text),
      onClear: () => {
        messages.value = [];
      },
      onOpenAiSettings: () => onOpenAiSettings?.()
    }
  };
};

export type AskModel = ReturnType<typeof useAsk>;
