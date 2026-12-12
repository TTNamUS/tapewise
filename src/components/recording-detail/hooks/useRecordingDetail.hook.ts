import { useSignal } from '@preact/signals';
import { save } from '@tauri-apps/plugin-dialog';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import {
  audioSourceUrl,
  cleanupRecordingTranscript,
  generateFollowupEmail,
  getRecordingContent,
  listSummaryTemplates,
  writeTextExport
} from '../../../services/desktop/recording-content.service';
import type { BundleFile } from '../../../services/desktop/share.service';
import { askPanelStore } from '../../../stores/ask-panel.store';
import { libraryPaneStore } from '../../../stores/library-pane.store';
import { seekStore } from '../../../stores/seek.store';
import type { RecordingContent, SummaryTemplateInfo } from '../../../types/desktop';
import { formatClock, formatDay, formatTime } from '../../../utils/format';
import { parseMarkdown } from '../../../utils/markdown';
import { LIBRARY_PATH, settingsPath } from '../../../utils/routes';
import { statusInfo } from '../../../utils/status';
import {
  highlightCopyText,
  type SummaryHighlight,
  splitSummary
} from '../../../utils/summary-sections';
import {
  exportFileName,
  exportLinesFrom,
  renderExport,
  type SaveFormat
} from '../../../utils/transcript-export';
import { renderHtml } from '../../../utils/transcript-export-html';
import { useAppContext } from '../../app-shell/context/AppContext';
import { errorMessage } from '../../app-shell/hooks/appRuntime.helpers';
import { useAsk } from '../../ask/hooks/useAsk.hook';
import { recordingRowStatus } from '../../library/hooks/library.helpers';
import {
  canRerunSummary,
  canRetryRecording,
  recordingPipelineStatus,
  recordingProgress
} from '../../recordings/hooks/recording.helpers';
import {
  activeUtteranceIndex,
  groupUtterances,
  speakerColorClass,
  TRANSCRIPT_LINE_WINDOW,
  talkTimeShares,
  utteranceIndexAt,
  windowUtterances
} from './transcript.helpers';
import { useAudioPlayer } from './useAudioPlayer.hook';
import { useExtraSummaries } from './useExtraSummaries.hook';
import { useRecordingHighlights } from './useRecordingHighlights.hook';
import { useRecordingOrganize } from './useRecordingOrganize.hook';
import { useRecordingShare } from './useRecordingShare.hook';

export type DetailTab = 'transcript' | 'summary' | 'moments' | 'details';

const DETAIL_TABS: DetailTab[] = ['transcript', 'summary', 'moments', 'details'];
/** Below this window width the library list steps aside so the Ask sidebar fits. */
const ASK_NEEDS_WIDTH = 1280;
export type TranscriptMode = 'speaker' | 'raw' | 'cleaned';

type InputEvent = JSX.TargetedEvent<HTMLInputElement>;
type SubmitEvent = JSX.TargetedEvent<HTMLFormElement>;

const RECORDING_SUGGESTIONS = [
  'Summarize this in three bullets',
  'What decisions were made?',
  'List the action items and who owns them'
];

const blocksOf = (markdown: string | null) => (markdown === null ? null : parseMarkdown(markdown));

