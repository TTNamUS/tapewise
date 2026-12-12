import { open } from '@tauri-apps/plugin-dialog';
import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppContext } from '../components/app-shell/context/AppContext';
import { useLibrary } from '../components/library/hooks/useLibrary.hook';
import { importAudioFile } from '../services/desktop/import.service';
import { listOrganization, setRecordingFolder } from '../services/desktop/organization.service';
import { searchTranscripts } from '../services/desktop/recording-content.service';
import { libraryFilterStore } from '../stores/library-filter.store';
import { organizationStore } from '../stores/organization.store';
import { seekStore } from '../stores/seek.store';
import type { Recording } from '../types/desktop';

vi.mock('../components/app-shell/context/AppContext', () => ({ useAppContext: vi.fn() }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));
vi.mock('../services/desktop/import.service', () => ({ importAudioFile: vi.fn() }));
vi.mock('../services/desktop/organization.service', () => ({
  listOrganization: vi.fn(),
  setRecordingFolder: vi.fn()
}));
vi.mock('../services/desktop/recording-content.service', () => ({
  searchTranscripts: vi.fn().mockResolvedValue([])
}));

const make = (id: string, title: string, status: Recording['status'] = 'complete'): Recording => ({
  id,
  title,
  startedAt: String(Math.floor(Date.now() / 1000)),
  endedAt: null,
  durationSeconds: 90,
  status,
  artifactDirectory: `/r/${id}`,
  captureErrors: [],
  stages:
    status === 'processing'
      ? [
          {
            id: 'transcription',
            label: 'Raw transcript',
            status: 'running',
            progress: 30,
            message: ''
          }
        ]
      : [],
  artifacts: [],
  speakerLabels: []
});

const actions = {
  openPath: vi.fn(),
  retry: vi.fn(),
  rerunSummary: vi.fn(),
  removeConfirmed: vi.fn(),
  renameTitleTo: vi.fn()
};
const navigateTo = vi.fn();
let recordings: Recording[] = [];

const organization = {
  folders: [
    { id: 'f1', name: 'Clients', defaultTemplateId: '', recordingCount: 1 },
    { id: 'f2', name: 'Internal', defaultTemplateId: '', recordingCount: 0 }
  ],
  recordings: [{ recordingId: 'a', folderId: 'f1', tags: ['budget'] }]
};

beforeEach(() => {
  vi.clearAllMocks();
  organizationStore.data.value = { folders: [], recordings: [] };
  libraryFilterStore.folder.value = '';
  libraryFilterStore.tag.value = '';
  vi.mocked(listOrganization).mockResolvedValue({ folders: [], recordings: [] });
  recordings = [make('a', 'Weekly sync'), make('b', 'Design review', 'processing')];
  vi.mocked(useAppContext).mockImplementation(
    () =>
      ({
        data: {
          snapshot: { value: { recordings, settings: { summaryEnabled: true, hotkey: 'X' } } },
          displayHotkey: (value: string) => value
        },
        status: { loading: { value: false }, isRecording: { value: false } },
        actions: { recording: actions, startRecording: vi.fn() },
        navigation: { navigateTo }
      }) as unknown as ReturnType<typeof useAppContext>
  );
});

const rowById = (result: { current: ReturnType<typeof useLibrary> }, id: string) =>
  result.current.data.groups.flatMap((group) => group.rows).find((row) => row.id === id);

