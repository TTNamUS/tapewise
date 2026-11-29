import type { AskScope, FolderInfo, Recording } from '../../../types/desktop';

export const EVERYTHING: AskScope = { recordingIds: [], folderIds: [], tags: [] };

export const isEverything = (scope: AskScope): boolean =>
  scope.recordingIds.length === 0 && scope.folderIds.length === 0 && scope.tags.length === 0;

/** A scope that is exactly one recording (what the recording's Chat tab uses). */
export const pinnedScope = (recordingId: string): AskScope => ({
  recordingIds: [recordingId],
  folderIds: [],
  tags: []
});

export const isPinnedTo = (scope: AskScope, recordingId: string): boolean =>
  scope.recordingIds.length === 1 &&
  scope.recordingIds[0] === recordingId &&
  scope.folderIds.length === 0 &&
  scope.tags.length === 0;

export const toggled = (values: string[], value: string): string[] =>
  values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

export const toggledTag = (tags: string[], tag: string): string[] =>
  tags.some((item) => item.toLowerCase() === tag.toLowerCase())
    ? tags.filter((item) => item.toLowerCase() !== tag.toLowerCase())
    : [...tags, tag];

interface ScopeNames {
  recordings: Pick<Recording, 'id' | 'title'>[];
  folders: Pick<FolderInfo, 'id' | 'name'>[];
}

/** Short description of what a conversation draws on, e.g. "Folder Clients · #budget". */
export const scopeLabel = (scope: AskScope, names: ScopeNames): string => {
  if (isEverything(scope)) {
    return 'All recordings';
  }

  const parts: string[] = [];

  if (scope.recordingIds.length === 1) {
    parts.push(
      names.recordings.find((item) => item.id === scope.recordingIds[0])?.title ?? '1 recording'
    );
  } else if (scope.recordingIds.length > 1) {
    parts.push(`${scope.recordingIds.length} recordings`);
  }

  for (const id of scope.folderIds) {
    parts.push(names.folders.find((item) => item.id === id)?.name ?? 'Folder');
  }

  for (const tag of scope.tags) {
    parts.push(`#${tag}`);
  }

  return parts.join(' · ');
};