export const useRecordingDetail = (id: string) => {
  const app = useAppContext();
  const snapshot = app.data.snapshot.value;
  const recording = snapshot.recordings.find((item) => item.id === id) ?? null;
  const content = useSignal<RecordingContent | null>(null);
  const contentLoading = useSignal(false);
  const contentError = useSignal<string | null>(null);
  const tab = useSignal<DetailTab>('transcript');
  const mode = useSignal<TranscriptMode>('speaker');
  const titleDraft = useSignal<string | null>(null);
  const speakerEdit = useSignal<{ name: string; draft: string } | null>(null);
  const deleteOpen = useSignal(false);
  const cleaning = useSignal(false);
  const templates = useSignal<SummaryTemplateInfo[]>([]);
  const followup = useSignal<{ loading: boolean; text: string | null; error: string | null }>({
    loading: false,
    text: null,
    error: null
  });
  const exportNotice = useSignal<{ ok: boolean; text: string } | null>(null);
  const { recording: actions } = app.actions;

  const announceExport = (ok: boolean, text: string) => {
    exportNotice.value = { ok, text };
    window.setTimeout(() => {
      exportNotice.value = null;
    }, 3500);
  };

  const contentKey =
    recording === null
      ? null
      : [
          recording.artifactDirectory,
          recording.stages.map((stage) => `${stage.id}:${stage.status}`).join(','),
          recording.speakerLabels.map((speaker) => speaker.name).join(',')
        ].join('|');

  useEffect(() => {
    if (contentKey === null) {
      return;
    }

    let cancelled = false;

    contentLoading.value = true;
    getRecordingContent(id)
      .then((next) => {
        if (!cancelled) {
          content.value = next;
          contentError.value = null;
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          contentError.value = errorMessage(error, 'Unable to load recording content');
        }
      })
      .finally(() => {
        if (!cancelled) {
          contentLoading.value = false;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, contentKey]);

  useEffect(() => {
    listSummaryTemplates()
      .then((items) => {
        templates.value = items;
      })
      .catch(() => {
        templates.value = [];
      });
  }, []);

  useEffect(() => {
    followup.value = { loading: false, text: null, error: null };
  }, [id]);

  const draftFollowup = async () => {
    followup.value = { loading: true, text: null, error: null };

    try {
      followup.value = { loading: false, text: await generateFollowupEmail(id), error: null };
    } catch (error) {
      followup.value = {
        loading: false,
        text: null,
        error: errorMessage(error, 'Unable to draft the email')
      };
    }
  };

  const copyFollowup = async () => {
    try {
      await navigator.clipboard.writeText(followup.value.text ?? '');
      announceExport(true, 'Email copied');
    } catch (error) {
      announceExport(false, errorMessage(error, 'Unable to copy email'));
    }
  };

  const player = useAudioPlayer(audioSourceUrl(content.value?.audioPath ?? null));
  const utterances = content.value?.utterances ?? [];
  const focusSeconds = useSignal<number | null>(null);
  const visibleLineCount = useSignal(TRANSCRIPT_LINE_WINDOW);
  const focusIndex =
    focusSeconds.value === null ? null : utteranceIndexAt(utterances, focusSeconds.value);

  useEffect(() => {
    const pending = seekStore.pending.value;

    if (pending === null || pending.recordingId !== id || content.value === null) {
      return;
    }

    seekStore.pending.value = null;
    tab.value = 'transcript';
    mode.value = 'speaker';
    focusSeconds.value = pending.seconds;
  }, [id, content.value]);

  useEffect(() => {
    if (focusSeconds.value !== null && player.duration > 0) {
      player.seek(focusSeconds.value);
    }
  }, [focusSeconds.value, player.duration]);

  useEffect(() => {
    if (player.playing) {
      focusSeconds.value = null;
    }
  }, [player.playing]);

  useEffect(() => {
    visibleLineCount.value = TRANSCRIPT_LINE_WINDOW;
  }, [id]);

  useEffect(() => {
    if (focusIndex === null) {
      return;
    }

    if (focusIndex >= visibleLineCount.value) {
      visibleLineCount.value = focusIndex + TRANSCRIPT_LINE_WINDOW;

      return;
    }

    document
      .querySelector(`[data-line="${focusIndex}"]`)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [focusIndex, content.value, visibleLineCount.value]);

  const speakers = recording?.speakerLabels.map((speaker) => speaker.name) ?? [];
  const lineCounts = new Map<string, number>();

  for (const utterance of utterances) {
    lineCounts.set(utterance.speaker, (lineCounts.get(utterance.speaker) ?? 0) + 1);
  }

  const exportLines = exportLinesFrom(content.value, mode.value === 'cleaned');
  const exportTitle = recording?.title ?? '';
  const highlights = useRecordingHighlights({
    recordingId: id,
    title: exportTitle,
    audioAvailable: player.available,
    currentTime: player.currentTime,
    duration: player.duration,
    refreshKey: contentKey,
    onSeek: player.playFrom,
    announce: announceExport
  });
  const markedLines = new Set(
    highlights.data.items.map((item) => utteranceIndexAt(utterances, item.seconds))
  );

  const cleanedUtterances = (content.value?.cleanedLines ?? []).map((line) => ({
    ...line,
    speaker: line.speaker ?? ''
  }));
  const markedCleanedLines = new Set(
    highlights.data.items.map((item) => utteranceIndexAt(cleanedUtterances, item.seconds))
  );

  const summaryMarkdown = content.value?.summaryMarkdown ?? null;
  const summaryParts = summaryMarkdown === null ? null : splitSummary(summaryMarkdown);

  const copyHighlight = async (highlight: SummaryHighlight) => {
    try {
      await navigator.clipboard.writeText(highlightCopyText(highlight));
      announceExport(true, `${highlight.title} copied`);
    } catch (error) {
      announceExport(false, errorMessage(error, 'Unable to copy'));
    }
  };

  const runCleanup = async () => {
    if (recording === null) {
      return;
    }

    cleaning.value = true;
    contentError.value = null;

    try {
      await cleanupRecordingTranscript(recording.id);
      content.value = await getRecordingContent(recording.id);
      mode.value = 'cleaned';
    } catch (error) {
      contentError.value = errorMessage(error, 'Unable to clean up transcript');
    } finally {
      cleaning.value = false;
    }
  };

  const copyTranscript = async () => {
    try {
      await navigator.clipboard.writeText(renderExport('txt', exportTitle, exportLines));
      announceExport(true, 'Transcript copied');
    } catch (error) {
      announceExport(false, errorMessage(error, 'Unable to copy transcript'));
    }
  };

  const dateLabel =
    recording === null
      ? ''
      : `${formatDay(recording.startedAt)} at ${formatTime(recording.startedAt)}`;
  const durationLabel =
    recording?.durationSeconds == null ? '—' : formatClock(recording.durationSeconds);

  const htmlPage = () =>
    renderHtml({
      title: exportTitle,
      meta: [dateLabel, durationLabel].filter((part) => part !== '' && part !== '—').join(' · '),
      summaryMarkdown: content.value?.summaryMarkdown ?? null,
      lines: exportLines
    });

  const bundleFiles = (): BundleFile[] => [
    ...(summaryMarkdown === null ? [] : [{ name: 'summary.md', content: summaryMarkdown }]),
    ...(exportLines.length === 0
      ? []
      : (['md', 'txt', 'srt'] as const).map((format) => ({
          name: `transcript.${format}`,
          content: renderExport(format, exportTitle, exportLines)
        }))),
    { name: 'index.html', content: htmlPage() }
  ];

  const share = useRecordingShare({
    recordingId: id,
    title: exportTitle,
    buildFiles: bundleFiles,
    announce: announceExport
  });

  const saveTranscript = async (format: SaveFormat) => {
    try {
      const path = await save({
        defaultPath: exportFileName(exportTitle, format),
        filters: [{ name: format.toUpperCase(), extensions: [format] }]
      });

      if (path === null) {
        return;
      }

      await writeTextExport(
        path,
        format === 'html' ? htmlPage() : renderExport(format, exportTitle, exportLines)
      );
      announceExport(true, `Saved .${format}`);
    } catch (error) {
      announceExport(false, errorMessage(error, 'Unable to save transcript'));
    }
  };

  const organize = useRecordingOrganize(id);
  const summaries = useExtraSummaries(
    recording === null ? null : id,
    templates.value,
    snapshot.settings.providerBaseUrl.trim() !== '' &&
      snapshot.settings.providerModel.trim() !== '',
    announceExport
  );
  const ask = useAsk({
    recordingId: id,
    aiConfigured:
      snapshot.settings.providerBaseUrl.trim() !== '' &&
      snapshot.settings.providerModel.trim() !== '',
    suggestions: RECORDING_SUGGESTIONS,
    onSeek: player.playFrom,
    onOpenAiSettings: () => app.navigation.navigateTo(settingsPath('ai'))
  });

  return {
    organize,
    highlights,
    ask,
    share,
    summaries,
    data: {
      recording,
      highlightHotkey: app.data.displayHotkey(snapshot.settings.highlightHotkey),
      dateLabel,
      durationLabel,
      status: recording === null ? ('idle' as const) : recordingRowStatus(recording),
      progress: recording === null ? 0 : recordingProgress(recording),
      pipelineMessage: recording === null ? '' : recordingPipelineStatus(recording).message,
      stages: (recording?.stages ?? []).map((stage) => ({
        id: stage.id,
        label: stage.label,
        tone: statusInfo(stage.status).tone,
        percentLabel: stage.status === 'running' ? `${stage.progress}%` : null,
        message: stage.message
      })),
      titleDraft: titleDraft.value,
      deleteTitle: deleteOpen.value ? (recording?.title ?? null) : null,
      speakers: speakers.map((name) => ({
        name,
        colorClass: speakerColorClass(speakers, name),
        lineCount: lineCounts.get(name) ?? 0,
        onRename: () => {
          speakerEdit.value = { name, draft: name };
        },
        draft: speakerEdit.value?.name === name ? speakerEdit.value.draft : null
      })),
      talkTime: talkTimeShares(utterances).map((share) => ({
        speaker: share.speaker,
        colorClass: speakerColorClass(speakers, share.speaker),
        percentLabel: `${Math.round(share.percent)}%`,
        durationLabel: formatClock(share.seconds),
        percent: share.percent
      })),
      groups: groupUtterances(windowUtterances(utterances, visibleLineCount.value)).map(
        (group) => ({
          speaker: group.speaker,
          colorClass: speakerColorClass(speakers, group.speaker),
          lines: group.lines.map((line) => ({
            index: line.index,
            text: line.text,
            timeLabel: formatClock(line.start),
            marked: markedLines.has(line.index),
            onSeek: () => player.playFrom(line.start)
          }))
        })
      ),
      activeLine:
        (player.available ? activeUtteranceIndex(utterances, player.currentTime) : null) ??
        focusIndex,
      transcriptBlocks: blocksOf(
        content.value?.transcriptMarkdown ?? content.value?.rawTranscriptMarkdown ?? null
      ),
      rawBlocks: blocksOf(content.value?.rawTranscriptMarkdown ?? null),
      summaryBlocks: summaryParts === null ? null : blocksOf(summaryParts.rest),
      summaryHighlights: (summaryParts?.highlights ?? []).map((highlight) => ({
        key: `${highlight.kind}-${highlight.title}`,
        kind: highlight.kind,
        title: highlight.title,
        blocks: parseMarkdown(highlight.markdown),
        onCopy: () => {
          void copyHighlight(highlight);
        }
      })),
      hasUtterances: utterances.length > 0,
      hasCleaned: cleanedUtterances.length > 0,
      transcriptRemaining: Math.max(
        utterances.length - visibleLineCount.value,
        cleanedUtterances.length - visibleLineCount.value,
        0
      ),
      cleaning: cleaning.value,
      aiConfigured:
        snapshot.settings.providerBaseUrl.trim() !== '' &&
        snapshot.settings.providerModel.trim() !== '',
      cleanedGroups: groupUtterances(
        windowUtterances(cleanedUtterances, visibleLineCount.value)
      ).map((group) => ({
        speaker: group.speaker,
        colorClass: speakerColorClass(speakers, group.speaker),
        lines: group.lines.map((line) => ({
          index: line.index,
          text: line.text,
          timeLabel: formatClock(line.start),
          marked: markedCleanedLines.has(line.index),
          onSeek: () => player.playFrom(line.start)
        }))
      })),
      activeCleanedLine: player.available
        ? activeUtteranceIndex(cleanedUtterances, player.currentTime)
        : null,
      tab: tab.value,
      askOpen: askPanelStore.open.value,
      mode: mode.value,
      player: {
        available: player.available,
        playing: player.playing,
        currentLabel: formatClock(player.currentTime),
        durationLabel: formatClock(player.duration),
        currentTime: player.currentTime,
        duration: player.duration
      },
      summaryEnabled: snapshot.settings.summaryEnabled,
      exportNotice: exportNotice.value,
      followup: followup.value,
      rerunItems: templates.value.map((template) => ({
        label: template.name,
        disabled:
          recording === null || !snapshot.settings.summaryEnabled || !canRerunSummary(recording),
        onSelect: () => {
          if (recording !== null) {
            void actions.rerunSummaryWithTemplate(recording, template.id);
          }
        }
      })),
      exportItems: [
        { label: 'Copy transcript', disabled: exportLines.length === 0, onSelect: copyTranscript },
        ...(['txt', 'md', 'srt', 'html'] as const).map((format) => ({
          label: `Save as .${format}`,
          disabled: exportLines.length === 0,
          onSelect: () => {
            void saveTranscript(format);
          }
        }))
      ],
      files: (recording?.artifacts ?? [])
        .filter((artifact) => artifact.ready)
        .map((artifact) => ({
          label: artifact.label,
          path: artifact.path,
          onOpen: () => {
            void actions.openPath(artifact.path);
          }
        }))
    },
    status: {
      notFound: recording === null,
      contentLoading: contentLoading.value,
      contentError: contentError.value,
      busy: app.status.loading.value,
      editingTitle: titleDraft.value !== null,
      canRetry: recording !== null && canRetryRecording(recording),
      canRerunSummary:
        recording !== null && snapshot.settings.summaryEnabled && canRerunSummary(recording)
    },
    actions: {
      onBack: () => app.navigation.navigateTo(LIBRARY_PATH),
      onOpenAiSettings: () => app.navigation.navigateTo(settingsPath('ai')),
      onToggleAsk: () => {
        askPanelStore.open.value = !askPanelStore.open.value;

        if (askPanelStore.open.value && window.innerWidth < ASK_NEEDS_WIDTH) {
          libraryPaneStore.collapsed.value = true;
        }
      },
      onTab: (value: string) => {
        tab.value = DETAIL_TABS.find((item) => item === value) ?? 'transcript';
      },
      onMode: (value: string) => {
        mode.value = value === 'raw' || value === 'cleaned' ? value : 'speaker';
      },
      onShowMoreLines: () => {
        visibleLineCount.value += TRANSCRIPT_LINE_WINDOW;
      },
      onStartTitleEdit: () => {
        titleDraft.value = recording?.title ?? '';
      },
      onTitleInput: (event: InputEvent) => {
        titleDraft.value = event.currentTarget.value;
      },
      onTitleKeyDown: (event: JSX.TargetedKeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape') {
          titleDraft.value = null;
        }
      },
      onSubmitTitle: async (event: SubmitEvent) => {
        event.preventDefault();

        if (
          recording !== null &&
          (await actions.renameTitleTo(recording, titleDraft.value ?? ''))
        ) {
          titleDraft.value = null;
        }
      },
      onStartSpeakerEdit: (name: string) => {
        speakerEdit.value = { name, draft: name };
      },
      onSpeakerInput: (event: InputEvent) => {
        if (speakerEdit.value !== null) {
          speakerEdit.value = { ...speakerEdit.value, draft: event.currentTarget.value };
        }
      },
      onSpeakerKeyDown: (event: JSX.TargetedKeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape') {
          speakerEdit.value = null;
        }
      },
      onSubmitSpeaker: async (event: SubmitEvent) => {
        event.preventDefault();

        const edit = speakerEdit.value;

        if (
          recording !== null &&
          edit !== null &&
          (await actions.renameSpeakerTo(recording, edit.name, edit.draft))
        ) {
          speakerEdit.value = null;
        }
      },
      onOpenFolder: () => {
        if (recording !== null) {
          void actions.openPath(recording.artifactDirectory);
        }
      },
      onDraftFollowup: () => {
        void draftFollowup();
      },
      onCopyFollowup: () => {
        void copyFollowup();
      },
      onCleanup: () => {
        void runCleanup();
      },
      onRetry: () => {
        if (recording !== null) {
          void actions.retry(recording);
        }
      },
      onRerunSummary: () => {
        if (recording !== null) {
          void actions.rerunSummary(recording);
        }
      },
      onAskDelete: () => {
        deleteOpen.value = true;
      },
      onCancelDelete: () => {
        deleteOpen.value = false;
      },
      onConfirmDelete: async () => {
        deleteOpen.value = false;

        if (recording !== null && (await actions.removeConfirmed(recording))) {
          app.navigation.navigateTo(LIBRARY_PATH);
        }
      },
      onTogglePlay: player.toggle,
      onSkipBack: () => player.skip(-1),
      onSkipForward: () => player.skip(1),
      onSeekInput: (event: InputEvent) => player.seek(Number(event.currentTarget.value)),
      onSeekTimestamp: (seconds: number) => player.playFrom(seconds)
    }
  };
};

export type RecordingDetailModel = ReturnType<typeof useRecordingDetail>;
