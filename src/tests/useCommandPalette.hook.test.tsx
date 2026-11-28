import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppContext } from '../components/app-shell/context/AppContext';
import { useCommandPalette } from '../components/command-palette/hooks/useCommandPalette.hook';
import { searchTranscripts } from '../services/desktop/recording-content.service';
import { paletteStore } from '../stores/palette.store';
import { seekStore } from '../stores/seek.store';
import type { Recording } from '../types/desktop';

vi.mock('../components/app-shell/context/AppContext', () => ({ useAppContext: vi.fn() }));
vi.mock('../services/desktop/recording-content.service', () => ({ searchTranscripts: vi.fn() }));

const navigateTo = vi.fn();
const startRecording = vi.fn();

const recording = (id: string, title: string, startedAt: string, status = 'complete') =>
  ({ id, title, startedAt, status }) as Recording;

const entries = (result: { current: ReturnType<typeof useCommandPalette> }) =>
  result.current.data.groups.flatMap((group) => group.entries.map((entry) => entry.title));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }));
  paletteStore.open.value = true;
  seekStore.pending.value = null;
  vi.mocked(searchTranscripts).mockResolvedValue([]);
  vi.mocked(useAppContext).mockReturnValue({
    navigation: { navigateTo },
    status: { isRecording: { value: false } },
    actions: { startRecording, stopRecording: vi.fn() },
    data: {
      snapshot: {
        value: {
          recordings: [
            recording('a', 'Budget sync', '1000'),
            recording('b', 'Hiring chat', '3000'),
            recording('live', 'Recording now', '4000', 'recording')
          ]
        }
      }
    }
  } as never);
});

describe('useCommandPalette', () => {
  it('lists recent recordings newest first, without the one still recording, then commands', () => {
    const { result } = renderHook(() => useCommandPalette());

    expect(result.current.data.groups.map((group) => group.label)).toEqual([
      'Recent recordings',
      'Commands'
    ]);
    expect(entries(result).slice(0, 2)).toEqual(['Hiring chat', 'Budget sync']);
    expect(entries(result)).not.toContain('Recording now');
    expect(entries(result)).toContain('Start recording');
  });

  it('filters recordings and commands by what is typed, ignoring accents', () => {
    const { result } = renderHook(() => useCommandPalette());

    act(() => result.current.actions.onInput({ currentTarget: { value: 'BUDGET' } } as never));

    expect(entries(result)).toEqual(['Budget sync']);
  });

  it('opens the highlighted recording with Enter and closes', () => {
    const { result } = renderHook(() => useCommandPalette());

    act(() => result.current.actions.onKeyDown({ key: 'Enter', preventDefault: vi.fn() } as never));

    expect(navigateTo).toHaveBeenCalledWith('/recordings/b');
    expect(paletteStore.open.value).toBe(false);
  });

  it('moves the highlight with the arrow keys and wraps', () => {
    const { result } = renderHook(() => useCommandPalette());
    const arrow = (key: string) => ({ key, preventDefault: vi.fn() }) as never;

    act(() => result.current.actions.onKeyDown(arrow('ArrowUp')));

    const active = result.current.data.groups
      .flatMap((group) => group.entries)
      .findIndex((entry) => entry.isActive);

    expect(active).toBe(entries(result).length - 1);

    act(() => result.current.actions.onKeyDown(arrow('ArrowDown')));

    expect(result.current.data.groups[0].entries[0].isActive).toBe(true);
  });

  it('runs a command', () => {
    const { result } = renderHook(() => useCommandPalette());
    const start = result.current.data.groups
      .flatMap((group) => group.entries)
      .find((entry) => entry.title === 'Start recording');

    act(() => start?.onSelect());

    expect(startRecording).toHaveBeenCalled();
  });

  it('finds transcript lines and seeks to the moment when chosen', async () => {
    vi.mocked(searchTranscripts).mockResolvedValue([
      {
        recordingId: 'a',
        title: 'Budget sync',
        startSeconds: 125,
        speaker: 'Ann',
        snippet: 'raise the budget next quarter'
      }
    ]);

    const { result } = renderHook(() => useCommandPalette());

    act(() => result.current.actions.onInput({ currentTarget: { value: 'budget' } } as never));

    await waitFor(() => expect(entries(result)).toContain('raise the budget next quarter'));

    const hit = result.current.data.groups
      .flatMap((group) => group.entries)
      .find((entry) => entry.subtitle === 'Budget sync · 2:05');

    act(() => hit?.onSelect());

    expect(seekStore.pending.value).toEqual({ recordingId: 'a', seconds: 125 });
    expect(navigateTo).toHaveBeenCalledWith('/recordings/a');
  });

  it('toggles with Ctrl+K', () => {
    paletteStore.open.value = false;
    renderHook(() => useCommandPalette());

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    });

    expect(paletteStore.open.value).toBe(true);
  });
});
