import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppContext } from '../components/app-shell/context/AppContext';
import { useAsk } from '../components/ask/hooks/useAsk.hook';
import {
  askQuestion,
  createAskConversation,
  deleteAskConversation,
  getAskConversation,
  listAskConversations,
  listenAskDeltas,
  setAskScope
} from '../services/desktop/ask.service';
import { listOrganization } from '../services/desktop/organization.service';
import { organizationStore } from '../stores/organization.store';
import type { AskDelta, AskScope, ConversationInfo } from '../types/desktop';

vi.mock('../components/app-shell/context/AppContext', () => ({ useAppContext: vi.fn() }));
vi.mock('../services/desktop/organization.service', () => ({ listOrganization: vi.fn() }));
vi.mock('../services/desktop/ask.service', () => ({
  askQuestion: vi.fn(),
  createAskConversation: vi.fn(),
  deleteAskConversation: vi.fn(),
  getAskConversation: vi.fn(),
  listAskConversations: vi.fn(),
  listenAskDeltas: vi.fn(),
  setAskScope: vi.fn()
}));

const EVERYTHING: AskScope = { recordingIds: [], folderIds: [], tags: [] };
const conversation = (
  id: string,
  title: string,
  scope: AskScope = EVERYTHING
): ConversationInfo => ({ id, title, scope, updatedAt: 1_700_000_000_000, messageCount: 2 });

const onSeek = vi.fn();
const onOpenSource = vi.fn();
const onOpenAiSettings = vi.fn();
let emit: (delta: AskDelta) => void = () => undefined;

const setup = (overrides: Partial<Parameters<typeof useAsk>[0]> = {}) =>
  renderHook(
    (props: Partial<Parameters<typeof useAsk>[0]>) =>
      useAsk({
        recordingId: null,
        aiConfigured: true,
        suggestions: ['Summarize'],
        onOpenSource,
        onOpenAiSettings,
        ...props
      }),
    { initialProps: overrides }
  );

beforeEach(() => {
  vi.clearAllMocks();
  for (const mocked of [
    askQuestion,
    createAskConversation,
    deleteAskConversation,
    getAskConversation,
    listAskConversations,
    setAskScope
  ]) {
    vi.mocked(mocked).mockReset();
  }
  organizationStore.data.value = {
    folders: [{ id: 'f1', name: 'Clients', defaultTemplateId: '', recordingCount: 2 }],
    recordings: []
  };
  vi.mocked(listOrganization).mockResolvedValue(organizationStore.data.value);
  vi.mocked(listAskConversations).mockResolvedValue([]);
  vi.mocked(useAppContext).mockReturnValue({
    data: {
      snapshot: {
        value: {
          recordings: [
            { id: 'a', title: 'Budget sync' },
            { id: 'b', title: 'Hiring chat' }
          ]
        }
      }
    }
  } as never);
  Object.defineProperty(window, '__TAURI_INTERNALS__', { value: {}, configurable: true });
  vi.mocked(listenAskDeltas).mockImplementation(async (handler) => {
    emit = handler;

    return () => undefined;
  });
});

