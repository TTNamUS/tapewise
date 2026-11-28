import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAsk } from '../components/ask/hooks/useAsk.hook';
import { askQuestion, listenAskDeltas } from '../services/desktop/ask.service';
import type { AskDelta } from '../types/desktop';

vi.mock('../services/desktop/ask.service', () => ({
  askQuestion: vi.fn(),
  listenAskDeltas: vi.fn()
}));

const onSeek = vi.fn();
const onOpenSource = vi.fn();
const onOpenAiSettings = vi.fn();
let emit: (delta: AskDelta) => void = () => undefined;

const setup = (overrides: Partial<Parameters<typeof useAsk>[0]> = {}) =>
  renderHook(
    (props: Partial<Parameters<typeof useAsk>[0]>) =>
      useAsk({
        recordingId: 'r1',
        aiConfigured: true,
        suggestions: ['Summarize'],
        onSeek,
        onOpenSource,
        onOpenAiSettings,
        ...props
      }),
    { initialProps: overrides }
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(askQuestion).mockReset();
  vi.stubGlobal('__TAURI_INTERNALS__', {});
  Object.defineProperty(window, '__TAURI_INTERNALS__', { value: {}, configurable: true });
  vi.mocked(listenAskDeltas).mockImplementation(async (handler) => {
    emit = handler;

    return () => undefined;
  });
});

describe('useAsk', () => {
  it('sends the question with its history and shows the answer', async () => {
    vi.mocked(askQuestion).mockResolvedValueOnce({ text: 'It was **Friday** [1:05]', sources: [] });
    vi.mocked(askQuestion).mockResolvedValueOnce({ text: 'Alex', sources: [] });
    const { result } = setup();

    act(() => result.current.actions.onDraft({ currentTarget: { value: ' When? ' } } as never));
    await act(() => result.current.actions.onSuggestion(result.current.data.draft));

    expect(askQuestion).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ recordingId: 'r1', question: 'When?', history: [] })
    );
    expect(result.current.data.messages.map((message) => message.text)).toEqual([
      'When?',
      'It was **Friday** [1:05]'
    ]);
    expect(result.current.data.messages[1].blocks[0]).toMatchObject({ type: 'paragraph' });
    expect(result.current.data.draft).toBe('');

    await act(() => result.current.actions.onSuggestion('Who owns it?'));

    expect(askQuestion).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        question: 'Who owns it?',
        history: [
          { role: 'user', content: 'When?' },
          { role: 'assistant', content: 'It was **Friday** [1:05]' }
        ]
      })
    );
  });

  it('appends streamed text to the pending answer for its request only', async () => {
    let finish: (value: { text: string; sources: [] }) => void = () => undefined;

    vi.mocked(askQuestion).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const { result } = setup();

    act(() => {
      void result.current.actions.onSuggestion('Hi');
    });
    await waitFor(() => expect(result.current.status.sending).toBe(true));

    const requestId = vi.mocked(askQuestion).mock.calls[0][0].requestId;

    act(() => emit({ requestId, delta: 'Hel' }));
    act(() => emit({ requestId: 'other', delta: 'IGNORED' }));
    act(() => emit({ requestId, delta: 'lo' }));

    expect(result.current.data.messages[1].text).toBe('Hello');
    expect(result.current.data.messages[1].pending).toBe(true);

    await act(async () => finish({ text: 'Hello there', sources: [] }));
    expect(result.current.data.messages[1].text).toBe('Hello there');
    expect(result.current.data.messages[1].pending).toBe(false);
    expect(result.current.status.sending).toBe(false);
  });

  it('shows an error on the answer and keeps it out of the next history', async () => {
    vi.mocked(askQuestion).mockRejectedValueOnce('The AI provider rejected the key');
    vi.mocked(askQuestion).mockResolvedValueOnce({ text: 'ok', sources: [] });
    const { result } = setup();

    await act(() => result.current.actions.onSuggestion('First'));
    expect(result.current.data.messages[1].error).toBe('The AI provider rejected the key');

    await act(() => result.current.actions.onSuggestion('Second'));
    expect(vi.mocked(askQuestion).mock.calls[1][0].history).toEqual([
      { role: 'user', content: 'First' }
    ]);
  });

  it('sends on Enter but not Shift+Enter, and ignores blank questions', async () => {
    vi.mocked(askQuestion).mockResolvedValue({ text: 'ok', sources: [] });
    const { result } = setup();
    const event = (shiftKey: boolean) =>
      ({ key: 'Enter', shiftKey, preventDefault: vi.fn() }) as never;

    act(() => result.current.actions.onDraft({ currentTarget: { value: 'Hello' } } as never));
    await act(async () => result.current.actions.onKeyDown(event(true)));
    expect(askQuestion).not.toHaveBeenCalled();

    await act(async () => result.current.actions.onKeyDown(event(false)));
    expect(askQuestion).toHaveBeenCalledTimes(1);

    await act(() => result.current.actions.onSuggestion('   '));
    expect(askQuestion).toHaveBeenCalledTimes(1);
  });

  it('does nothing without an AI provider but can open its settings', async () => {
    const { result } = setup({ aiConfigured: false });

    await act(() => result.current.actions.onSuggestion('Hello'));
    expect(askQuestion).not.toHaveBeenCalled();

    result.current.actions.onOpenAiSettings();
    expect(onOpenAiSettings).toHaveBeenCalled();
  });

  it('resolves library citations to their recording and moment', async () => {
    vi.mocked(askQuestion).mockResolvedValue({
      text: 'Agreed [S2 14:05]',
      sources: [
        { tag: 'S1', recordingId: 'a', title: 'Budget sync' },
        { tag: 'S2', recordingId: 'b', title: 'Hiring chat' }
      ]
    });
    const { result } = setup({ recordingId: null });

    await act(() => result.current.actions.onSuggestion('Who agreed?'));

    const answer = result.current.data.messages[1];

    expect(answer.citeLabel('S2')).toBe('Hiring chat');
    expect(answer.citeLabel('S9')).toBe('S9');

    answer.onCite('S2', 845);
    answer.onCite('S9', 1);
    answer.sources[0].onOpen();
    expect(onOpenSource).toHaveBeenNthCalledWith(1, 'b', 845);
    expect(onOpenSource).toHaveBeenCalledTimes(2);
    expect(onOpenSource).toHaveBeenNthCalledWith(2, 'a', 0);

    answer.onSeek(65);
    expect(onSeek).toHaveBeenCalledWith(65);
  });

  it('starts a fresh conversation when the recording changes or is cleared', async () => {
    vi.mocked(askQuestion).mockResolvedValue({ text: 'ok', sources: [] });
    const { result, rerender } = setup();

    await act(() => result.current.actions.onSuggestion('Hello'));
    expect(result.current.data.messages).toHaveLength(2);
    expect(result.current.status.canClear).toBe(true);

    act(() => result.current.actions.onClear());
    expect(result.current.data.messages).toHaveLength(0);

    await act(() => result.current.actions.onSuggestion('Again'));
    rerender({ recordingId: 'r2' });
    await waitFor(() => expect(result.current.data.messages).toHaveLength(0));
  });
});
