import { save } from '@tauri-apps/plugin-dialog';
import { act, renderHook, waitFor } from '@testing-library/preact';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppContext } from '../components/app-shell/context/AppContext';
import { useRecordingDetail } from '../components/recording-detail/hooks/useRecordingDetail.hook';
import { listHighlights } from '../services/desktop/highlights.service';
import {
  cleanupRecordingTranscript,
  generateFollowupEmail,
  getRecordingContent,
  listSummaryTemplates
} from '../services/desktop/recording-content.service';
import { writeShareBundle } from '../services/desktop/share.service';
import { libraryPaneStore } from '../stores/library-pane.store';
import { seekStore } from '../stores/seek.store';
import type { Recording, RecordingContent } from '../types/desktop';

vi.mock('../components/app-shell/context/AppContext', () => ({ useAppContext: vi.fn() }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn() }));
vi.mock('../services/desktop/ask.service', () => ({
  askQuestion: vi.fn(),
  createAskConversation: vi.fn(),
  deleteAskConversation: vi.fn(),
  getAskConversation: vi.fn(),
  listAskConversations: vi.fn().mockResolvedValue([]),
  listenAskDeltas: vi.fn(),
  setAskScope: vi.fn()
}));
vi.mock('../services/desktop/share.service', () => ({
  getWebhookUrl: vi.fn().mockResolvedValue(''),
  sendRecordingWebhook: vi.fn(),
  writeShareBundle: vi.fn()
}));
vi.mock('../services/desktop/highlights.service', () => ({
  addHighlight: vi.fn(),
  deleteHighlight: vi.fn(),
  exportAudioClip: vi.fn(),
  listHighlights: vi.fn().mockResolvedValue([]),
  updateHighlightNote: vi.fn()
}));
vi.mock('../services/desktop/organization.service', () => ({
  listOrganization: vi.fn().mockResolvedValue({ folders: [], recordings: [] }),
  saveFolder: vi.fn(),
  setRecordingFolder: vi.fn(),
  setRecordingTags: vi.fn()
}));
vi.mock('../services/desktop/recording-content.service', () => ({
  getRecordingContent: vi.fn(),
  cleanupRecordingTranscript: vi.fn(),
  generateFollowupEmail: vi.fn(),
  listExtraSummaries: vi.fn().mockResolvedValue([]),
  generateExtraSummary: vi.fn(),
  deleteExtraSummary: vi.fn(),
  listSummaryTemplates: vi.fn(),
  writeTextExport: vi.fn(),
  audioSourceUrl: () => null
}));

const makeRecording = (summaryStatus: 'pending' | 'complete' = 'pending'): Recording => ({
  id: 'r1',
  title: 'Weekly sync',
  startedAt: '1717938012',
  endedAt: '1717938072',
  durationSeconds: 60,
  status: 'processing',
  artifactDirectory: '/records/r1',
  captureErrors: [],
  stages: [
    {
      id: 'transcription',
      label: 'Raw transcript',
      status: 'complete',
      progress: 100,
      message: ''
    },
    { id: 'summary', label: 'Summary', status: summaryStatus, progress: 0, message: '' }
  ],
  artifacts: [{ kind: 'summary', label: 'Summary', path: '/records/r1/summary.md', ready: true }],
  speakerLabels: [{ name: 'Alex' }, { name: 'Priya' }]
});

const content: RecordingContent = {
  transcriptMarkdown: '# Diarized',
  rawTranscriptMarkdown: null,
  summaryMarkdown: '## Decisions\n\n- Ship it',
  utterances: [
    { speaker: 'Alex', start: 0, end: 4, text: 'Hi' },
    { speaker: 'Alex', start: 4, end: 8, text: 'there' },
    { speaker: 'Priya', start: 9, end: 12, text: 'Hello' }
  ],
  cleanedLines: [],
  audioPath: null
};

const fake = {
  snapshot: {
    value: {
      recordings: [makeRecording()],
      settings: {
        summaryEnabled: true,
        providerBaseUrl: '',
        providerModel: '',
        highlightHotkey: 'CommandOrControl+Shift+H'
      }
    }
  },
  actions: {
    recording: {
      openPath: vi.fn(),
      retry: vi.fn(),
      rerunSummary: vi.fn(),
      removeConfirmed: vi.fn(),
      renameTitleTo: vi.fn(),
      renameSpeakerTo: vi.fn(),
      rerunSummaryWithTemplate: vi.fn()
    }
  },
  navigateTo: vi.fn()
};