describe('useAsk conversations', () => {
  it('opens the latest saved conversation with its messages and sources', async () => {
    vi.mocked(listAskConversations).mockResolvedValue([
      conversation('c2', 'Budget?'),
      conversation('c1', 'Older')
    ]);
    vi.mocked(getAskConversation).mockResolvedValue({
      info: conversation('c2', 'Budget?'),
      messages: [
        { id: 1, role: 'user', text: 'Budget?', sources: [], error: null },
        {
          id: 2,
          role: 'assistant',
          text: 'About 5k [S1 1:05]',
          sources: [{ tag: 'S1', recordingId: 'a', title: 'Budget sync' }],
          error: null
        }
      ]
    });
    const { result } = setup();

    await waitFor(() => expect(result.current.data.messages).toHaveLength(2));
    expect(getAskConversation).toHaveBeenCalledWith('c2');
    expect(result.current.data.conversations.map((item) => [item.title, item.isActive])).toEqual([
      ['Budget?', true],
      ['Older', false]
    ]);
    expect(result.current.data.messages[1].showSources).toBe(true);
    expect(result.current.data.messages[1].citeLabel('S1')).toBe('Budget sync');
  });

  it('creates a conversation with the chosen scope on the first question and saves the answer', async () => {
    const scope: AskScope = { recordingIds: [], folderIds: ['f1'], tags: ['budget'] };

    vi.mocked(createAskConversation).mockResolvedValue(conversation('c1', '', scope));
    vi.mocked(askQuestion).mockResolvedValue({ text: 'About **5k**', sources: [] });
    vi.mocked(listAskConversations)
      .mockResolvedValueOnce([])
      .mockResolvedValue([conversation('c1', 'How much?', scope)]);
    const { result } = setup();

    await waitFor(() => expect(listAskConversations).toHaveBeenCalled());
    await act(() => result.current.actions.onScope(scope));
    expect(result.current.data.scopeLabel).toBe('Clients · #budget');

    await act(() => result.current.actions.onSuggestion('  How much?  '));

    expect(createAskConversation).toHaveBeenCalledWith(scope);
    expect(askQuestion).toHaveBeenCalledWith(
      expect.objectContaining({ conversationId: 'c1', question: 'How much?' })
    );
    expect(result.current.data.messages.map((message) => message.text)).toEqual([
      'How much?',
      'About **5k**'
    ]);
    expect(result.current.data.conversations[0].title).toBe('How much?');
    expect(result.current.data.conversations[0].isActive).toBe(true);
  });

  it('keeps using the same conversation for follow-up questions', async () => {
    vi.mocked(createAskConversation).mockResolvedValue(conversation('c1', ''));
    vi.mocked(askQuestion).mockResolvedValue({ text: 'ok', sources: [] });
    vi.mocked(listAskConversations).mockResolvedValue([conversation('c1', 'First')]);
    const { result } = setup();

    await act(() => result.current.actions.onSuggestion('First'));
    await act(() => result.current.actions.onSuggestion('Second'));

    expect(createAskConversation).toHaveBeenCalledTimes(1);
    expect(vi.mocked(askQuestion).mock.calls.map((call) => call[0].conversationId)).toEqual([
      'c1',
      'c1'
    ]);
    expect(vi.mocked(askQuestion).mock.calls[0][0]).not.toHaveProperty('history');
  });

  it('appends streamed text to the pending answer for its request only', async () => {
    let finish: (value: { text: string; sources: [] }) => void = () => undefined;

    vi.mocked(createAskConversation).mockResolvedValue(conversation('c1', ''));
    vi.mocked(askQuestion).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const { result } = setup();

    act(() => {
      void result.current.actions.onSuggestion('Hi');
    });
    await waitFor(() => expect(askQuestion).toHaveBeenCalled());

    const requestId = vi.mocked(askQuestion).mock.calls[0][0].requestId;

    act(() => emit({ requestId, delta: 'Hel' }));
    act(() => emit({ requestId: 'other', delta: 'IGNORED' }));
    act(() => emit({ requestId, delta: 'lo' }));
    expect(result.current.data.messages[1].text).toBe('Hello');
    expect(result.current.data.messages[1].pending).toBe(true);

    await act(async () => finish({ text: 'Hello there', sources: [] }));
    await waitFor(() => expect(result.current.status.sending).toBe(false));
    expect(result.current.data.messages[1].text).toBe('Hello there');
    expect(result.current.data.messages[1].pending).toBe(false);
  });

  it('shows an error on the answer and lets the user ask again', async () => {
    vi.mocked(createAskConversation).mockResolvedValue(conversation('c1', ''));
    vi.mocked(askQuestion).mockRejectedValueOnce('The AI provider rejected the key');
    vi.mocked(askQuestion).mockResolvedValueOnce({ text: 'ok', sources: [] });
    const { result } = setup();

    await act(() => result.current.actions.onSuggestion('First'));
    expect(result.current.data.messages[1].error).toBe('The AI provider rejected the key');

    await act(() => result.current.actions.onSuggestion('Second'));
    expect(result.current.data.messages[3].text).toBe('ok');
  });

  it('reports a conversation that cannot be created and does nothing without an AI provider', async () => {
    vi.mocked(createAskConversation).mockRejectedValue('Choose at most 200 recordings');
    const { result } = setup();

    await act(() => result.current.actions.onSuggestion('Hello'));
    expect(result.current.data.error).toBe('Choose at most 200 recordings');
    expect(askQuestion).not.toHaveBeenCalled();

    const idle = setup({ aiConfigured: false });

    await act(() => idle.result.current.actions.onSuggestion('Hello'));
    expect(createAskConversation).toHaveBeenCalledTimes(1);
    idle.result.current.actions.onOpenAiSettings();
    expect(onOpenAiSettings).toHaveBeenCalled();
  });

  it('starts a new chat, switches chats and deletes the open one', async () => {
    vi.mocked(listAskConversations).mockResolvedValue([
      conversation('c2', 'Second'),
      conversation('c1', 'First')
    ]);
    vi.mocked(getAskConversation).mockImplementation(async (id) => ({
      info: conversation(id, id),
      messages: [{ id: 1, role: 'user', text: `in ${id}`, sources: [], error: null }]
    }));
    vi.mocked(deleteAskConversation).mockResolvedValue(undefined);
    const { result } = setup();

    await waitFor(() => expect(result.current.data.messages[0]?.text).toBe('in c2'));

    act(() => result.current.data.conversations[1].onSelect());
    await waitFor(() => expect(result.current.data.messages[0]?.text).toBe('in c1'));

    act(() => result.current.actions.onNewChat());
    expect(result.current.data.messages).toHaveLength(0);
    expect(result.current.data.conversations.every((item) => !item.isActive)).toBe(true);

    act(() => result.current.data.conversations[0].onSelect());
    await waitFor(() => expect(result.current.data.messages).toHaveLength(1));
    vi.mocked(listAskConversations).mockResolvedValue([conversation('c1', 'First')]);
    act(() => result.current.data.conversations[0].onDelete());

    await waitFor(() => expect(result.current.data.conversations).toHaveLength(1));
    expect(deleteAskConversation).toHaveBeenCalledWith('c2');
    expect(result.current.data.messages).toHaveLength(0);
  });

  it('changes the scope of the open conversation through the backend', async () => {
    const next: AskScope = { recordingIds: ['a', 'b'], folderIds: [], tags: [] };

    vi.mocked(listAskConversations).mockResolvedValue([conversation('c1', 'First')]);
    vi.mocked(getAskConversation).mockResolvedValue({
      info: conversation('c1', 'First'),
      messages: []
    });
    vi.mocked(setAskScope).mockResolvedValue(conversation('c1', 'First', next));
    const { result } = setup();

    await waitFor(() => expect(result.current.data.conversations[0]?.isActive).toBe(true));
    await act(() => result.current.actions.onScope(next));

    expect(setAskScope).toHaveBeenCalledWith('c1', next);
    expect(result.current.data.scopeLabel).toBe('2 recordings');
  });
});

