import { beforeEach, describe, expect, it } from 'vitest';
import { LIBRARY_COLLAPSED_KEY, libraryPaneStore } from '../stores/library-pane.store';
import { setLibraryCollapsed, toggleLibraryCollapsed } from '../utils/library-pane';

describe('library sidebar', () => {
  beforeEach(() => {
    window.localStorage.clear();
    libraryPaneStore.collapsed.value = false;
  });

  it('collapses, expands and remembers the choice', () => {
    setLibraryCollapsed(true);

    expect(libraryPaneStore.collapsed.value).toBe(true);
    expect(window.localStorage.getItem(LIBRARY_COLLAPSED_KEY)).toBe('true');

    toggleLibraryCollapsed();

    expect(libraryPaneStore.collapsed.value).toBe(false);
    expect(window.localStorage.getItem(LIBRARY_COLLAPSED_KEY)).toBe('false');
  });
});
