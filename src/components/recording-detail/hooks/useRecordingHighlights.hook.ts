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
import { clipFileName, clipRangeAround } from '../../../utils/clips';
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

  const saveClip = async (highlight: Highlight) => {
    const range = clipRangeAround(highlight.seconds, duration > 0 ? duration : null);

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
        onSeek: () => onSeek(highlight.seconds),
        onEdit: () => {
          editing.value = { id: highlight.id, draft: highlight.note };
        },
        onDelete: () => {
          void run(() => deleteHighlight(recordingId, highlight.id), 'Unable to delete');
        },
        onSaveClip: audioAvailable
          ? () => {
              void saveClip(highlight);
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
      }
    }
  };
};

export type RecordingHighlightsModel = ReturnType<typeof useRecordingHighlights>;
