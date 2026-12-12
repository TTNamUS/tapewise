import type { ComponentChildren, JSX } from 'preact';
import { LibraryRail } from './LibraryRail.view';

interface WorkspaceViewProps {
  collapsed: boolean;
  detail: ComponentChildren;
  list: ComponentChildren;
  onExpand: () => void;
  toggleHotkey: string;
}

/** The list stays mounted while collapsed so its search and filters are kept. */
export const WorkspaceView = ({
  collapsed,
  detail,
  list,
  onExpand,
  toggleHotkey
}: WorkspaceViewProps): JSX.Element => (
  <div class='flex h-full min-h-0'>
    <div class={collapsed ? 'hidden' : 'contents'}>{list}</div>
    {collapsed ? <LibraryRail hotkey={toggleHotkey} onExpand={onExpand} /> : null}
    <div class='h-full min-w-0 flex-1'>{detail}</div>
  </div>
);
