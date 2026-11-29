import type { JSX } from 'preact';
import { useLibrary } from '../hooks/useLibrary.hook';
import { LibraryView } from '../ui/Library.view';

interface LibraryContainerProps {
  activeId: string | null;
}

export const LibraryContainer = ({ activeId }: LibraryContainerProps): JSX.Element => (
  <LibraryView library={useLibrary(activeId)} />
);
