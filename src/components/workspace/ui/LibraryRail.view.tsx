import { IconLayoutSidebarLeftExpand } from '@tabler/icons-react';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';

interface LibraryRailProps {
  hotkey: string;
  onExpand: () => void;
}

export const LibraryRail = ({ hotkey, onExpand }: LibraryRailProps): JSX.Element => (
  <div class='flex h-full w-11 shrink-0 flex-col items-center border-line border-r bg-canvas py-3'>
    <Button
      aria-label='Show the library'
      onClick={onExpand}
      size='icon'
      title={`Show the library (${hotkey})`}
      variant='ghost'
    >
      <IconLayoutSidebarLeftExpand aria-hidden='true' size={17} stroke={1.75} />
    </Button>
  </div>
);
