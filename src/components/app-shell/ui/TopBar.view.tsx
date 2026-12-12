import { IconMoon, IconSearch, IconSun } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { AppLogo } from '../../shared/ui/AppLogo.view';
import { Button } from '../../shared/ui/Button.view';
import { Kbd } from '../../shared/ui/Kbd.view';
import type { ShellModel } from '../hooks/useShell.hook';
import { RecordControl } from './RecordControl.view';
import { WorkerPill } from './WorkerPill.view';

interface TopBarProps {
  shell: ShellModel;
}

export const TopBar = ({ shell }: TopBarProps): JSX.Element => (
  <header class='flex h-12 shrink-0 items-center gap-4 border-line border-b bg-canvas px-3'>
    <div class='flex w-40 shrink-0 items-center gap-2.5 px-1'>
      <AppLogo class='h-7 w-7' />
      <span class='font-semibold text-[15px] tracking-tight'>Tapewise</span>
    </div>

    <button
      aria-label='Search recordings and run commands'
      class='focus-ring mx-auto flex h-8 w-full max-w-md items-center gap-2 rounded-md border border-line bg-canvas-2 px-3 text-left text-[13px] text-ink-3 transition-colors duration-fast hover:border-line-2 hover:bg-canvas-3'
      onClick={shell.actions.openPalette}
      type='button'
    >
      <IconSearch aria-hidden='true' size={15} stroke={1.75} />
      <span class='flex-1 truncate'>Search recordings, transcripts, commands…</span>
      <Kbd>{shell.data.paletteHotkey}</Kbd>
    </button>

    <div class='flex shrink-0 items-center gap-2'>
      <WorkerPill
        actions={{ onSelect: shell.actions.openSystemSettings }}
        data={shell.data.worker}
      />
      <RecordControl
        actions={{
          onStart: shell.actions.startRecording,
          onStop: shell.actions.stopRecording,
          onMark: shell.actions.markMoment,
          onToggleMicrophone: shell.actions.toggleMicrophone
        }}
        data={{
          elapsedLabel: shell.data.elapsedLabel,
          hotkey: shell.data.hotkey,
          highlightHotkey: shell.data.highlightHotkey,
          markedLabel: shell.data.markedLabel,
          micMuted: shell.data.micMuted
        }}
        status={{ isRecording: shell.status.isRecording, loading: shell.status.loading }}
      />
      <Button
        aria-label='Toggle theme'
        onClick={shell.actions.toggleTheme}
        size='icon'
        variant='ghost'
      >
        {shell.data.themeIsDark ? (
          <IconSun aria-hidden='true' size={17} stroke={1.75} />
        ) : (
          <IconMoon aria-hidden='true' size={17} stroke={1.75} />
        )}
      </Button>
    </div>
  </header>
);
