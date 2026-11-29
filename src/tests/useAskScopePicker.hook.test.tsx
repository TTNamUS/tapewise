import { act, renderHook } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppContext } from '../components/app-shell/context/AppContext';
import { useAskScopePicker } from '../components/ask/hooks/useAskScopePicker.hook';
import { listOrganization } from '../services/desktop/organization.service';
import { organizationStore } from '../stores/organization.store';
import type { AskScope, Recording } from '../types/desktop';

vi.mock('../components/app-shell/context/AppContext', () => ({ useAppContext: vi.fn() }));
vi.mock('../services/desktop/organization.service', () => ({ listOrganization: vi.fn() }));

const recording = (id: string, title: string, startedAt: string, status = 'complete') =>
  ({ id, title, startedAt, status }) as Recording;

const EVERYTHING: AskScope = { recordingIds: [], folderIds: [], tags: [] };
const onApply = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  organizationStore.data.value = {
    folders: [{ id: 'f1', name: 'Clients', defaultTemplateId: '', recordingCount: 2 }],
    recordings: [
      { recordingId: 'a', folderId: 'f1', tags: ['Budget'] },
      { recordingId: 'b', folderId: null, tags: ['budget', 'Q4'] }
    ]
  };
  vi.mocked(listOrganization).mockResolvedValue(organizationStore.data.value);
  vi.mocked(useAppContext).mockReturnValue({
    data: {
      snapshot: {
        value: {
          recordings: [
            recording('a', 'Budget sync', '1000'),
            recording('b', 'Hiring chat', '3000'),
            recording('c', 'Offsite plan', '2000'),
            recording('live', 'Recording now', '4000', 'recording')
          ]
        }
      }
    }
  } as never);
});

describe('useAskScopePicker', () => {
  it('lists finished recordings newest first with folders and tag counts', () => {
    const { result } = renderHook(() => useAskScopePicker({ scope: EVERYTHING, onApply }));

    expect(result.current.data.recordings.map((item) => item.id)).toEqual(['b', 'c', 'a']);
    expect(result.current.data.folders.map((item) => [item.name, item.count])).toEqual([
      ['Clients', 2]
    ]);
    expect(result.current.data.tags.map((item) => [item.tag, item.count])).toEqual([
      ['Budget', 2],
      ['Q4', 1]
    ]);
    expect(result.current.data.isEverything).toBe(true);
  });

  it('builds a selection from recordings, folders and tags and applies it', async () => {
    const { result } = renderHook(() => useAskScopePicker({ scope: EVERYTHING, onApply }));

    act(() => result.current.actions.onOpen());
    expect(result.current.data.open).toBe(true);

    act(() => result.current.data.recordings[1].onToggle());
    act(() => result.current.data.folders[0].onToggle());
    act(() => result.current.data.tags[1].onToggle());
    expect(result.current.data.summary).toBe('Offsite plan · Clients · #Q4');
    expect(result.current.data.isEverything).toBe(false);

    await act(() => result.current.actions.onApply());

    expect(onApply).toHaveBeenCalledWith({
      recordingIds: ['c'],
      folderIds: ['f1'],
      tags: ['Q4']
    });
    expect(result.current.data.open).toBe(false);
  });

  it('starts from the current scope, can undo picks and can reset to everything', () => {
    const scope: AskScope = { recordingIds: ['a'], folderIds: [], tags: ['budget'] };
    const { result } = renderHook(() => useAskScopePicker({ scope, onApply }));

    act(() => result.current.actions.onOpen());
    expect(result.current.data.recordings.find((item) => item.id === 'a')?.checked).toBe(true);
    expect(result.current.data.tags[0].checked).toBe(true);

    act(() => result.current.data.recordings[2].onToggle());
    expect(result.current.data.recordings.find((item) => item.id === 'a')?.checked).toBe(false);

    act(() => result.current.actions.onClear());
    expect(result.current.data.isEverything).toBe(true);

    act(() => result.current.actions.onCancel());
    expect(result.current.data.open).toBe(false);
    expect(onApply).not.toHaveBeenCalled();
  });

  it('filters the recordings by title', () => {
    const { result } = renderHook(() => useAskScopePicker({ scope: EVERYTHING, onApply }));

    act(() => result.current.actions.onQuery({ currentTarget: { value: 'PLAN' } } as never));

    expect(result.current.data.recordings.map((item) => item.id)).toEqual(['c']);
  });
});