describe('useLibrary', () => {
  it('filters by title and reports empty search results', () => {
    const { result } = renderHook(() => useLibrary());

    act(() =>
      result.current.actions.onSearchInput({ currentTarget: { value: 'design' } } as never)
    );
    expect(result.current.data.groups.flatMap((group) => group.rows)).toHaveLength(1);

    act(() => result.current.actions.onSearchInput({ currentTarget: { value: 'zzz' } } as never));
    expect(result.current.status.noResults).toBe(true);
  });

  it('searches transcripts after typing and groups hits by recording', async () => {
    vi.mocked(searchTranscripts).mockResolvedValue([
      {
        recordingId: 'a',
        title: 'Weekly sync',
        startSeconds: 65,
        speaker: 'Alex',
        snippet: 'budget \uE000plan\uE001 ready'
      }
    ]);
    const { result } = renderHook(() => useLibrary());

    act(() => result.current.actions.onSearchInput({ currentTarget: { value: 'plan' } } as never));

    await waitFor(() => expect(result.current.data.transcriptMatches).toHaveLength(1));
    expect(searchTranscripts).toHaveBeenCalledWith('plan');
    expect(result.current.data.transcriptMatches[0].lines[0].parts[1]).toEqual({
      text: 'plan',
      match: true
    });
    expect(result.current.status.noResults).toBe(false);

    act(() => result.current.data.transcriptMatches[0].lines[0].onOpen());
    expect(seekStore.pending.value).toEqual({ recordingId: 'a', seconds: 65 });
    expect(navigateTo).toHaveBeenCalledWith('/recordings/a');
  });

  it('shows the in-flight recording in the now-processing card', () => {
    const { result } = renderHook(() => useLibrary());

    expect(result.current.data.nowProcessing?.title).toBe('Design review');
  });

  it('renames inline and leaves edit mode only on success', async () => {
    actions.renameTitleTo.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { result } = renderHook(() => useLibrary());
    const submit = { preventDefault: vi.fn() } as never;

    act(() => rowById(result, 'a')?.menuItems[0].onSelect());
    expect(rowById(result, 'a')?.isRenaming).toBe(true);
    expect(rowById(result, 'a')?.renameValue).toBe('Weekly sync');

    await act(() => rowById(result, 'a')?.onRenameSubmit(submit));
    expect(rowById(result, 'a')?.isRenaming).toBe(true);

    await act(() => rowById(result, 'a')?.onRenameSubmit(submit));
    expect(rowById(result, 'a')?.isRenaming).toBe(false);
  });

  it('cancels inline rename with Escape without saving', () => {
    const { result } = renderHook(() => useLibrary());

    act(() => rowById(result, 'a')?.menuItems[0].onSelect());
    act(() => rowById(result, 'a')?.onRenameKeyDown({ key: 'Escape' } as never));

    expect(rowById(result, 'a')?.isRenaming).toBe(false);
    expect(actions.renameTitleTo).not.toHaveBeenCalled();
  });

  it('deletes only after the dialog is confirmed', async () => {
    const { result } = renderHook(() => useLibrary());
    const deleteItem = rowById(result, 'a')?.menuItems.find((item) => item.label === 'Delete');

    act(() => deleteItem?.onSelect());
    expect(result.current.data.deleteTitle).toBe('Weekly sync');
    expect(actions.removeConfirmed).not.toHaveBeenCalled();

    await act(() => result.current.actions.onConfirmDelete());
    expect(actions.removeConfirmed).toHaveBeenCalledWith(recordings[0]);
    expect(result.current.data.deleteTitle).toBeNull();
  });

  it('goes back to the library after deleting the recording that is open', async () => {
    const { result } = renderHook(() => useLibrary('a'));
    const deleteItem = rowById(result, 'a')?.menuItems.find((item) => item.label === 'Delete');

    act(() => deleteItem?.onSelect());
    await act(() => result.current.actions.onConfirmDelete());

    expect(navigateTo).toHaveBeenCalledWith('/');
  });

  it('stays on the open recording when another one is deleted', async () => {
    const { result } = renderHook(() => useLibrary('b'));
    const deleteItem = rowById(result, 'a')?.menuItems.find((item) => item.label === 'Delete');

    act(() => deleteItem?.onSelect());
    await act(() => result.current.actions.onConfirmDelete());

    expect(navigateTo).not.toHaveBeenCalled();
  });

  it('marks only the open recording as active', () => {
    const { result } = renderHook(() => useLibrary('b'));

    expect(rowById(result, 'b')?.isActive).toBe(true);
    expect(rowById(result, 'a')?.isActive).toBe(false);
  });

  it('opens the recording detail from a row', () => {
    const { result } = renderHook(() => useLibrary());

    rowById(result, 'a')?.onOpen();
    expect(navigateTo).toHaveBeenCalledWith('/recordings/a');
  });

  it('filters by folder, unfiled and tag from the pickers, and clears them', async () => {
    vi.mocked(listOrganization).mockResolvedValue(organization);
    const { result } = renderHook(() => useLibrary());
    const ids = () => result.current.data.groups.flatMap((group) => group.rows.map((r) => r.id));
    const labels = (select: { options: { label: string }[] }) =>
      select.options.map((option) => option.label);

    await waitFor(() => expect(result.current.data.folderSelect.options).toHaveLength(4));
    expect(labels(result.current.data.folderSelect)).toEqual([
      'All folders',
      'Clients (1)',
      'Internal (0)',
      'Unfiled (1)'
    ]);
    expect(labels(result.current.data.tagSelect)).toEqual(['All tags', '#budget (1)']);
    expect(result.current.data.folderSelect.value).toBe('all');
    expect(result.current.data.filtersActive).toBe(false);

    const [, clients, , unfiled] = result.current.data.folderSelect.options;

    act(() => result.current.data.folderSelect.onChange(clients.value));
    expect(ids()).toEqual(['a']);
    expect(result.current.data.folderSelect.active).toBe(true);
    expect(rowById(result, 'a')?.folderName).toBe('Clients');
    expect(rowById(result, 'a')?.tags).toEqual(['budget']);

    act(() => result.current.data.folderSelect.onChange('all'));
    expect(ids()).toEqual(['a', 'b']);

    act(() => result.current.data.folderSelect.onChange(unfiled.value));
    expect(ids()).toEqual(['b']);

    act(() => result.current.data.folderSelect.onChange('all'));
    act(() => result.current.data.tagSelect.onChange('budget'));
    expect(ids()).toEqual(['a']);
    expect(result.current.data.tagSelect.value).toBe('budget');

    act(() => result.current.actions.onClearFilters());
    expect(ids()).toEqual(['a', 'b']);
    expect(result.current.data.filtersActive).toBe(false);
  });

  it('lists every tag in the picker instead of capping it', async () => {
    const many = {
      ...organization,
      recordings: [
        {
          recordingId: 'a',
          folderId: null,
          tags: Array.from({ length: 40 }, (_, index) => `tag-${index}`)
        }
      ]
    };

    vi.mocked(listOrganization).mockResolvedValue(many);

    const { result } = renderHook(() => useLibrary());

    await waitFor(() => expect(result.current.data.tagSelect.options).toHaveLength(41));
  });
  it('offers move-to-folder and remove-from-folder in the row menu', async () => {
    vi.mocked(listOrganization).mockResolvedValue(organization);
    vi.mocked(setRecordingFolder).mockResolvedValue(organization);
    const { result } = renderHook(() => useLibrary());

    await waitFor(() => expect(result.current.data.folderSelect.options).toHaveLength(4));

    const labels = (id: string) => rowById(result, id)?.menuItems.map((item) => item.label);

    expect(labels('a')).toContain('Move to Internal');
    expect(labels('a')).toContain('Remove from folder');
    expect(labels('a')).not.toContain('Move to Clients');
    expect(labels('b')).not.toContain('Remove from folder');

    await act(async () =>
      rowById(result, 'b')
        ?.menuItems.find((item) => item.label === 'Move to Clients')
        ?.onSelect()
    );
    expect(setRecordingFolder).toHaveBeenCalledWith('b', 'f1');
  });

  it('imports the picked audio file and opens the new recording', async () => {
    vi.mocked(open).mockResolvedValue('C:/audio/call.mp3');
    vi.mocked(importAudioFile).mockResolvedValue('recording-9');
    const { result } = renderHook(() => useLibrary());

    await act(() => result.current.actions.onImport());

    expect(open).toHaveBeenCalledWith(
      expect.objectContaining({
        multiple: false,
        filters: [expect.objectContaining({ extensions: expect.arrayContaining(['mp3', 'm4a']) })]
      })
    );
    expect(importAudioFile).toHaveBeenCalledWith('C:/audio/call.mp3');
    expect(navigateTo).toHaveBeenCalledWith('/recordings/recording-9');
    expect(result.current.status.importing).toBe(false);
  });

  it('does nothing when the file dialog is cancelled', async () => {
    vi.mocked(open).mockResolvedValue(null);
    const { result } = renderHook(() => useLibrary());

    await act(() => result.current.actions.onImport());

    expect(importAudioFile).not.toHaveBeenCalled();
    expect(navigateTo).not.toHaveBeenCalled();
  });

  it('shows the error when the import fails and lets the user retry', async () => {
    vi.mocked(open).mockResolvedValue('C:/audio/notes.wav');
    vi.mocked(importAudioFile).mockRejectedValueOnce('This file format is not supported');
    vi.mocked(importAudioFile).mockResolvedValueOnce('recording-10');
    const { result } = renderHook(() => useLibrary());

    await act(() => result.current.actions.onImport());
    expect(result.current.data.importError).toBe('This file format is not supported');
    expect(result.current.status.importing).toBe(false);
    expect(navigateTo).not.toHaveBeenCalled();

    await act(() => result.current.actions.onImport());
    expect(result.current.data.importError).toBeNull();
    expect(navigateTo).toHaveBeenCalledWith('/recordings/recording-10');
  });
});
