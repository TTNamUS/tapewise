import { type Signal, signal } from '@preact/signals';

interface LibraryFilterStore {
  /** A folder id, the unfiled marker, or '' for every folder. */
  folder: Signal<string>;
  /** A tag, or '' for every tag. */
  tag: Signal<string>;
}

export const libraryFilterStore: LibraryFilterStore = {
  folder: signal(''),
  tag: signal('')
};
