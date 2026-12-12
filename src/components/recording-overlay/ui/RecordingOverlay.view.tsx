import { IconEyeOff, IconMicrophone, IconMicrophoneOff } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import type { useRecordingOverlay } from '../hooks/useRecordingOverlay.hook';

interface RecordingOverlayViewProps {
  overlay: ReturnType<typeof useRecordingOverlay>;
}

export const RecordingOverlayView = ({ overlay }: RecordingOverlayViewProps): JSX.Element => (
  <main class='overlay-root flex h-screen items-center bg-transparent p-2 text-ink'>
    {overlay.status.displayMode.value === 'none' ? null : overlay.status.displayMode.value ===
      'minimal' ? (
      <div class='flex h-full w-full items-center justify-center gap-2 rounded-full border border-line bg-canvas shadow-float'>
        <span class='rec-dot h-2.5 w-2.5 rounded-full bg-rec' />
        <span class='font-mono text-sm tabular-nums'>{overlay.data.elapsedLabel}</span>
        <Button
          class={overlay.data.micMuted ? 'text-rec' : ''}
          onClick={overlay.actions.toggleMicrophone}
          size='iconSm'
          title={overlay.data.micMuted ? 'Unmute microphone' : 'Mute microphone'}
          variant='ghost'
        >
          {overlay.data.micMuted ? (
            <IconMicrophoneOff aria-hidden='true' size={14} stroke={1.75} />
          ) : (
            <IconMicrophone aria-hidden='true' size={14} stroke={1.75} />
          )}
        </Button>
      </div>
    ) : (
      <div class='flex h-full w-full items-center justify-between gap-3 overflow-hidden rounded-full border border-line bg-canvas pr-2 pl-4 shadow-float'>
        <span class='flex min-w-0 items-center gap-2.5'>
          <span class='rec-dot h-2.5 w-2.5 shrink-0 rounded-full bg-rec' />
          <span class='font-mono text-sm tabular-nums'>{overlay.data.elapsedLabel}</span>
          <span class='truncate text-[12px] text-ink-3'>
            {overlay.status.stopping.value
              ? 'Stopping…'
              : (overlay.data.markedLabel ?? 'Recording')}
          </span>
        </span>
        <span class='flex shrink-0 items-center gap-1'>
          <Button
            aria-label={overlay.data.micMuted ? 'Unmute microphone' : 'Mute microphone'}
            class={overlay.data.micMuted ? 'text-rec' : ''}
            onClick={overlay.actions.toggleMicrophone}
            size='iconSm'
            title={overlay.data.micMuted ? 'Unmute microphone' : 'Mute microphone'}
            variant='ghost'
          >
            {overlay.data.micMuted ? <IconMicrophoneOff size={16} /> : <IconMicrophone size={16} />}
          </Button>
          <Button
            aria-label='Hide recording bar'
            onClick={overlay.actions.hideOverlay}
            size='iconSm'
            title='Hide recording bar'
            variant='ghost'
          >
            <IconEyeOff size={16} />
          </Button>
          <Button
            disabled={overlay.status.stopping.value}
            onClick={overlay.actions.stopRecording}
            size='sm'
            variant='rec'
          >
            Stop
          </Button>
        </span>
      </div>
    )}
  </main>
);
