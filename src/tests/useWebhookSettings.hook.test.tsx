import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useWebhookSettings } from '../components/settings/hooks/useWebhookSettings.hook';
import { getWebhookUrl, saveWebhookUrl, testWebhook } from '../services/desktop/share.service';

vi.mock('../services/desktop/share.service', () => ({
  getWebhookUrl: vi.fn(),
  saveWebhookUrl: vi.fn(),
  testWebhook: vi.fn()
}));

const type = (result: { current: ReturnType<typeof useWebhookSettings> }, value: string) =>
  act(() => result.current.actions.onInput({ currentTarget: { value } } as never));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getWebhookUrl).mockResolvedValue('https://example.com/hook');
});

describe('useWebhookSettings', () => {
  it('loads the saved URL and only offers Save once it changes', async () => {
    const { result } = renderHook(() => useWebhookSettings());

    await waitFor(() => expect(result.current.data.draft).toBe('https://example.com/hook'));
    expect(result.current.data.configured).toBe(true);
    expect(result.current.data.dirty).toBe(false);

    type(result, 'https://example.com/other');
    expect(result.current.data.dirty).toBe(true);
  });

  it('saves the draft and reports it', async () => {
    vi.mocked(saveWebhookUrl).mockResolvedValue('https://example.com/other');
    const { result } = renderHook(() => useWebhookSettings());

    await waitFor(() => expect(result.current.data.configured).toBe(true));
    type(result, 'https://example.com/other');
    await act(() => result.current.actions.onSave());

    expect(saveWebhookUrl).toHaveBeenCalledWith('https://example.com/other');
    expect(result.current.data.notice).toEqual({ ok: true, text: 'Webhook saved' });
    expect(result.current.data.dirty).toBe(false);
  });

  it('turns the webhook off when the URL is cleared', async () => {
    vi.mocked(saveWebhookUrl).mockResolvedValue('');
    const { result } = renderHook(() => useWebhookSettings());

    await waitFor(() => expect(result.current.data.configured).toBe(true));
    type(result, '');
    await act(() => result.current.actions.onSave());

    expect(result.current.data.configured).toBe(false);
    expect(result.current.data.notice?.text).toBe('Webhook turned off');
  });

  it('shows a save error and keeps the draft', async () => {
    vi.mocked(saveWebhookUrl).mockRejectedValue('The webhook URL must start with http://');
    const { result } = renderHook(() => useWebhookSettings());

    await waitFor(() => expect(result.current.data.configured).toBe(true));
    type(result, 'nope');
    await act(() => result.current.actions.onSave());

    expect(result.current.data.notice).toEqual({
      ok: false,
      text: 'The webhook URL must start with http://'
    });
    expect(result.current.data.draft).toBe('nope');
  });

  it('sends a test and reports the status or the failure', async () => {
    vi.mocked(testWebhook).mockResolvedValueOnce(204);
    vi.mocked(testWebhook).mockRejectedValueOnce('The webhook answered 500');
    const { result } = renderHook(() => useWebhookSettings());

    await waitFor(() => expect(result.current.data.configured).toBe(true));

    await act(() => result.current.actions.onTest());
    expect(testWebhook).toHaveBeenCalledWith('https://example.com/hook');
    expect(result.current.data.notice).toEqual({ ok: true, text: 'The webhook answered 204' });

    await act(() => result.current.actions.onTest());
    expect(result.current.data.notice).toEqual({ ok: false, text: 'The webhook answered 500' });
  });
});
