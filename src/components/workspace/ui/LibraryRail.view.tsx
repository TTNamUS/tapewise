import { IconFolder, IconHash, IconLayoutSidebarLeftExpand } from '@tabler/icons-react';
import { clsx } from 'clsx';
import type { JSX } from 'preact';
import { Button } from '../../shared/ui/Button.view';
import { Menu } from '../../shared/ui/Menu.view';
import type { WorkspaceRail } from '../hooks/useWorkspace.hook';

interface LibraryRailProps {
  hotkey: string;
  onExpand: () => void;
  rail: WorkspaceRail;
}

const ACTIVE_CLASS = 'bg-accent-soft text-accent hover:bg-accent-soft hover:text-accent';

export const LibraryRail = ({ hotkey, onExpand, rail }: LibraryRailProps): JSX.Element => (
  <div class='flex h-full w-11 shrink-0 flex-col items-center gap-1 border-line border-r bg-canvas py-3'>
    <Button
      aria-label='Show the library'
      onClick={onExpand}
      size='icon'
      title={`Show the library (${hotkey})`}
      variant='ghost'
    >
      <IconLayoutSidebarLeftExpand aria-hidden='true' size={17} stroke={1.75} />
    </Button>
    {rail.folder.available ? (
      <Menu
        align='start'
        ariaLabel='Filter by folder'
        class={clsx(rail.folder.active && ACTIVE_CLASS)}
        icon={<IconFolder aria-hidden='true' size={17} stroke={1.75} />}
        items={rail.folder.items}
        large
        side='right'
      />
    ) : null}
    {rail.tag.available ? (
      <Menu
        align='start'
        ariaLabel='Filter by tag'
        class={clsx(rail.tag.active && ACTIVE_CLASS)}
        icon={<IconHash aria-hidden='true' size={17} stroke={1.75} />}
        items={rail.tag.items}
        large
        side='right'
      />
    ) : null}
  </div>
);
