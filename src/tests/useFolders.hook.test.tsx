import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useFolders } from '../components/settings/hooks/useFolders.hook';
import {
  deleteFolder,
  listOrganization,
  saveFolder
} from '../services/desktop/organization.service';
import { listSummaryTemplates } from '../services/desktop/recording-content.service';
import { organizationStore } from '../stores/organization.store';
import type { Organization } from '../types/desktop';

vi.mock('../services/desktop/organization.service', () => ({
  listOrganization: vi.fn(),
  saveFolder: vi.fn(),
  deleteFolder: vi.fn()
}));
vi.mock('../services/desktop/recording-content.service', () => ({
  listSummaryTemplates: vi.fn()
}));

const withClients: Organization = {
  folders: [{ id: 'f1', name: 'Clients', defaultTemplateId: 'standup', recordingCount: 1 }],
  recordings: []
};

beforeEach(() => {
  vi.clearAllMocks();
  organizationStore.data.value = { folders: [], recordings: [] };
  vi.mocked(listOrganization).mockResolvedValue(withClients);
  vi.mocked(listSummaryTemplates).mockResolvedValue([
    {
      id: 'standup',
      name: 'Standup',
      description: '',
      prompt: '',
      builtIn: true,
      modified: false,
      isDefault: false
    }
  ]);
});

describe('useFolders', () => {
  it('lists folders with counts and the template they use', async () => {
    const { result } = renderHook(() => useFolders());

    await waitFor(() => expect(result.current.data.folders).toHaveLength(1));
    await waitFor(() => expect(result.current.data.folders[0].templateLabel).toBe('Standup'));
    expect(result.current.data.folders[0].countLabel).toBe('1 recording');
    expect(result.current.data.templateOptions.map((item) => item.value)).toEqual(['', 'standup']);
  });

  it('creates a folder from the draft and closes the form on success', async () => {
    vi.mocked(saveFolder).mockResolvedValue(withClients);
    const { result } = renderHook(() => useFolders());

    act(() => result.current.actions.onNew());
    act(() => result.current.actions.onName({ currentTarget: { value: 'Clients' } } as never));
    act(() => result.current.actions.onTemplate('standup'));
    await act(() => result.current.actions.onSubmit({ preventDefault: vi.fn() } as never));

    expect(saveFolder).toHaveBeenCalledWith({
      id: null,
      name: 'Clients',
      defaultTemplateId: 'standup'
    });
    expect(result.current.data.draft).toBeNull();
  });

  it('keeps the form open and shows the error when saving fails', async () => {
    vi.mocked(saveFolder).mockRejectedValue('A folder named "Clients" already exists');
    const { result } = renderHook(() => useFolders());

    act(() => result.current.actions.onNew());
    await act(() => result.current.actions.onSubmit({ preventDefault: vi.fn() } as never));

    expect(result.current.data.draft).not.toBeNull();
    expect(result.current.data.error).toContain('already exists');
  });

  it('deletes a folder only after confirmation', async () => {
    vi.mocked(deleteFolder).mockResolvedValue({ folders: [], recordings: [] });
    const confirm = vi.spyOn(window, 'confirm');
    const { result } = renderHook(() => useFolders());

    await waitFor(() => expect(result.current.data.folders).toHaveLength(1));

    confirm.mockReturnValueOnce(false);
    act(() => result.current.data.folders[0].onDelete());
    expect(deleteFolder).not.toHaveBeenCalled();

    confirm.mockReturnValueOnce(true);
    await act(async () => result.current.data.folders[0].onDelete());
    expect(deleteFolder).toHaveBeenCalledWith('f1');
    confirm.mockRestore();
  });
});
