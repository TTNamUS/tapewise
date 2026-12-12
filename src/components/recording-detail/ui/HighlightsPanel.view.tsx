import { IconBookmark, IconDownload, IconPencil, IconTrash } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Input } from '../../shared/ui/Input.view';
import { SectionTitle } from '../../shared/ui/SectionTitle.view';
import type { RecordingDetailModel } from '../hooks/useRecordingDetail.hook';

interface HighlightsPanelProps {
  detail: RecordingDetailModel;
}

export const HighlightsPanel = ({ detail }: HighlightsPanelProps): JSX.Element => {
  const { actions, data, status } = detail.highlights;

  return (
    <section class='flex flex-col gap-3'>
      <div class='flex items-center justify-between gap-2'>
        <SectionTitle>Highlights</SectionTitle>
        {status.audioAvailable ? (
          <Button onClick={actions.onAddHere} size='sm' variant='ghost'>
            <IconBookmark aria-hidden='true' size={14} stroke={1.75} />
            Add here
          </Button>
        ) : null}
      </div>
      {data.items.length === 0 ? (
        <p class='text-[13px] text-ink-3'>
          Press {detail.data.highlightHotkey} while recording to mark a moment, or play the audio
          and add one here.
        </p>
      ) : (
        <ul class='flex flex-col gap-1'>
          {data.items.map((item) => (
            <li class='flex flex-col gap-1 rounded-md px-1 py-1 hover:bg-canvas-2' key={item.id}>
              <div class='flex items-center gap-2'>
                <button
                  class='focus-ring shrink-0 rounded-md px-1 font-mono text-[12px] text-ink-2 tabular-nums hover:text-accent'
                  onClick={item.onSeek}
                  title='Play from here'
                  type='button'
                >
                  {item.timeLabel}
                </button>
                {item.draft === null ? (
                  <span class='min-w-0 flex-1 truncate text-[13px]'>
                    {item.note === '' ? <span class='text-ink-3'>No note</span> : item.note}
                  </span>
                ) : (
                  <form class='min-w-0 flex-1' onSubmit={actions.onNoteSubmit}>
                    <Input
                      aria-label='Highlight note'
                      autofocus
                      class='h-7 w-full text-[13px]'
                      onInput={actions.onNoteInput}
                      onKeyDown={actions.onNoteKeyDown}
                      placeholder='What happened here?'
                      value={item.draft}
                    />
                  </form>
                )}
                <Button aria-label='Edit note' onClick={item.onEdit} size='iconSm' variant='ghost'>
                  <IconPencil aria-hidden='true' size={14} stroke={1.75} />
                </Button>
                {item.onSaveClip === null ? null : (
                  <Button
                    aria-label='Save audio clip'
                    onClick={item.onSaveClip}
                    size='iconSm'
                    title='Save a clip (choose the range)'
                    variant='ghost'
                  >
                    <IconDownload aria-hidden='true' size={14} stroke={1.75} />
                  </Button>
                )}
                <Button
                  aria-label='Delete highlight'
                  onClick={item.onDelete}
                  size='iconSm'
                  variant='ghost'
                >
                  <IconTrash aria-hidden='true' size={14} stroke={1.75} />
                </Button>
              </div>
              {item.clipRange === null ? null : (
                <form
                  class='flex flex-wrap items-center gap-2 pl-8'
                  onSubmit={actions.onClipSubmit}
                >
                  <Input
                    aria-label='Clip start'
                    autofocus
                    class='h-7 w-24 font-mono text-[12px] tabular-nums'
                    onInput={actions.onClipStartInput}
                    value={item.clipRange.startText}
                  />
                  <span class='text-[12px] text-ink-3'>to</span>
                  <Input
                    aria-label='Clip end'
                    class='h-7 w-24 font-mono text-[12px] tabular-nums'
                    onInput={actions.onClipEndInput}
                    value={item.clipRange.endText}
                  />
                  <Button size='sm' type='submit' variant='outline'>
                    Save clip
                  </Button>
                  <Button onClick={actions.onCancelClipEditor} size='sm' variant='ghost'>
                    Cancel
                  </Button>
                  {item.clipRange.error === null ? null : (
                    <span class='text-[12px] text-rec'>{item.clipRange.error}</span>
                  )}
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