beforeEach(() => {
  vi.clearAllMocks();
  fake.snapshot.value = {
    recordings: [makeRecording()],
    settings: {
      summaryEnabled: true,
      providerBaseUrl: '',
      providerModel: '',
      highlightHotkey: 'CommandOrControl+Shift+H'
    }
  };
  vi.mocked(getRecordingContent).mockResolvedValue(content);
  vi.mocked(listSummaryTemplates).mockResolvedValue([
    {
      id: 'general',
      name: 'General',
      description: '',
      prompt: '',
      builtIn: true,
      modified: false,
      isDefault: true
    },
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
  vi.mocked(useAppContext).mockImplementation(
    () =>
      ({
        data: { snapshot: fake.snapshot, displayHotkey: (value: string) => value },
        status: { loading: { value: false } },
        actions: fake.actions,
        navigation: { navigateTo: fake.navigateTo }
      }) as unknown as ReturnType<typeof useAppContext>
  );
});

describe('useRecordingDetail', () => {
  it('loads content and groups utterances by speaker', async () => {
    const { result } = renderHook(() => useRecordingDetail('r1'));

    await waitFor(() => expect(result.current.data.hasUtterances).toBe(true));

    expect(getRecordingContent).toHaveBeenCalledWith('r1');
    expect(result.current.data.groups.map((group) => group.lines.length)).toEqual([2, 1]);
    expect(result.current.data.summaryBlocks).toEqual([]);
    expect(result.current.data.summaryHighlights.map((item) => item.title)).toEqual(['Decisions']);
    expect(result.current.data.summaryHighlights[0].blocks[0]).toMatchObject({ type: 'list' });
    expect(result.current.data.speakers.map((speaker) => speaker.lineCount)).toEqual([2, 1]);
    expect(result.current.data.talkTime.map((share) => share.speaker)).toEqual(['Alex', 'Priya']);
    expect(result.current.data.talkTime[0].percentLabel).toBe('73%');
  });

  it('reloads content when the pipeline of that recording advances', async () => {
    const { result, rerender } = renderHook(() => useRecordingDetail('r1'));

    await waitFor(() => expect(result.current.data.hasUtterances).toBe(true));
    fake.snapshot.value = {
      recordings: [makeRecording('complete')],
      settings: {
        summaryEnabled: true,
        providerBaseUrl: '',
        providerModel: '',
        highlightHotkey: 'CommandOrControl+Shift+H'
      }
    };
    act(() => rerender({}));

    await waitFor(() => expect(getRecordingContent).toHaveBeenCalledTimes(2));
  });

  it('cleans up the transcript, reloads content and switches to the cleaned view', async () => {
    vi.mocked(cleanupRecordingTranscript).mockResolvedValue(1);
    const { result } = renderHook(() => useRecordingDetail('r1'));

    await waitFor(() => expect(result.current.data.hasUtterances).toBe(true));
    expect(result.current.data.hasCleaned).toBe(false);
    vi.mocked(getRecordingContent).mockResolvedValue({
      ...content,
      cleanedLines: [{ start: 0, end: 4, speaker: 'Alex', text: 'Hi.' }]
    });

    await act(async () => {
      result.current.actions.onCleanup();
    });

    await waitFor(() => expect(result.current.data.hasCleaned).toBe(true));
    expect(cleanupRecordingTranscript).toHaveBeenCalledWith('r1');
    expect(result.current.data.mode).toBe('cleaned');
    expect(result.current.data.cleanedGroups[0].lines[0].text).toBe('Hi.');
  });

  it('offers one re-run item per template and re-runs with the chosen one', async () => {
    fake.snapshot.value = {
      recordings: [makeRecording('complete')],
      settings: {
        summaryEnabled: true,
        providerBaseUrl: '',
        providerModel: '',
        highlightHotkey: 'CommandOrControl+Shift+H'
      }
    };
    const { result } = renderHook(() => useRecordingDetail('r1'));

    await waitFor(() => expect(result.current.data.rerunItems).toHaveLength(2));
    result.current.data.rerunItems[1].onSelect();

    expect(fake.actions.recording.rerunSummaryWithTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'r1' }),
      'standup'
    );
  });

  it('drafts a follow-up email and exposes the text', async () => {
    vi.mocked(generateFollowupEmail).mockResolvedValue('Hi team,\nThanks.');
    const { result } = renderHook(() => useRecordingDetail('r1'));

    await act(async () => {
      result.current.actions.onDraftFollowup();
    });

    await waitFor(() => expect(result.current.data.followup.text).toBe('Hi team,\nThanks.'));
    expect(generateFollowupEmail).toHaveBeenCalledWith('r1');
  });

  it('reports a missing recording without loading content', () => {
    const { result } = renderHook(() => useRecordingDetail('nope'));

    expect(result.current.status.notFound).toBe(true);
    expect(getRecordingContent).not.toHaveBeenCalled();
  });

  it('renames the title and leaves edit mode only on success', async () => {
    fake.actions.recording.renameTitleTo.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { result } = renderHook(() => useRecordingDetail('r1'));
    const submit = { preventDefault: vi.fn() } as never;

    act(() => result.current.actions.onStartTitleEdit());
    expect(result.current.data.titleDraft).toBe('Weekly sync');

    await act(() => result.current.actions.onSubmitTitle(submit));
    expect(result.current.status.editingTitle).toBe(true);

    await act(() => result.current.actions.onSubmitTitle(submit));
    expect(result.current.status.editingTitle).toBe(false);
  });

  it('asks for confirmation before deleting, then returns to the library', async () => {
    fake.actions.recording.removeConfirmed.mockResolvedValue(true);
    const { result } = renderHook(() => useRecordingDetail('r1'));

    act(() => result.current.actions.onAskDelete());
    expect(result.current.data.deleteTitle).toBe('Weekly sync');
    expect(fake.actions.recording.removeConfirmed).not.toHaveBeenCalled();

    await act(() => result.current.actions.onConfirmDelete());

    expect(fake.actions.recording.removeConfirmed).toHaveBeenCalledTimes(1);
    expect(fake.navigateTo).toHaveBeenCalledWith('/');
  });

  it('focuses the line a search result points at, once', async () => {
    seekStore.pending.value = { recordingId: 'r1', seconds: 9.2 };
    const { result } = renderHook(() => useRecordingDetail('r1'));

    await waitFor(() => expect(result.current.data.activeLine).toBe(2));
    expect(result.current.data.tab).toBe('transcript');
    expect(seekStore.pending.value).toBeNull();
  });

  it('ignores a pending seek meant for another recording', async () => {
    seekStore.pending.value = { recordingId: 'other', seconds: 9 };
    const { result } = renderHook(() => useRecordingDetail('r1'));

    await waitFor(() => expect(result.current.data.hasUtterances).toBe(true));
    expect(result.current.data.activeLine).toBeNull();
    expect(seekStore.pending.value).not.toBeNull();
    seekStore.pending.value = null;
  });

  it('flags the transcript lines that have a highlight', async () => {
    vi.mocked(listHighlights).mockResolvedValue([
      { id: 1, recordingId: 'r1', seconds: 5, note: '' }
    ]);
    const { result } = renderHook(() => useRecordingDetail('r1'));

    await waitFor(() => expect(result.current.highlights.data.items).toHaveLength(1));

    const marked = result.current.data.groups.flatMap((group) =>
      group.lines.filter((line) => line.marked).map((line) => line.text)
    );

    expect(marked).toEqual(['there']);
    expect(result.current.data.highlightHotkey).toBe('CommandOrControl+Shift+H');
    vi.mocked(listHighlights).mockResolvedValue([]);
  });

  it('switches tabs, falling back to the transcript for an unknown one', async () => {
    const { result } = renderHook(() => useRecordingDetail('r1'));

    act(() => result.current.actions.onTab('summary'));
    expect(result.current.data.tab).toBe('summary');

    act(() => result.current.actions.onTab('moments'));
    expect(result.current.data.tab).toBe('moments');

    act(() => result.current.actions.onTab('details'));
    expect(result.current.data.tab).toBe('details');

    act(() => result.current.actions.onTab('nonsense'));
    expect(result.current.data.tab).toBe('transcript');
  });

  it('opens Ask beside the tabs, asks for an AI provider when none is set, and keeps the tab', async () => {
    const { result } = renderHook(() => useRecordingDetail('r1'));

    act(() => result.current.actions.onTab('summary'));
    expect(result.current.data.askOpen).toBe(false);

    act(() => result.current.actions.onToggleAsk());

    expect(result.current.data.askOpen).toBe(true);
    expect(result.current.data.tab).toBe('summary');
    expect(result.current.ask.status.aiConfigured).toBe(false);
    expect(result.current.ask.data.suggestions.length).toBeGreaterThan(0);

    act(() => result.current.actions.onToggleAsk());
    expect(result.current.data.askOpen).toBe(false);
  });

  it('steps the library aside when the window is too narrow for the Ask sidebar', () => {
    const width = window.innerWidth;
    const { result } = renderHook(() => useRecordingDetail('r1'));

    libraryPaneStore.collapsed.value = false;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1000 });

    act(() => result.current.actions.onToggleAsk());
    expect(libraryPaneStore.collapsed.value).toBe(true);

    act(() => result.current.actions.onToggleAsk());
    libraryPaneStore.collapsed.value = false;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1600 });

    act(() => result.current.actions.onToggleAsk());
    expect(libraryPaneStore.collapsed.value).toBe(false);

    act(() => result.current.actions.onToggleAsk());
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  });

  it('builds the share bundle from the summary, the transcript formats and a web page', async () => {
    vi.mocked(save).mockResolvedValue('C:/out/Weekly sync.zip');
    vi.mocked(writeShareBundle).mockResolvedValue(5);
    const { result } = renderHook(() => useRecordingDetail('r1'));

    await waitFor(() => expect(result.current.data.hasUtterances).toBe(true));
    await act(async () =>
      result.current.share.items.find((item) => item.label === 'Save bundle (.zip)')?.onSelect()
    );

    const files = vi.mocked(writeShareBundle).mock.calls[0][2];

    expect(files.map((file) => file.name)).toEqual([
      'summary.md',
      'transcript.md',
      'transcript.txt',
      'transcript.srt',
      'index.html'
    ]);
    expect(files[0].content).toContain('Ship it');
    expect(files[4].content).toContain('<title>Weekly sync</title>');
  });
});
