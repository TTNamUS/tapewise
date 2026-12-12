import { save } from '@tauri-apps/plugin-dialog';
import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRecordingHighlights } from '../components/recording-detail/hooks/useRecordingHighlights.hook';
import {
  addHighlight,
  deleteHighlight,
  exportAudioClip,
  listHighlights,
  updateHighlightNote
} from '../services/desktop/highlights.service';
import type { Highlight } from '../types/desktop';

vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn() }));
vi.mock('../services/desktop/highlights.service', () => ({
  addHighlight: vi.fn(),
  deleteHighlight: vi.fn(),
  exportAudioClip: vi.fn(),
  listHighlights: vi.fn(),
  updateHighlightNote: vi.fn()
}));

const marks: Highlight[] = [
  { id: 1, recordingId: 'r1', seconds: 75, note: 'pricing' },
  { id: 2, recordingId: 'r1', seconds: 200, note: '' }
];
const onSeek = vi.fn();
const announce = vi.fn();

const setup = (overrides: Partial<Parameters<typeof useRecordingHighlights>[0]> = {}) =>
  renderHook(() =>
    useRecordingHighlights({
      recordingId: 'r1',
      title: 'Weekly sync',
      audioAvailable: true,
      currentTime: 42,
      duration: 600,
      refreshKey: 'k',
      onSeek,
      announce,
      ...overrides
    })
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listHighlights).mockResolvedValue(marks);
});

describe('useRecordingHighlights', () => {
  it('lists highlights with time labels and seeks on click', async () => {
    const { result } = setup();

    await waitFor(() => expect(result.current.data.items).toHaveLength(2));
    expect(result.current.data.items.map((item) => item.timeLabel)).toEqual(['1:15', '3:20']);

    act(() => result.current.data.items[0].onSeek());
    expect(onSeek).toHaveBeenCalledWith(75);
  });

  it('adds a highlight at the current playback time', async () => {
    vi.mocked(addHighlight).mockResolvedValue([...marks, { ...marks[0], id: 3, seconds: 42 }]);
    const { result } = setup();

    await act(async () => result.current.actions.onAddHere());

    expect(addHighlight).toHaveBeenCalledWith('r1', 42);
    expect(result.current.data.items).toHaveLength(3);
  });

  it('edits a note and closes the editor on success', async () => {
    vi.mocked(updateHighlightNote).mockResolvedValue(marks);
    const { result } = setup();

    await waitFor(() => expect(result.current.data.items).toHaveLength(2));
    act(() => result.current.data.items[1].onEdit());
    expect(result.current.data.items[1].draft).toBe('');

    act(() =>
      result.current.actions.onNoteInput({ currentTarget: { value: 'decision' } } as never)
    );
    await act(() => result.current.actions.onNoteSubmit({ preventDefault: vi.fn() } as never));

    expect(updateHighlightNote).toHaveBeenCalledWith('r1', 2, 'decision');
    expect(result.current.data.items[1].draft).toBeNull();
  });

  it('cancels editing with Escape', async () => {
    const { result } = setup();

    await waitFor(() => expect(result.current.data.items).toHaveLength(2));
    act(() => result.current.data.items[0].onEdit());
    act(() => result.current.actions.onNoteKeyDown({ key: 'Escape' } as never));

    expect(result.current.data.items[0].draft).toBeNull();
    expect(updateHighlightNote).not.toHaveBeenCalled();
  });

  it('deletes a highlight and reports failures', async () => {
    vi.mocked(deleteHighlight).mockResolvedValueOnce([marks[1]]);
    vi.mocked(deleteHighlight).mockRejectedValueOnce('disk is full');
    const { result } = setup();

    await waitFor(() => expect(result.current.data.items).toHaveLength(2));
    await act(async () => result.current.data.items[0].onDelete());
    expect(deleteHighlight).toHaveBeenCalledWith('r1', 1);
    expect(result.current.data.items).toHaveLength(1);

    await act(async () => result.current.data.items[0].onDelete());
    expect(announce).toHaveBeenCalledWith(false, 'disk is full');
  });

  it('opens a clip editor with the default range and saves after the user picks a file', async () => {
    vi.mocked(save).mockResolvedValue('C:/clips/pricing.wav');
    vi.mocked(exportAudioClip).mockResolvedValue(40);
    const { result } = setup();

    await waitFor(() => expect(result.current.data.items).toHaveLength(2));
    await act(async () => result.current.data.items[0].onSaveClip?.());

    expect(result.current.data.items[0].clipRange).toEqual({
      startText: '1:05',
      endText: '1:45',
      error: null
    });
    expect(save).not.toHaveBeenCalled();

    await act(async () =>
      result.current.actions.onClipSubmit({ preventDefault: () => undefined } as never)
    );

    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ defaultPath: 'Weekly sync 1m15s.wav' })
    );
    expect(exportAudioClip).toHaveBeenCalledWith('r1', 65, 105, 'C:/clips/pricing.wav');
    expect(announce).toHaveBeenCalledWith(true, 'Saved a 0:40 clip');
  });

  it('saves a custom clip range chosen by the user', async () => {
    vi.mocked(save).mockResolvedValue('C:/clips/custom.wav');
    vi.mocked(exportAudioClip).mockResolvedValue(15);
    const { result } = setup();

    await waitFor(() => expect(result.current.data.items).toHaveLength(2));
    await act(async () => result.current.data.items[0].onSaveClip?.());

    act(() =>
      result.current.actions.onClipStartInput({ currentTarget: { value: '1:10' } } as never)
    );
    act(() => result.current.actions.onClipEndInput({ currentTarget: { value: '1:25' } } as never));

    await act(async () =>
      result.current.actions.onClipSubmit({ preventDefault: () => undefined } as never)
    );

    expect(exportAudioClip).toHaveBeenCalledWith('r1', 70, 85, 'C:/clips/custom.wav');
  });

  it('rejects an inverted or malformed clip range', async () => {
    const { result } = setup();

    await waitFor(() => expect(result.current.data.items).toHaveLength(2));
    await act(async () => result.current.data.items[0].onSaveClip?.());

    act(() =>
      result.current.actions.onClipStartInput({ currentTarget: { value: '2:00' } } as never)
    );
    act(() => result.current.actions.onClipEndInput({ currentTarget: { value: '1:00' } } as never));

    await act(async () =>
      result.current.actions.onClipSubmit({ preventDefault: () => undefined } as never)
    );

    expect(exportAudioClip).not.toHaveBeenCalled();
    expect(result.current.data.items[0].clipRange?.error).not.toBeNull();

    act(() => result.current.actions.onCancelClipEditor());
    expect(result.current.data.items[0].clipRange).toBeNull();
  });

  it('does nothing when the save dialog is cancelled and hides clips without audio', async () => {
    vi.mocked(save).mockResolvedValue(null);
    const { result } = setup();

    await waitFor(() => expect(result.current.data.items).toHaveLength(2));
    await act(async () => result.current.data.items[0].onSaveClip?.());
    await act(async () =>
      result.current.actions.onClipSubmit({ preventDefault: () => undefined } as never)
    );
    expect(exportAudioClip).not.toHaveBeenCalled();

    const silent = setup({ audioAvailable: false });

    await waitFor(() => expect(silent.result.current.data.items).toHaveLength(2));
    expect(silent.result.current.data.items[0].onSaveClip).toBeNull();
  });
});
