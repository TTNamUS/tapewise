import { clsx } from 'clsx';
import type { ComponentChildren, JSX } from 'preact';
import type { WorkspaceRail } from '../hooks/useWorkspace.hook';
import { LibraryRail } from './LibraryRail.view';

interface WorkspaceViewProps {
  collapsed: boolean;
  detail: ComponentChildren;
  list: ComponentChildren;
  onExpand: () => void;
  rail: WorkspaceRail;
  toggleHotkey: string;
}

const SLIDE =
  'overflow-hidden transition-[width,opacity] duration-200 ease-out motion-reduce:transition-none';

/**
 * Both the list and the rail stay mounted and only change width, so the detail pane
 * resizes smoothly and the list keeps its search and filters while hidden.
 */
export const WorkspaceView = ({
  collapsed,
  detail,
  list,
  onExpand,
  rail,
  toggleHotkey
}: WorkspaceViewProps): JSX.Element => (
  <div class='flex h-full min-h-0'>
    <div
      aria-hidden={collapsed}
      class={clsx(SLIDE, 'h-full shrink-0', collapsed ? 'w-0 opacity-0' : 'w-[320px] opacity-100')}
      inert={collapsed}
    >
      {list}
    </div>
    <div
      aria-hidden={!collapsed}
      class={clsx(SLIDE, 'h-full shrink-0', collapsed ? 'w-11 opacity-100' : 'w-0 opacity-0')}
      inert={!collapsed}
    >
      <LibraryRail hotkey={toggleHotkey} onExpand={onExpand} rail={rail} />
    </div>
    <div class='h-full min-w-0 flex-1'>{detail}</div>
  </div>
);
