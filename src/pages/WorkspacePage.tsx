import type { JSX } from 'preact';
import { WorkspaceContainer } from '../components/workspace/containers/Workspace.container';

interface WorkspacePageProps {
  id: string | null;
}

export const WorkspacePage = ({ id }: WorkspacePageProps): JSX.Element => (
  <WorkspaceContainer id={id} />
);
