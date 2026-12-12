import { useEffect } from 'preact/hooks';
import { libraryPaneStore } from '../../../stores/library-pane.store';
import { setLibraryCollapsed, toggleLibraryCollapsed } from '../../../utils/library-pane';
import { useAppContext } from '../../app-shell/context/AppContext';

export const useWorkspace = () => {
  const app = useAppContext();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        toggleLibraryCollapsed();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return {
    data: {
      paletteHotkey: app.data.displayHotkey('CommandOrControl+K'),
      toggleHotkey: app.data.displayHotkey('CommandOrControl+B'),
      collapsed: libraryPaneStore.collapsed.value
    },
    actions: { onExpand: () => setLibraryCollapsed(false) }
  };
};
