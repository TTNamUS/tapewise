import { type Signal, useSignal } from '@preact/signals';
import { open } from '@tauri-apps/plugin-dialog';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { importAudioFile } from '../../../services/desktop/import.service';
import { setRecordingFolder } from '../../../services/desktop/organization.service';
import { searchTranscripts } from '../../../services/desktop/recording-content.service';
import { seekStore } from '../../../stores/seek.store';
import type { Recording, TranscriptSearchHit } from '../../../types/desktop';
import { formatClock, formatDay, formatTime } from '../../../utils/format';
import { IMPORT_EXTENSIONS } from '../../../utils/import-formats';
import { setLibraryCollapsed } from '../../../utils/library-pane';
import { LIBRARY_PATH, recordingPath } from '../../../utils/routes';
import { statusInfo } from '../../../utils/status';
import { useAppContext } from '../../app-shell/context/AppContext';
import { errorMessage } from '../../app-shell/hooks/appRuntime.helpers';
import {
  filingOf,
  filterByOrganization,
  tagCounts,
  UNFILED,
  unfiledCount
} from '../../organization/hooks/organization.helpers';
import { useOrganization } from '../../organization/hooks/useOrganization.hook';
import {
  canRerunSummary,
  canRetryRecording,
  recordingPipelineStatus,
  recordingProgress
} from '../../recordings/hooks/recording.helpers';
import {
  filterRecordings,
  groupRecordingsByDay,
  recordingMeta,
  recordingRowStatus,
  splitSnippet
} from './library.helpers';

const SEARCH_DEBOUNCE_MS = 250;
const MIN_SEARCH_LENGTH = 2;
const ALL_FILTER = 'all';
const MAX_ROW_TAGS = 3;

