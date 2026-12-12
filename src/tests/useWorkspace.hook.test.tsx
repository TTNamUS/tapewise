import { act, renderHook } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppContext } from '../components/app-shell/context/AppContext';
import { useWorkspace } from '../components/workspace/hooks/useWorkspace.hook';
import { libraryFilterStore } from '../stores/library-filter.store';
import { libraryPaneStore } from '../stores/library-pane.store';
import { organizationStore } from '../stores/organization.store';

vi.mock('../components/app-shell/context/AppContext', () => ({ useAppContext: vi.fn() }));

beforeEach(() => {
  window.localStorage.clear();
  libraryPaneStore.collapsed.value = true;
  libraryFilterStore.folder.value = '';
  libraryFilterStore.tag.value = '';
  organizationStore.data.value = {
    folders: [{ id: 'f1', name: 'Clients', defaultTemplateId: 'general', recordingCount: 1 }],
    recordings: [{ recordingId: 'a', folderId: 'f1', tags: ['budget', 'q3'] }]
  };
  vi.mocked(useAppContext).mockReturnValue({
    data: {
      displayHotkey: (value: string) => value,
      snapshot: { value: { recordings: [{ id: 'a' }] } }
    }
  } as unknown as ReturnType<typeof useAppContext>);
});

describe('useWorkspace rail pickers', () => {
  it('offers the folders and tags of the library while the sidebar is collapsed', () => {
    const { result } = renderHook(() => useWorkspace());
    const { rail } = result.current.data;

    expect(rail.folder.available).toBe(true);
    expect(rail.folder.items.map((item) => item.label)).toEqual(['All folders', 'Clients (1)']);
    expect(rail.tag.items.map((item) => item.label)).toEqual([
      'All tags',
      '#budget (1)',
      '#q3 (1)'
    ]);
    expect(rail.folder.active).toBe(false);
  });

  it('applies a choice to the filter and opens the sidebar', () => {
    const { result } = renderHook(() => useWorkspace());

    act(() => result.current.data.rail.tag.items[1].onSelect());

    expect(libraryFilterStore.tag.value).toBe('budget');
    expect(libraryPaneStore.collapsed.value).toBe(false);
    expect(window.localStorage.getItem('tapewise.library.collapsed')).toBe('false');
  });

  it('opens the sidebar when clearing a filter from the rail as well', () => {
    libraryFilterStore.folder.value = 'f1';

    const { result } = renderHook(() => useWorkspace());

    expect(result.current.data.rail.folder.active).toBe(true);
    expect(result.current.data.rail.folder.items[1].selected).toBe(true);

    act(() => result.current.data.rail.folder.items[0].onSelect());

    expect(libraryFilterStore.folder.value).toBe('');
    expect(libraryPaneStore.collapsed.value).toBe(false);
  });

  it('hides a picker that has nothing to choose from', () => {
    organizationStore.data.value = { folders: [], recordings: [] };

    const { result } = renderHook(() => useWorkspace());

    expect(result.current.data.rail.folder.available).toBe(false);
    expect(result.current.data.rail.tag.available).toBe(false);
  });
});
