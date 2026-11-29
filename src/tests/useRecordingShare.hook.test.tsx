import { save } from '@tauri-apps/plugin-dialog';
import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRecordingShare } from '../components/recording-detail/hooks/useRecordingShare.hook';
import {
  getWebhookUrl,
  sendRecordingWebhook,
  writeShareBundle
} from '../services/desktop/share.service';

vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn() }));
vi.mock('../services/desktop/share.service', () => ({
  getWebhookUrl: vi.fn(),
  sendRecordingWebhook: vi.fn(),
  writeShareBundle: vi.fn()
}));

const announce = vi.fn();
const files = [{ name: 'summary.md', content: '# Recap' }];
const setup = () =>
  renderHook(() =>
    useRecordingShare({
      recordingId: 'r1',
      title: 'Weekly sync',
      buildFiles: () => files,
      announce
    })
  );
const item = (result: { current: ReturnType<typeof useRecordingShare> }, label: string) =>
  result.current.items.find((entry) => entry.label.startsWith(label));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getWebhookUrl).mockResolvedValue('');
});

describe('useRecordingShare', () => {
  it('saves a bundle without audio to the chosen zip path', async () => {
    vi.mocked(save).mockResolvedValue('C:/out/Weekly sync.zip');
    vi.mocked(writeShareBundle).mockResolvedValue(1);
    const { result } = setup();

    await act(async () => item(result, 'Save bundle (.zip)')?.onSelect());

    expect(save).toHaveBeenCalledWith(expect.objectContaining({ defaultPath: 'Weekly sync.zip' }));
    expect(writeShareBundle).toHaveBeenCalledWith('r1', 'C:/out/Weekly sync.zip', files, false);
    expect(announce).toHaveBeenCalledWith(true, 'Saved a bundle with 1 files');
  });

  it('can include the audio, and does nothing when the dialog is cancelled', async () => {
    vi.mocked(save).mockResolvedValueOnce(null);
    vi.mocked(save).mockResolvedValueOnce('C:/out/a.zip');
    vi.mocked(writeShareBundle).mockResolvedValue(2);
    const { result } = setup();

    await act(async () => item(result, 'Save bundle with audio')?.onSelect());
    expect(writeShareBundle).not.toHaveBeenCalled();

    await act(async () => item(result, 'Save bundle with audio')?.onSelect());
    expect(writeShareBundle).toHaveBeenCalledWith('r1', 'C:/out/a.zip', files, true);
  });

  it('reports a failed bundle', async () => {
    vi.mocked(save).mockResolvedValue('C:/out/a.zip');
    vi.mocked(writeShareBundle).mockRejectedValue('This recording has no audio file');
    const { result } = setup();

    await act(async () => item(result, 'Save bundle with audio')?.onSelect());

    expect(announce).toHaveBeenCalledWith(false, 'This recording has no audio file');
  });

  it('only offers the webhook once one is configured', async () => {
    const { result } = setup();

    await waitFor(() => expect(getWebhookUrl).toHaveBeenCalled());
    expect(item(result, 'Send to webhook')?.disabled).toBe(true);
    expect(item(result, 'Send to webhook')?.label).toContain('Settings');

    vi.mocked(getWebhookUrl).mockResolvedValue('https://example.com/hook');
    vi.mocked(sendRecordingWebhook).mockResolvedValue(200);

    const ready = setup();

    await waitFor(() => expect(item(ready.result, 'Send to webhook')?.disabled).toBe(false));
    await act(async () => item(ready.result, 'Send to webhook')?.onSelect());

    expect(sendRecordingWebhook).toHaveBeenCalledWith('r1');
    expect(announce).toHaveBeenCalledWith(true, 'Sent to your webhook');
  });
});
