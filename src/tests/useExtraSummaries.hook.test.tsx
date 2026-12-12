import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useExtraSummaries } from '../components/recording-detail/hooks/useExtraSummaries.hook';
import {
  deleteExtraSummary,
  generateExtraSummary,
  listExtraSummaries
} from '../services/desktop/recording-content.service';
import type { ExtraSummary, SummaryTemplateInfo } from '../types/desktop';

vi.mock('../services/desktop/recording-content.service', () => ({
  listExtraSummaries: vi.fn(),
  generateExtraSummary: vi.fn(),
  deleteExtraSummary: vi.fn()
}));

const template = (id: string, name: string): SummaryTemplateInfo => ({
  id,
  name,
  description: '',
  prompt: '',
  builtIn: true,
  modified: false,
  isDefault: false
});
const templates = [template('action-items', 'Action items'), template('qa-faq', 'Questions')];
const actionItems: ExtraSummary = {
  templateId: 'action-items',
  templateName: 'Action items',
  markdown: '## Action items\n\n- Send the deck',
  createdAt: '100'
};

const setup = (recordingId: string | null = 'r1', aiConfigured = true) =>
  renderHook(({ id, ai }) => useExtraSummaries(id, templates, ai, vi.fn()), {
    initialProps: { id: recordingId, ai: aiConfigured }
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listExtraSummaries).mockResolvedValue([]);
});

describe('useExtraSummaries', () => {
  it('starts on the main summary and loads the saved extra summaries', async () => {
    vi.mocked(listExtraSummaries).mockResolvedValue([actionItems]);

    const { result } = setup();

    expect(result.current.data.isMain).toBe(true);
    await waitFor(() => expect(result.current.data.tabs).toHaveLength(2));
    expect(result.current.data.tabs.map((tab) => tab.label)).toEqual(['Summary', 'Action items']);
    expect(result.current.data.isMain).toBe(true);
  });

  it('writes a summary with the chosen template and switches to it', async () => {
    vi.mocked(generateExtraSummary).mockResolvedValue([actionItems]);

    const { result } = setup();

    await act(async () => {
      result.current.data.addItems[0].onSelect();
    });

    await waitFor(() => expect(result.current.data.activeKey).toBe('action-items'));
    expect(generateExtraSummary).toHaveBeenCalledWith('r1', 'action-items');
    expect(result.current.data.isMain).toBe(false);
    expect(result.current.data.activeBlocks).not.toBeNull();
    expect(result.current.data.generatingName).toBeNull();
    expect(result.current.data.addItems[0].label).toBe('Action items (rewrite)');
  });

  it('shows the failure and stays on the main summary', async () => {
    vi.mocked(generateExtraSummary).mockRejectedValue(new Error('provider down'));

    const { result } = setup();

    await act(async () => {
      result.current.data.addItems[1].onSelect();
    });

    await waitFor(() => expect(result.current.data.error).toBe('provider down'));
    expect(result.current.data.isMain).toBe(true);
    expect(result.current.data.generatingName).toBeNull();
  });

  it('ignores a second request while one is running', async () => {
    let finish: (value: ExtraSummary[]) => void = () => undefined;

    vi.mocked(generateExtraSummary).mockReturnValue(
      new Promise<ExtraSummary[]>((resolve) => {
        finish = resolve;
      })
    );

    const { result } = setup();

    await act(async () => {
      result.current.data.addItems[0].onSelect();
    });
    await waitFor(() => expect(result.current.data.generatingName).toBe('Action items'));

    expect(result.current.data.addItems.every((item) => item.disabled)).toBe(true);

    await act(async () => {
      finish([actionItems]);
    });
    await waitFor(() => expect(result.current.data.generatingName).toBeNull());
    expect(generateExtraSummary).toHaveBeenCalledTimes(1);
  });

  it('deletes the open summary and goes back to the main one', async () => {
    vi.mocked(listExtraSummaries).mockResolvedValue([actionItems]);
    vi.mocked(deleteExtraSummary).mockResolvedValue([]);

    const { result } = setup();

    await waitFor(() => expect(result.current.data.tabs).toHaveLength(2));
    await act(async () => {
      result.current.actions.onSelect('action-items');
    });
    await act(async () => {
      result.current.actions.onDelete();
    });

    await waitFor(() => expect(result.current.data.tabs).toHaveLength(1));
    expect(deleteExtraSummary).toHaveBeenCalledWith('r1', 'action-items');
    expect(result.current.data.isMain).toBe(true);
  });

  it('is unavailable without an AI provider and disables every template', () => {
    const { result } = setup('r1', false);

    expect(result.current.data.available).toBe(false);
    expect(result.current.data.addItems.every((item) => item.disabled)).toBe(true);
  });
});
