import { useEffect } from 'preact/hooks';
import { libraryPaneStore } from '../../../stores/library-pane.store';
import { setLibraryCollapsed, toggleLibraryCollapsed } from '../../../utils/library-pane';
import { useAppContext } from '../../app-shell/context/AppContext';
import { useLibraryFilters } from '../../library/hooks/useLibraryFilters.hook';

type FilterSelect = ReturnType<typeof useLibraryFilters>['folderSelect'];

/** A rail picker: choosing an option applies the filter and brings the library back. */
const railPicker = (field: FilterSelect) => ({
  available: field.options.length > 1,
  active: field.active,
  items: field.options.map((option) => ({
    label: option.label,
    selected: option.value === field.value,
    onSelect: () => {
      field.onChange(option.value);
      setLibraryCollapsed(false);
    }
  }))
});

export const useWorkspace = () => {
  const app = useAppContext();
  const filters = useLibraryFilters();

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
      collapsed: libraryPaneStore.collapsed.value,
      rail: {
        folder: railPicker(filters.folderSelect),
        tag: railPicker(filters.tagSelect)
      }
    },
    actions: { onExpand: () => setLibraryCollapsed(false) }
  };
};

export type WorkspaceRail = ReturnType<typeof useWorkspace>['data']['rail'];
