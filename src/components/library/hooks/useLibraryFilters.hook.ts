import type { Signal } from '@preact/signals';
import { libraryFilterStore } from '../../../stores/library-filter.store';
import { organizationStore } from '../../../stores/organization.store';
import { useAppContext } from '../../app-shell/context/AppContext';
import { tagCounts, UNFILED, unfiledCount } from '../../organization/hooks/organization.helpers';

const ALL_FILTER = 'all';

interface FilterOption {
  label: string;
  value: string;
}

const filterSelect = (filter: Signal<string>, options: FilterOption[], current: string) => ({
  options,
  value: current,
  active: current !== ALL_FILTER,
  onChange: (value: string) => {
    filter.value = value === ALL_FILTER ? '' : value;
  }
});

/**
 * The folder and tag pickers of the Library. The choice lives in a store so the list
 * and the collapsed sidebar rail both read and change the same filter.
 */
export const useLibraryFilters = () => {
  const app = useAppContext();
  const organization = organizationStore.data.value;
  const { folder, tag } = libraryFilterStore;
  const unfiled = unfiledCount(organization, app.data.snapshot.value.recordings);
  const folderOptions = [
    { value: ALL_FILTER, label: 'All folders' },
    ...organization.folders.map((item) => ({
      value: item.id,
      label: `${item.name} (${item.recordingCount})`
    })),
    ...(organization.folders.length > 0 && unfiled > 0
      ? [{ value: UNFILED, label: `Unfiled (${unfiled})` }]
      : [])
  ];
  const tagOptions = [
    { value: ALL_FILTER, label: 'All tags' },
    ...tagCounts(organization).map((item) => ({
      value: item.tag,
      label: `#${item.tag} (${item.count})`
    }))
  ];
  const selectedFolder = folderOptions.some((option) => option.value === folder.value)
    ? folder.value
    : ALL_FILTER;
  const selectedTag =
    tagOptions.find((option) => option.value.toLowerCase() === tag.value.toLowerCase())?.value ??
    ALL_FILTER;

  return {
    folder: folder.value,
    tag: tag.value,
    folderSelect: filterSelect(
      folder,
      folderOptions,
      selectedFolder === '' ? ALL_FILTER : selectedFolder
    ),
    tagSelect: filterSelect(tag, tagOptions, selectedTag),
    hasFilters: folderOptions.length > 1 || tagOptions.length > 1,
    filtersActive: folder.value !== '' || tag.value !== '',
    clear: () => {
      folder.value = '';
      tag.value = '';
    }
  };
};
