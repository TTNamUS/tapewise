import { LIBRARY_COLLAPSED_KEY, libraryPaneStore } from '../stores/library-pane.store';

export const setLibraryCollapsed = (collapsed: boolean) => {
  libraryPaneStore.collapsed.value = collapsed;

  try {
    window.localStorage.setItem(LIBRARY_COLLAPSED_KEY, String(collapsed));
  } catch {
    // storage unavailable: the choice still applies for this session
  }
};

export const toggleLibraryCollapsed = () => {
  setLibraryCollapsed(!libraryPaneStore.collapsed.value);
};
