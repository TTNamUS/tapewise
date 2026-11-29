import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import {
  askQuestion,
  createAskConversation,
  deleteAskConversation,
  getAskConversation,
  listAskConversations,
  listenAskDeltas,
  setAskScope
} from '../../../services/desktop/ask.service';
import type {
  AskScope,
  AskSource,
  ConversationInfo,
  ConversationMessage
} from '../../../types/desktop';
import { formatDay, formatTime } from '../../../utils/format';
import { parseMarkdown } from '../../../utils/markdown';
import { useAppContext } from '../../app-shell/context/AppContext';
import { errorMessage } from '../../app-shell/hooks/appRuntime.helpers';
import { useOrganization } from '../../organization/hooks/useOrganization.hook';
import { EVERYTHING, isPinnedTo, pinnedScope, scopeLabel } from './ask.helpers';

interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  pending: boolean;
  error: string | null;
  sources: AskSource[];
}

interface AskOptions {
  /** Pins the chat to one recording (its Chat tab); otherwise the user chooses the scope. */
  recordingId: string | null;
  aiConfigured: boolean;
  suggestions: string[];
  /** Plays the recording from a moment (the Chat tab of that recording). */
  onSeek?: (seconds: number) => void;
  /** Opens a recording at a moment (answers citing recordings). */
  onOpenSource?: (recordingId: string, seconds: number) => void;
  onOpenAiSettings?: () => void;
}

let counter = 0;

const nextId = (prefix: string): string => {
  counter += 1;

  return `${prefix}-${Date.now()}-${counter}`;
};

const fromStored = (message: ConversationMessage): UiMessage => ({
  id: `stored-${message.id}`,
  role: message.role,
  text: message.text,
  pending: false,
  error: message.error,
  sources: message.sources
});

const timeLabel = (updatedAt: number): string => {
  const seconds = String(Math.floor(updatedAt / 1000));

  return `${formatDay(seconds)} ${formatTime(seconds)}`;
};

