import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRecordingOrganize } from '../components/recording-detail/hooks/useRecordingOrganize.hook';
import {
  listOrganization,
  saveFolder,
  setRecordingFolder,
  setRecordingTags
} from '../services/desktop/organization.service';
import { organizationStore } from '../stores/organization.store';
import type { Organization } from '../types/desktop';

vi.mock('../services/desktop/organization.service', () => ({
  listOrganization: vi.fn(),
  saveFolder: vi.fn(),
  setRecordingFolder: vi.fn(),
  setRecordingTags: vi.fn()
}));

const initial: Organization = {
  folders: [
    { id: 'f1', name: 'Clients', defaultTemplateId: '', recordingCount: 0 },
    { id: 'f2', name: 'Internal', defaultTemplateId: '', recordingCount: 0 }
  ],
  recordings: [{ recordingId: 'r1', folderId: 'f1', tags: ['budget'] }]
};
const submit = { preventDefault: vi.fn() } as never;

beforeEach(() => {
  vi.clearAllMocks();
  organizationStore.data.value = initial;
  vi.mocked(listOrganization).mockResolvedValue(initial);
});

describe('useRecordingOrganize', () => {
  it('shows the current folder and offers the others plus new folder', async () => {
    const { result } = renderHook(() => useRecordingOrganize('r1'));

    await waitFor(() => expect(result.current.data.folderLabel).toBe('Clients'));
    expect(result.current.data.folderItems.map((item) => item.label)).toEqual([
      'No folder',
      'Internal',
      'New folder…'
    ]);
    expect(result.current.data.tags.map((item) => item.tag)).toEqual(['budget']);
  });

  it('moves the recording to another folder', async () => {
    vi.mocked(setRecordingFolder).mockResolvedValue(initial);
    const { result } = renderHook(() => useRecordingOrganize('r1'));

    await act(async () => result.current.data.folderItems[1].onSelect());

    expect(setRecordingFolder).toHaveBeenCalledWith('r1', 'f2');
  });

  it('adds a tag after the existing ones and clears the input', async () => {
    vi.mocked(setRecordingTags).mockResolvedValue(initial);
    const { result } = renderHook(() => useRecordingOrganize('r1'));

    act(() => result.current.actions.onTagInput({ currentTarget: { value: '#urgent' } } as never));
    await act(() => result.current.actions.onTagSubmit(submit));

    expect(setRecordingTags).toHaveBeenCalledWith('r1', ['budget', '#urgent']);
    expect(result.current.data.tagDraft).toBe('');
  });

  it('ignores an empty tag and removes a tag', async () => {
    vi.mocked(setRecordingTags).mockResolvedValue(initial);
    const { result } = renderHook(() => useRecordingOrganize('r1'));

    await act(() => result.current.actions.onTagSubmit(submit));
    expect(setRecordingTags).not.toHaveBeenCalled();

    await act(async () => result.current.data.tags[0].onRemove());
    expect(setRecordingTags).toHaveBeenCalledWith('r1', []);
  });

  it('creates a folder and files the recording into it', async () => {
    const created: Organization = {
      ...initial,
      folders: [
        ...initial.folders,
        { id: 'f3', name: 'Sales', defaultTemplateId: '', recordingCount: 0 }
      ]
    };

    vi.mocked(saveFolder).mockResolvedValue(created);
    vi.mocked(setRecordingFolder).mockResolvedValue(created);
    const { result } = renderHook(() => useRecordingOrganize('r1'));

    act(() => result.current.data.folderItems[2].onSelect());
    expect(result.current.data.folderDraft).toBe('');

    act(() => result.current.actions.onFolderInput({ currentTarget: { value: 'Sales' } } as never));
    await act(() => result.current.actions.onFolderSubmit(submit));

    expect(saveFolder).toHaveBeenCalledWith({ id: null, name: 'Sales', defaultTemplateId: '' });
    expect(setRecordingFolder).toHaveBeenCalledWith('r1', 'f3');
    expect(result.current.data.folderDraft).toBeNull();
  });

  it('cancels folder creation with Escape', () => {
    const { result } = renderHook(() => useRecordingOrganize('r1'));

    act(() => result.current.data.folderItems[2].onSelect());
    act(() => result.current.actions.onFolderKeyDown({ key: 'Escape' } as never));

    expect(result.current.data.folderDraft).toBeNull();
  });
});