export const useLibrary = (activeId: string | null = null) => {
  const app = useAppContext();
  const query = useSignal('');
  const transcriptHits = useSignal<TranscriptSearchHit[]>([]);
  const searchText = query.value.trim();

  useEffect(() => {
    if (searchText.length < MIN_SEARCH_LENGTH) {
      transcriptHits.value = [];

      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchTranscripts(searchText)
        .then((hits) => {
          if (!cancelled) {
            transcriptHits.value = hits;
          }
        })
        .catch(() => {
          if (!cancelled) {
            transcriptHits.value = [];
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchText]);

  const deleteTarget = useSignal<Recording | null>(null);
  const importing = useSignal(false);
  const importError = useSignal<string | null>(null);
  const renameId = useSignal<string | null>(null);
  const renameDraft = useSignal('');
  const { recording: actions } = app.actions;
  const snapshot = app.data.snapshot.value;
  const summaryEnabled = snapshot.settings.summaryEnabled;
  const busy = app.status.loading.value;

  const organization = useOrganization();
  const folderFilter = useSignal('');
  const tagFilter = useSignal('');

  const row = (recording: Recording) => {
    const filing = filingOf(organization.data, recording.id);

    return {
      folderName: filing.folderName,
      tags: filing.tags,
      visibleTags: filing.tags.slice(0, MAX_ROW_TAGS),
      hiddenTagCount: Math.max(0, filing.tags.length - MAX_ROW_TAGS),
      id: recording.id,
      isActive: recording.id === activeId,
      title: recording.title,
      dateLabel: formatDay(recording.startedAt),
      timeLabel: formatTime(recording.startedAt),
      meta: recordingMeta(recording),
      status: recordingRowStatus(recording),
      durationLabel:
        recording.durationSeconds === null ? '—' : formatClock(recording.durationSeconds),
      onOpen: () => app.navigation.navigateTo(recordingPath(recording.id)),
      isRenaming: renameId.value === recording.id,
      renameValue: renameDraft.value,
      onRenameInput: (event: JSX.TargetedEvent<HTMLInputElement>) => {
        renameDraft.value = event.currentTarget.value;
      },
      onRenameKeyDown: (event: JSX.TargetedKeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape') {
          renameId.value = null;
        }
      },
      onRenameSubmit: async (event: JSX.TargetedEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (await actions.renameTitleTo(recording, renameDraft.value)) {
          renameId.value = null;
        }
      },
      menuItems: [
        {
          label: 'Rename',
          onSelect: () => {
            renameDraft.value = recording.title;
            renameId.value = recording.id;
          }
        },
        {
          label: 'Open folder',
          onSelect: () => {
            void actions.openPath(recording.artifactDirectory);
          }
        },
        {
          label: 'Retry jobs',
          disabled: busy || !canRetryRecording(recording),
          onSelect: () => {
            void actions.retry(recording);
          }
        },
        {
          label: 'Re-run summary',
          disabled: busy || !summaryEnabled || !canRerunSummary(recording),
          onSelect: () => {
            void actions.rerunSummary(recording);
          }
        },
        ...organization.data.folders
          .filter((folder) => folder.id !== filing.folderId)
          .map((folder) => ({
            label: `Move to ${folder.name}`,
            onSelect: () => {
              void organization.run(() => setRecordingFolder(recording.id, folder.id));
            }
          })),
        ...(filing.folderId === null
          ? []
          : [
              {
                label: 'Remove from folder',
                onSelect: () => {
                  void organization.run(() => setRecordingFolder(recording.id, null));
                }
              }
            ]),
        {
          label: 'Delete',
          danger: true,
          onSelect: () => {
            deleteTarget.value = recording;
          }
        }
      ]
    };
  };

  const all = snapshot.recordings;
  const visible = filterByOrganization(filterRecordings(all, query.value), organization.data, {
    folder: folderFilter.value,
    tag: tagFilter.value
  });
  const unfiled = unfiledCount(organization.data, all);
  const folderOptions = [
    { value: ALL_FILTER, label: 'All folders' },
    ...organization.data.folders.map((folder) => ({
      value: folder.id,
      label: `${folder.name} (${folder.recordingCount})`
    })),
    ...(organization.data.folders.length > 0 && unfiled > 0
      ? [{ value: UNFILED, label: `Unfiled (${unfiled})` }]
      : [])
  ];
  const tagOptions = [
    { value: ALL_FILTER, label: 'All tags' },
    ...tagCounts(organization.data).map((item) => ({
      value: item.tag,
      label: `#${item.tag} (${item.count})`
    }))
  ];
  const selectedTag =
    tagOptions.find((option) => option.value.toLowerCase() === tagFilter.value.toLowerCase())
      ?.value ?? ALL_FILTER;
  const filterSelect = (
    filter: Signal<string>,
    options: typeof folderOptions,
    current: string
  ) => ({
    options,
    value: current,
    active: current !== ALL_FILTER,
    onChange: (value: string) => {
      filter.value = value === ALL_FILTER ? '' : value;
    }
  });
  const folderSelect = filterSelect(
    folderFilter,
    folderOptions,
    folderOptions.some((option) => option.value === folderFilter.value) && folderFilter.value !== ''
      ? folderFilter.value
      : ALL_FILTER
  );
  const tagSelect = filterSelect(tagFilter, tagOptions, selectedTag);
  const processing =
    all.find((recording) => recordingRowStatus(recording) === 'processing') ?? null;
  const count = all.length;
  const hitGroups = new Map<string, TranscriptSearchHit[]>();

  for (const hit of searchText.length < MIN_SEARCH_LENGTH ? [] : transcriptHits.value) {
    hitGroups.set(hit.recordingId, [...(hitGroups.get(hit.recordingId) ?? []), hit]);
  }

  return {
    data: {
      query: query.value,
      count,
      folderSelect,
      tagSelect,
      hasFilters: folderOptions.length > 1 || tagOptions.length > 1,
      filtersActive: folderFilter.value !== '' || tagFilter.value !== '',
      transcriptMatches: [...hitGroups.entries()].map(([recordingId, hits]) => ({
        recordingId,
        title: hits[0].title,
        onOpen: () => app.navigation.navigateTo(recordingPath(recordingId)),
        lines: hits.map((hit) => ({
          key: `${hit.startSeconds}-${hit.snippet}`,
          onOpen: () => {
            seekStore.pending.value = { recordingId, seconds: hit.startSeconds };
            app.navigation.navigateTo(recordingPath(recordingId));
          },
          timeLabel: formatClock(hit.startSeconds),
          speaker: hit.speaker,
          parts: splitSnippet(hit.snippet)
        }))
      })),
      groups: groupRecordingsByDay(visible, Date.now()).map((group) => ({
        label: group.label,
        rows: group.recordings.map(row)
      })),
      nowProcessing:
        processing === null
          ? null
          : {
              id: processing.id,
              title: processing.title,
              progress: recordingProgress(processing),
              message: recordingPipelineStatus(processing).message,
              stages: processing.stages.map((stage) => ({
                id: stage.id,
                label: stage.label,
                tone: statusInfo(stage.status).tone
              })),
              onOpen: () => app.navigation.navigateTo(recordingPath(processing.id))
            },
      deleteTitle: deleteTarget.value?.title ?? null,
      importError: importError.value
    },
    status: {
      isEmpty: count === 0,
      noResults: count > 0 && visible.length === 0 && hitGroups.size === 0,
      busy,
      hotkey: app.data.displayHotkey(snapshot.settings.hotkey),
      toggleHotkey: app.data.displayHotkey('CommandOrControl+B'),
      isRecording: app.status.isRecording.value,
      importing: importing.value
    },
    actions: {
      onSearchInput: (event: JSX.TargetedEvent<HTMLInputElement>) => {
        query.value = event.currentTarget.value;
      },
      onCollapse: () => setLibraryCollapsed(true),
      onClearFilters: () => {
        folderFilter.value = '';
        tagFilter.value = '';
      },
      onRecord: app.actions.startRecording,
      onImport: async () => {
        const picked = await open({
          multiple: false,
          filters: [{ name: 'Audio and video', extensions: IMPORT_EXTENSIONS }]
        });

        if (typeof picked !== 'string') {
          return;
        }

        importing.value = true;
        importError.value = null;

        try {
          app.navigation.navigateTo(recordingPath(await importAudioFile(picked)));
        } catch (error) {
          importError.value = errorMessage(error, 'Unable to import this file');
        } finally {
          importing.value = false;
        }
      },
      onCancelDelete: () => {
        deleteTarget.value = null;
      },
      onConfirmDelete: async () => {
        const target = deleteTarget.value;

        deleteTarget.value = null;

        if (target !== null) {
          await actions.removeConfirmed(target);

          if (target.id === activeId) {
            app.navigation.navigateTo(LIBRARY_PATH);
          }
        }
      }
    }
  };
};

export type LibraryModel = ReturnType<typeof useLibrary>;