export const useAsk = ({
  aiConfigured,
  onOpenAiSettings,
  onOpenSource,
  onSeek,
  recordingId,
  suggestions
}: AskOptions) => {
  const app = useAppContext();
  const organization = useOrganization();
  const conversations = useSignal<ConversationInfo[]>([]);
  const activeId = useSignal<string | null>(null);
  const messages = useSignal<UiMessage[]>([]);
  const draftScope = useSignal<AskScope>(EVERYTHING);
  const draft = useSignal('');
  const sending = useSignal(false);
  const error = useSignal<string | null>(null);
  const pinned = recordingId !== null;
  const names = {
    recordings: app.data.snapshot.value.recordings,
    folders: organization.data.folders
  };

  const visible = pinned
    ? conversations.value.filter((item) => isPinnedTo(item.scope, recordingId))
    : conversations.value;
  const active = conversations.value.find((item) => item.id === activeId.value) ?? null;
  const scope = pinned ? pinnedScope(recordingId) : (active?.scope ?? draftScope.value);

  const patch = (id: string, change: Partial<UiMessage>) => {
    messages.value = messages.value.map((message) =>
      message.id === id ? { ...message, ...change } : message
    );
  };

  const refreshConversations = async (): Promise<ConversationInfo[]> => {
    const next = await listAskConversations();

    conversations.value = next;

    return next;
  };

  const open = async (id: string) => {
    try {
      const detail = await getAskConversation(id);

      activeId.value = id;
      messages.value = detail.messages.map(fromStored);
      error.value = null;
    } catch (failure) {
      error.value = errorMessage(failure, 'Unable to open the conversation');
    }
  };

  useEffect(() => {
    let cancelled = false;

    activeId.value = null;
    messages.value = [];
    draft.value = '';
    sending.value = false;
    error.value = null;
    draftScope.value = EVERYTHING;

    listAskConversations()
      .then((next) => {
        if (cancelled) {
          return;
        }

        conversations.value = next;

        const latest = next.find((item) => !pinned || isPinnedTo(item.scope, recordingId));

        if (latest !== undefined) {
          void open(latest.id);
        }
      })
      .catch(() => {
        if (!cancelled) {
          conversations.value = [];
        }
      });

    return () => {
      cancelled = true;
    };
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

  const ensureConversation = async (): Promise<string> => {
    if (activeId.value !== null) {
      return activeId.value;
    }

    const created = await createAskConversation(scope);

    activeId.value = created.id;
    conversations.value = [created, ...conversations.value];

    return created.id;
  };

  const send = async (text: string) => {
    const question = text.trim();

    if (question === '' || sending.value || !aiConfigured) {
      return;
    }

    sending.value = true;
    error.value = null;

    const answerId = nextId('answer');

    try {
      const conversationId = await ensureConversation();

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

      try {
        const answer = await askQuestion({ requestId: answerId, conversationId, question });

        patch(answerId, { text: answer.text, sources: answer.sources, pending: false });
      } catch (failure) {
        patch(answerId, { pending: false, error: errorMessage(failure, 'Unable to answer') });
      }

      await refreshConversations().catch(() => undefined);
    } catch (failure) {
      error.value = errorMessage(failure, 'Unable to start the conversation');
    } finally {
      sending.value = false;
    }
  };

  const newChat = () => {
    activeId.value = null;
    messages.value = [];
    draft.value = '';
    error.value = null;
    draftScope.value = EVERYTHING;
  };

  const sourceFor = (message: UiMessage, tag: string) =>
    message.sources.find((source) => source.tag === tag);

  return {
    data: {
      draft: draft.value,
      suggestions,
      scope,
      scopeLabel: scopeLabel(scope, names),
      error: error.value,
      conversations: visible.map((item) => ({
        id: item.id,
        title: item.title === '' ? 'New chat' : item.title,
        scopeLabel: scopeLabel(item.scope, names),
        timeLabel: timeLabel(item.updatedAt),
        isActive: item.id === activeId.value,
        onSelect: () => {
          void open(item.id);
        },
        onDelete: () => {
          void deleteAskConversation(item.id)
            .then(async () => {
              if (activeId.value === item.id) {
                newChat();
              }

              await refreshConversations();
            })
            .catch((failure: unknown) => {
              error.value = errorMessage(failure, 'Unable to delete the conversation');
            });
        }
      })),
      messages: messages.value.map((message) => ({
        id: message.id,
        isUser: message.role === 'user',
        text: message.text,
        blocks: message.role === 'user' ? [] : parseMarkdown(message.text),
        pending: message.pending,
        error: message.error,
        showSources: onSeek === undefined && message.sources.length > 0,
        sources: message.sources.map((source) => ({
          ...source,
          onOpen: () => onOpenSource?.(source.recordingId, 0)
        })),
        onSeek: (seconds: number) => {
          if (onSeek !== undefined) {
            onSeek(seconds);

            return;
          }

          const only = message.sources.length === 1 ? message.sources[0] : undefined;

          if (only !== undefined) {
            onOpenSource?.(only.recordingId, seconds);
          }
        },
        onCite: (tag: string, seconds: number) => {
          const source = sourceFor(message, tag);

          if (source !== undefined) {
            onOpenSource?.(source.recordingId, seconds);
          }
        },
        citeLabel: (tag: string) => sourceFor(message, tag)?.title ?? tag
      }))
    },
    status: {
      sending: sending.value,
      aiConfigured,
      pinned,
      hasMessages: messages.value.length > 0,
      canPickScope: !pinned
    },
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
      onNewChat: newChat,
      onScope: async (next: AskScope) => {
        if (activeId.value === null) {
          draftScope.value = next;

          return;
        }

        try {
          const updated = await setAskScope(activeId.value, next);

          conversations.value = conversations.value.map((item) =>
            item.id === updated.id ? updated : item
          );
        } catch (failure) {
          error.value = errorMessage(failure, 'Unable to change what this chat covers');
        }
      },
      onOpenAiSettings: () => onOpenAiSettings?.()
    }
  };
};

export type AskModel = ReturnType<typeof useAsk>;