describe('useAsk pinned to a recording', () => {
  it("only shows that recording's chats and creates new ones scoped to it", async () => {
    const pinned: AskScope = { recordingIds: ['a'], folderIds: [], tags: [] };

    vi.mocked(listAskConversations).mockResolvedValue([
      conversation('other', 'Library chat'),
      conversation('mine', 'About this', pinned)
    ]);
    vi.mocked(getAskConversation).mockResolvedValue({
      info: conversation('mine', 'About this', pinned),
      messages: []
    });
    const { result } = setup({ recordingId: 'a', onSeek });

    await waitFor(() => expect(result.current.data.conversations).toHaveLength(1));
    expect(getAskConversation).toHaveBeenCalledWith('mine');
    expect(result.current.status.pinned).toBe(true);
    expect(result.current.status.canPickScope).toBe(false);
    expect(result.current.data.scopeLabel).toBe('Budget sync');

    act(() => result.current.actions.onNewChat());
    vi.mocked(createAskConversation).mockResolvedValue(conversation('new', '', pinned));
    vi.mocked(askQuestion).mockResolvedValue({ text: 'ok', sources: [] });
    await act(() => result.current.actions.onSuggestion('Hello'));

    expect(createAskConversation).toHaveBeenCalledWith(pinned);
  });

  it('seeks the player for timestamps and hides the source chips', async () => {
    vi.mocked(createAskConversation).mockResolvedValue(conversation('c1', ''));
    vi.mocked(askQuestion).mockResolvedValue({
      text: 'At [1:05]',
      sources: [{ tag: 'S1', recordingId: 'a', title: 'Budget sync' }]
    });
    const { result } = setup({ recordingId: 'a', onSeek });

    await act(() => result.current.actions.onSuggestion('When?'));

    const answer = result.current.data.messages[1];

    expect(answer.showSources).toBe(false);
    answer.onSeek(65);
    expect(onSeek).toHaveBeenCalledWith(65);
    expect(onOpenSource).not.toHaveBeenCalled();
  });
});

describe('useAsk citations on the Ask page', () => {
  it('opens the cited recording at the moment, and a lone source for plain timestamps', async () => {
    vi.mocked(createAskConversation).mockResolvedValue(conversation('c1', ''));
    vi.mocked(askQuestion).mockResolvedValueOnce({
      text: 'Agreed [S2 14:05]',
      sources: [
        { tag: 'S1', recordingId: 'a', title: 'Budget sync' },
        { tag: 'S2', recordingId: 'b', title: 'Hiring chat' }
      ]
    });
    vi.mocked(askQuestion).mockResolvedValueOnce({
      text: 'At [1:05]',
      sources: [{ tag: 'S1', recordingId: 'a', title: 'Budget sync' }]
    });
    const { result } = setup();

    await act(() => result.current.actions.onSuggestion('Who agreed?'));
    await act(() => result.current.actions.onSuggestion('When?'));

    const [, many, , single] = result.current.data.messages;

    expect(many.showSources).toBe(true);
    many.onCite('S2', 845);
    many.onCite('S9', 1);
    many.sources[0].onOpen();
    many.onSeek(10);
    expect(onOpenSource.mock.calls).toEqual([
      ['b', 845],
      ['a', 0]
    ]);

    single.onSeek(65);
    expect(onOpenSource).toHaveBeenLastCalledWith('a', 65);
  });
});
