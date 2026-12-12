import { useSignal } from '@preact/signals';
import {
  IconActivity,
  IconBooks,
  IconFileText,
  IconLayoutSidebarLeftCollapse,
  IconMoon,
  IconPlayerRecord,
  IconPlayerStop,
  IconQuote,
  IconSettings,
  IconSparkles,
  IconSun
} from '@tabler/icons-react';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { searchTranscripts } from '../../../services/desktop/recording-content.service';
import { libraryPaneStore } from '../../../stores/library-pane.store';
import { paletteStore } from '../../../stores/palette.store';
import { seekStore } from '../../../stores/seek.store';
import type { TranscriptSearchHit } from '../../../types/desktop';
import { formatClock } from '../../../utils/format';
import { toggleLibraryCollapsed } from '../../../utils/library-pane';
import {
  ACTIVITY_PATH,
  ASK_PATH,
  LIBRARY_PATH,
  recordingPath,
  settingsPath
} from '../../../utils/routes';
import { useAppContext } from '../../app-shell/context/AppContext';
import { splitSnippet } from '../../library/hooks/library.helpers';
import { useTheme } from '../../shared/hooks/useTheme.hook';
import { type Grouped, matchesQuery, nextIndex, nonEmptyGroups } from './palette.helpers';

const SEARCH_DEBOUNCE_MS = 250;
const MIN_SEARCH_LENGTH = 2;
const RECENT_COUNT = 5;
const RECORDING_LIMIT = 6;
const TRANSCRIPT_LIMIT = 5;

interface Command {
  title: string;
  subtitle: string;
  icon: typeof IconBooks;
  run: () => void;
}

const plainSnippet = (snippet: string): string =>
  splitSnippet(snippet)
    .map((part) => part.text)
    .join('');

