import { IconBookmark, IconMicrophone, IconMicrophoneOff } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Kbd } from '../../shared/ui/Kbd.view';

interface RecordControlProps {
  data: {
    elapsedLabel: string;
    hotkey: string;
    highlightHotkey: string;
    markedLabel: string | null;
    micMuted: boolean;
  };
  status: { isRecording: boolean; loading: boolean };
  actions: {
    onStart: () => void;
    onStop: () => void;
    onMark: () => void;
    onToggleMicrophone: () => void;
  };
}

export const RecordControl = ({ data, status, actions }: RecordControlProps): JSX.Element =>
  status.isRecording ? (
    <div class='flex h-9 items-center gap-2 rounded-lg border border-rec/30 bg-rec-soft pr-1 pl-3'>
      <span class='rec-dot h-2 w-2 rounded-full bg-rec' />
      <span class='font-mono text-[13px] tabular-nums'>{data.elapsedLabel}</span>
      <Button
        class={data.micMuted ? 'text-rec' : ''}
        onClick={actions.onToggleMicrophone}
        size='iconSm'
        title={data.micMuted ? 'Unmute microphone' : 'Mute microphone'}
        variant='ghost'
      >
        {data.micMuted ? (
          <IconMicrophoneOff aria-hidden='true' size={15} stroke={1.75} />
        ) : (
          <IconMicrophone aria-hidden='true' size={15} stroke={1.75} />
        )}
      </Button>
      <Button
        onClick={actions.onMark}
        size='sm'
        title={`Mark this moment (${data.highlightHotkey})`}
        variant='ghost'
      >
        <IconBookmark aria-hidden='true' size={15} stroke={1.75} />
        {data.markedLabel ?? 'Mark'}
      </Button>
      <Button disabled={status.loading} onClick={actions.onStop} size='sm' variant='rec'>
        <span class='h-2 w-2 rounded-xs bg-on-rec' />
        Stop
      </Button>
    </div>
  ) : (
    <Button disabled={status.loading} onClick={actions.onStart} variant='primary'>
      <span class='h-2 w-2 rounded-full bg-on-accent' />
      Record
      <Kbd class='border-on-accent/30 bg-transparent text-on-accent'>{data.hotkey}</Kbd>
    </Button>
  );
