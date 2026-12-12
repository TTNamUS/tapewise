import { useSignal } from '@preact/signals';
import { save } from '@tauri-apps/plugin-dialog';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import {
  addHighlight,
  deleteHighlight,
  exportAudioClip,
  listHighlights,
  updateHighlightNote
} from '../../../services/desktop/highlights.service';
import type { Highlight } from '../../../types/desktop';
import {
  type ClipRange,
  clipFileName,
  clipRangeAround,
  parseClockInput
} from '../../../utils/clips';
import { formatClock } from '../../../utils/format';
import { errorMessage } from '../../app-shell/hooks/appRuntime.helpers';

interface HighlightsInput {
  recordingId: string;
  title: string;
  audioAvailable: boolean;
  currentTime: number;
  duration: number;
  /** Changes when the recording's content changes (e.g. a capture just finished). */
  refreshKey: string | null;
  onSeek: (seconds: number) => void;
  announce: (ok: boolean, text: string) => void;
}

export const useRecordingHighlights = ({
  announce,
  audioAvailable,
  currentTime,
  duration,
  onSeek,
  recordingId,
  refreshKey,
  title
}: HighlightsInput) => {
  const items = useSignal<Highlight[]>([]);
  const editing = useSignal<{ id: number; draft: string } | null>(null);
  const clipEditor = useSignal<{
    id: number;
    startText: string;
    endText: string;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    listHighlights(recordingId)
      .then((next) => {
        if (!cancelled) {
          items.value = next;
        }
      })
      .catch(() => {
        if (!cancelled) {
          items.value = [];
        }
      });

    return () => {
      cancelled = true;
    };
  }, [recordingId, refreshKey]);

  const run = async (task: () => Promise<Highlight[]>, failure: string): Promise<boolean> => {
    try {
      items.value = await task();

      return true;
    } catch (error) {
      announce(false, errorMessage(error, failure));

      return false;
    }
  };

  const saveClip = async (highlight: Highlight, range: ClipRange) => {
    try {
      const path = await save({
        defaultPath: clipFileName(title, highlight.seconds),
        filters: [{ name: 'WAV audio', extensions: ['wav'] }]
      });

      if (path === null) {
        return;
      }

      const length = await exportAudioClip(recordingId, range.start, range.end, path);

      announce(true, `Saved a ${formatClock(length)} clip`);
    } catch (error) {
      announce(false, errorMessage(error, 'Unable to save the clip'));
    }
  };

  return {
    data: {
      items: items.value.map((highlight) => ({
        id: highlight.id,
        seconds: highlight.seconds,
        timeLabel: formatClock(highlight.seconds),
        note: highlight.note,
        draft: editing.value?.id === highlight.id ? editing.value.draft : null,
        clipRange:
          clipEditor.value?.id === highlight.id
            ? {
                startText: clipEditor.value.startText,
                endText: clipEditor.value.endText,
                error: clipEditor.value.error
              }
            : null,
        onSeek: () => onSeek(highlight.seconds),
        onEdit: () => {
          editing.value = { id: highlight.id, draft: highlight.note };
        },
        onDelete: () => {
          void run(() => deleteHighlight(recordingId, highlight.id), 'Unable to delete');
        },
        onSaveClip: audioAvailable
          ? () => {
              const range = clipRangeAround(highlight.seconds, duration > 0 ? duration : null);

              clipEditor.value = {
                id: highlight.id,
                startText: formatClock(range.start),
                endText: formatClock(range.end),
                error: null
              };
            }
          : null
      }))
    },
    status: { audioAvailable },
    actions: {
      onAddHere: () => {
        void run(() => addHighlight(recordingId, currentTime), 'Unable to add the highlight');
      },
      onNoteInput: (event: JSX.TargetedEvent<HTMLInputElement>) => {
        if (editing.value !== null) {
          editing.value = { ...editing.value, draft: event.currentTarget.value };
        }
      },
      onNoteKeyDown: (event: JSX.TargetedKeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape') {
          editing.value = null;
        }
      },
      onNoteSubmit: async (event: JSX.TargetedEvent<HTMLFormElement>) => {
        event.preventDefault();

        const current = editing.value;

        if (
          current !== null &&
          (await run(
            () => updateHighlightNote(recordingId, current.id, current.draft),
            'Unable to save the note'
          ))
        ) {
          editing.value = null;
        }
      },
      onClipStartInput: (event: JSX.TargetedEvent<HTMLInputElement>) => {
        if (clipEditor.value !== null) {
          clipEditor.value = { ...clipEditor.value, startText: event.currentTarget.value };
        }
      },
      onClipEndInput: (event: JSX.TargetedEvent<HTMLInputElement>) => {
        if (clipEditor.value !== null) {
          clipEditor.value = { ...clipEditor.value, endText: event.currentTarget.value };
        }
      },
      onCancelClipEditor: () => {
        clipEditor.value = null;
      },
      onClipSubmit: async (event: JSX.TargetedEvent<HTMLFormElement>) => {
        event.preventDefault();

        const current = clipEditor.value;

        if (current === null) {
          return;
        }

        const start = parseClockInput(current.startText);
        const end = parseClockInput(current.endText);

        if (start === null || end === null || start >= end) {
          clipEditor.value = {
            ...current,
            error: 'Use times like 1:05 where the start is before the end.'
          };

          return;
        }

        const range = { start, end: duration > 0 ? Math.min(end, duration) : end };
        const highlight = items.value.find((item) => item.id === current.id);

        clipEditor.value = null;

        if (highlight !== undefined) {
          await saveClip(highlight, range);
        }
      }
    }
  };
};

export type RecordingHighlightsModel = ReturnType<typeof useRecordingHighlights>;
