import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSummaryTemplates } from '../components/settings/hooks/useSummaryTemplates.hook';
import {
  deleteSummaryTemplate,
  listSummaryTemplates,
  saveSummaryTemplate,
  setDefaultSummaryTemplate
} from '../services/desktop/recording-content.service';
import type { SummaryTemplateInfo } from '../types/desktop';

vi.mock('../services/desktop/recording-content.service', () => ({
  listSummaryTemplates: vi.fn(),
  saveSummaryTemplate: vi.fn(),
  deleteSummaryTemplate: vi.fn(),
  setDefaultSummaryTemplate: vi.fn()
}));

const general: SummaryTemplateInfo = {
  id: 'general',
  name: 'General',
  description: '',
  prompt: 'mine',
  builtIn: true,
  modified: false,
  isDefault: true
};
const retro: SummaryTemplateInfo = {
  id: 'custom-1',
  name: 'Retro',
  description: 'Weekly',
  prompt: 'Retro prompt',
  builtIn: false,
  modified: false,
  isDefault: false
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listSummaryTemplates).mockResolvedValue([general, retro]);
});

describe('useSummaryTemplates', () => {
  it('lists templates: built-ins are editable but not deletable, general is view-only', async () => {
    const { result } = renderHook(() => useSummaryTemplates());

    await waitFor(() => expect(result.current.data.templates).toHaveLength(2));

    const [first, second] = result.current.data.templates;

    expect(first.onEdit).toBeNull();
    expect(first.onDelete).toBeNull();
    expect(second.onEdit).not.toBeNull();
    expect(second.onDelete).not.toBeNull();
  });

  it('toggles a read-only view of a template prompt', async () => {
    const { result } = renderHook(() => useSummaryTemplates());

    await waitFor(() => expect(result.current.data.templates).toHaveLength(2));
    act(() => result.current.data.templates[0].onToggleView());
    expect(result.current.data.templates[0].isViewing).toBe(true);
    expect(result.current.data.templates[0].prompt).toBe('mine');

    act(() => result.current.data.templates[0].onToggleView());
    expect(result.current.data.templates[0].isViewing).toBe(false);
  });

  it('edits a built-in in place and resets it only when it was modified', async () => {
    const standup: SummaryTemplateInfo = {
      ...retro,
      id: 'standup',
      name: 'Standup',
      builtIn: true,
      modified: true
    };

    vi.mocked(listSummaryTemplates).mockResolvedValue([general, standup]);
    vi.mocked(deleteSummaryTemplate).mockResolvedValue([general]);
    const { result } = renderHook(() => useSummaryTemplates());

    await waitFor(() => expect(result.current.data.templates).toHaveLength(2));
    expect(result.current.data.templates[0].onReset).toBeNull();
    expect(result.current.data.templates[1].onDelete).toBeNull();

    act(() => result.current.data.templates[1].onEdit?.());
    expect(result.current.data.draft?.id).toBe('standup');

    act(() => result.current.data.templates[1].onReset?.());
    await waitFor(() => expect(deleteSummaryTemplate).toHaveBeenCalledWith('standup'));
  });

  it('duplicates a built-in into a new unsaved draft', async () => {
    const { result } = renderHook(() => useSummaryTemplates());

    await waitFor(() => expect(result.current.data.templates).toHaveLength(2));
    act(() => result.current.data.templates[0].onDuplicate());

    expect(result.current.data.draft).toEqual({
      id: null,
      name: 'General copy',
      description: '',
      prompt: 'mine'
    });
  });

  it('saves a new template, refreshes the list and closes the editor', async () => {
    vi.mocked(saveSummaryTemplate).mockResolvedValue([general, retro]);
    const { result } = renderHook(() => useSummaryTemplates());

    await waitFor(() => expect(result.current.data.templates).toHaveLength(2));
    act(() => result.current.actions.onNew());
    act(() => result.current.actions.onName({ currentTarget: { value: 'Retro' } } as never));
    act(() => result.current.actions.onPrompt({ currentTarget: { value: 'Body' } } as never));
    await act(async () => {
      await result.current.actions.onSave();
    });

    expect(saveSummaryTemplate).toHaveBeenCalledWith({
      id: null,
      name: 'Retro',
      description: '',
      prompt: 'Body'
    });
    expect(result.current.data.draft).toBeNull();
  });

  it('keeps the editor open and shows the error when saving fails', async () => {
    vi.mocked(saveSummaryTemplate).mockRejectedValue('Template name is required');
    const { result } = renderHook(() => useSummaryTemplates());

    await waitFor(() => expect(result.current.data.templates).toHaveLength(2));
    act(() => result.current.actions.onNew());
    await act(async () => {
      await result.current.actions.onSave();
    });

    expect(result.current.data.draft).not.toBeNull();
    expect(result.current.data.error).toBe('Template name is required');
  });

  it('sets the default and deletes through the service', async () => {
    vi.mocked(setDefaultSummaryTemplate).mockResolvedValue([
      { ...general, isDefault: false },
      { ...retro, isDefault: true }
    ]);
    vi.mocked(deleteSummaryTemplate).mockResolvedValue([general]);
    const { result } = renderHook(() => useSummaryTemplates());

    await waitFor(() => expect(result.current.data.templates).toHaveLength(2));
    act(() => result.current.data.templates[1].onSetDefault());
    await waitFor(() => expect(result.current.data.templates[1].isDefault).toBe(true));
    expect(setDefaultSummaryTemplate).toHaveBeenCalledWith('custom-1');

    act(() => result.current.data.templates[1].onDelete?.());
    await waitFor(() => expect(result.current.data.templates).toHaveLength(1));
    expect(deleteSummaryTemplate).toHaveBeenCalledWith('custom-1');
  });
});
