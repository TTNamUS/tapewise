import type { ComponentChildren, JSX } from 'preact';

interface WorkspaceViewProps {
  detail: ComponentChildren;
  list: ComponentChildren;
}

export const WorkspaceView = ({ detail, list }: WorkspaceViewProps): JSX.Element => (
  <div class='flex h-full min-h-0'>
    {list}
    <div class='h-full min-w-0 flex-1'>{detail}</div>
  </div>
);