export const useCommandPalette = () => {
  const app = useAppContext();
  const theme = useTheme();
  const query = useSignal('');
  const active = useSignal(0);
  const hits = useSignal<TranscriptSearchHit[]>([]);
  const isOpen = paletteStore.open.value;
  const { navigateTo } = app.navigation;
  const isRecording = app.status.isRecording.value;
  const text = query.value.trim();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        paletteStore.open.value = !paletteStore.open.value;
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (isOpen) {
      query.value = '';
      active.value = 0;
      hits.value = [];
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || text.length < MIN_SEARCH_LENGTH) {
      hits.value = [];

      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchTranscripts(text)
        .then((found) => {
          if (!cancelled) {
            hits.value = found.slice(0, TRANSCRIPT_LIMIT);
          }
        })
        .catch(() => {
          if (!cancelled) {
            hits.value = [];
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, text]);

  useEffect(() => {
    document.querySelector('[data-palette-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active.value, isOpen, text, hits.value]);

  const close = () => {
    paletteStore.open.value = false;
  };

  const go = (path: string) => () => navigateTo(path);

  const commands: Command[] = [
    isRecording
      ? {
          title: 'Stop recording',
          subtitle: 'Finish and process the current recording',
          icon: IconPlayerStop,
          run: () => void app.actions.stopRecording()
        }
      : {
          title: 'Start recording',
          subtitle: 'Capture the microphone and system audio',
          icon: IconPlayerRecord,
          run: () => void app.actions.startRecording()
        },
    { title: 'Go to Library', subtitle: 'Recordings', icon: IconBooks, run: go(LIBRARY_PATH) },
    {
      title: libraryPaneStore.collapsed.value ? 'Show library sidebar' : 'Hide library sidebar',
      subtitle: 'Toggle the recordings list',
      icon: IconLayoutSidebarLeftCollapse,
      run: toggleLibraryCollapsed
    },
    {
      title: 'Go to Ask',
      subtitle: 'Chat with your recordings',
      icon: IconSparkles,
      run: go(ASK_PATH)
    },
    {
      title: 'Go to Activity',
      subtitle: 'Processing jobs',
      icon: IconActivity,
      run: go(ACTIVITY_PATH)
    },
    { title: 'Open Settings', subtitle: 'General', icon: IconSettings, run: go(settingsPath()) },
    {
      title: 'Settings: AI provider',
      subtitle: 'Summaries, Ask and clean-up',
      icon: IconSettings,
      run: go(settingsPath('ai'))
    },
    {
      title: 'Settings: Transcription',
      subtitle: 'Off, local or cloud',
      icon: IconSettings,
      run: go(settingsPath('transcription'))
    },
    {
      title: 'Settings: Recording',
      subtitle: 'Devices, hotkey, overlay',
      icon: IconSettings,
      run: go(settingsPath('recording'))
    },
    {
      title: theme.resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      subtitle: 'Appearance',
      icon: theme.resolved === 'dark' ? IconSun : IconMoon,
      run: theme.toggle
    }
  ];

  const recordings = app.data.snapshot.value.recordings
    .filter((item) => item.status !== 'recording')
    .sort((a, b) => Number(b.startedAt) - Number(a.startedAt));
  const recordingEntries = (
    text === ''
      ? recordings.slice(0, RECENT_COUNT)
      : recordings.filter((item) => matchesQuery(item.title, text))
  )
    .slice(0, RECORDING_LIMIT)
    .map((recording) => ({
      title: recording.title,
      subtitle: recording.status === 'complete' ? 'Recording' : 'Recording · processing',
      icon: IconFileText,
      run: () => navigateTo(recordingPath(recording.id))
    }));

  const transcriptEntries = hits.value.map((hit) => ({
    title: plainSnippet(hit.snippet),
    subtitle: `${hit.title} · ${formatClock(hit.startSeconds)}`,
    icon: IconQuote,
    run: () => {
      seekStore.pending.value = { recordingId: hit.recordingId, seconds: hit.startSeconds };
      navigateTo(recordingPath(hit.recordingId));
    }
  }));

  const matchedCommands = commands.filter(
    (command) => text === '' || matchesQuery(`${command.title} ${command.subtitle}`, text)
  );

  const groups: Grouped<Command>[] = nonEmptyGroups([
    { label: text === '' ? 'Recent recordings' : 'Recordings', items: recordingEntries },
    { label: 'In transcripts', items: transcriptEntries },
    { label: 'Commands', items: text === '' ? matchedCommands.slice(0, 6) : matchedCommands }
  ]);
  const flat = groups.flatMap((group) => group.items);
  const selected = Math.min(active.value, Math.max(flat.length - 1, 0));

  const choose = (command: Command | undefined) => {
    if (command === undefined) {
      return;
    }

    close();
    command.run();
  };

  let offset = 0;
  const view = groups.map((group) => {
    const start = offset;

    offset += group.items.length;

    return {
      label: group.label,
      entries: group.items.map((item, index) => ({
        id: `${group.label}-${index}-${item.title}`,
        title: item.title,
        subtitle: item.subtitle,
        icon: item.icon,
        isActive: start + index === selected,
        onHover: () => {
          active.value = start + index;
        },
        onSelect: () => choose(item)
      }))
    };
  });

  return {
    data: { query: query.value, groups: view, hasResults: flat.length > 0 },
    status: { open: isOpen },
    actions: {
      onOpenChange: (next: boolean) => {
        paletteStore.open.value = next;
      },
      onInput: (event: JSX.TargetedEvent<HTMLInputElement>) => {
        query.value = event.currentTarget.value;
        active.value = 0;
      },
      onKeyDown: (event: JSX.TargetedKeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          active.value = nextIndex(selected, event.key === 'ArrowDown' ? 1 : -1, flat.length);
        }

        if (event.key === 'Enter') {
          event.preventDefault();
          choose(flat[selected]);
        }
      }
    }
  };
};

export type CommandPaletteModel = ReturnType<typeof useCommandPalette>;
