import { type Signal, signal } from '@preact/signals';

export const LIBRARY_COLLAPSED_KEY = 'tapewise.library.collapsed';

const readCollapsed = (): boolean => {
  try {
    return window.localStorage.getItem(LIBRARY_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
};

interface LibraryPaneStore {
  collapsed: Signal<boolean>;
}

export const libraryPaneStore: LibraryPaneStore = {
  collapsed: signal(readCollapsed())
};
