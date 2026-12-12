import type { JSX } from 'preact';
import { LibraryContainer } from '../../library/containers/Library.container';
import { RecordingDetailContainer } from '../../recording-detail/containers/RecordingDetail.container';
import { useWorkspace } from '../hooks/useWorkspace.hook';
import { WorkspaceView } from '../ui/Workspace.view';
import { WorkspaceEmptyView } from '../ui/WorkspaceEmpty.view';

interface WorkspaceContainerProps {
  id: string | null;
}

export const WorkspaceContainer = ({ id }: WorkspaceContainerProps): JSX.Element => {
  const { actions, data } = useWorkspace();

  return (
    <WorkspaceView
      collapsed={data.collapsed}
      detail={
        id === null ? (
          <WorkspaceEmptyView paletteHotkey={data.paletteHotkey} />
        ) : (
          <RecordingDetailContainer id={id} key={id} />
        )
      }
      list={<LibraryContainer activeId={id} />}
      onExpand={actions.onExpand}
      rail={data.rail}
      toggleHotkey={data.toggleHotkey}
    />
  );
};
