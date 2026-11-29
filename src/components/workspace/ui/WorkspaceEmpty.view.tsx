import { IconFileText } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Kbd } from '../../shared/ui/Kbd.view';

interface WorkspaceEmptyViewProps {
  paletteHotkey: string;
}

export const WorkspaceEmptyView = ({ paletteHotkey }: WorkspaceEmptyViewProps): JSX.Element => (
  <div class='flex h-full flex-col items-center justify-center gap-3 p-8 text-center'>
    <div class='flex h-12 w-12 items-center justify-center rounded-full bg-canvas-3 text-ink-2'>
      <IconFileText aria-hidden='true' size={22} stroke={1.75} />
    </div>
    <div class='flex max-w-xs flex-col gap-1'>
      <h2 class='font-semibold text-[15px]'>Pick a recording</h2>
      <p class='text-[13px] text-ink-2'>
        Read its transcript, summary and chat here. Jump anywhere with <Kbd>{paletteHotkey}</Kbd>.
      </p>
    </div>
  </div>
);
