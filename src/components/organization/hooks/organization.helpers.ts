import type { Organization, Recording } from '../../../types/desktop';

export const UNFILED = '__unfiled__';

export interface RecordingFiling {
  folderId: string | null;
  folderName: string | null;
  tags: string[];
}

export const filingOf = (organization: Organization, recordingId: string): RecordingFiling => {
  const entry = organization.recordings.find((item) => item.recordingId === recordingId);
  const folder = organization.folders.find((item) => item.id === entry?.folderId) ?? null;

  return {
    folderId: folder?.id ?? null,
    folderName: folder?.name ?? null,
    tags: entry?.tags ?? []
  };
};

/** Every tag in use with how many recordings carry it, most used first. */
export const tagCounts = (organization: Organization): { tag: string; count: number }[] => {
  const counts = new Map<string, { tag: string; count: number }>();

  for (const entry of organization.recordings) {
    for (const tag of entry.tags) {
      const key = tag.toLowerCase();
      const current = counts.get(key);

      counts.set(key, { tag: current?.tag ?? tag, count: (current?.count ?? 0) + 1 });
    }
  }

  return [...counts.values()].sort(
    (left, right) => right.count - left.count || left.tag.localeCompare(right.tag)
  );
};

export interface OrganizationFilter {
  /** '' for all, UNFILED for recordings without a folder, otherwise a folder id. */
  folder: string;
  /** '' for any tag. */
  tag: string;
}

export const filterByOrganization = (
  recordings: Recording[],
  organization: Organization,
  filter: OrganizationFilter
): Recording[] => {
  if (filter.folder === '' && filter.tag === '') {
    return recordings;
  }

  return recordings.filter((recording) => {
    const filing = filingOf(organization, recording.id);
    const folderOk =
      filter.folder === '' ||
      (filter.folder === UNFILED ? filing.folderId === null : filing.folderId === filter.folder);
    const tagOk =
      filter.tag === '' ||
      filing.tags.some((tag) => tag.toLowerCase() === filter.tag.toLowerCase());

    return folderOk && tagOk;
  });
};

export const unfiledCount = (organization: Organization, recordings: Recording[]): number =>
  recordings.filter((recording) => filingOf(organization, recording.id).folderId === null).length;
