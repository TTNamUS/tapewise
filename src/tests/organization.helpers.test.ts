import { describe, expect, it } from 'vitest';
import {
  filingOf,
  filterByOrganization,
  tagCounts,
  UNFILED,
  unfiledCount
} from '../components/organization/hooks/organization.helpers';
import type { Organization, Recording } from '../types/desktop';

const recording = (id: string): Recording => ({
  id,
  title: id,
  startedAt: '1',
  endedAt: null,
  durationSeconds: 1,
  status: 'complete',
  artifactDirectory: `/r/${id}`,
  captureErrors: [],
  stages: [],
  artifacts: [],
  speakerLabels: []
});

const organization: Organization = {
  folders: [
    { id: 'f1', name: 'Clients', defaultTemplateId: '', recordingCount: 2 },
    { id: 'f2', name: 'Internal', defaultTemplateId: 'standup', recordingCount: 0 }
  ],
  recordings: [
    { recordingId: 'a', folderId: 'f1', tags: ['Budget', 'urgent'] },
    { recordingId: 'b', folderId: 'f1', tags: ['budget'] },
    { recordingId: 'c', folderId: null, tags: ['urgent'] }
  ]
};
const recordings = ['a', 'b', 'c', 'd'].map(recording);

describe('filingOf', () => {
  it('resolves the folder name and tags, with empty defaults', () => {
    expect(filingOf(organization, 'a')).toEqual({
      folderId: 'f1',
      folderName: 'Clients',
      tags: ['Budget', 'urgent']
    });
    expect(filingOf(organization, 'd')).toEqual({ folderId: null, folderName: null, tags: [] });
  });

  it('treats a missing folder as unfiled', () => {
    const orphan: Organization = {
      folders: [],
      recordings: [{ recordingId: 'a', folderId: 'gone', tags: [] }]
    };

    expect(filingOf(orphan, 'a').folderId).toBeNull();
  });
});

describe('tagCounts', () => {
  it('merges tags case-insensitively, most used first', () => {
    expect(tagCounts(organization)).toEqual([
      { tag: 'Budget', count: 2 },
      { tag: 'urgent', count: 2 }
    ]);
  });
});

describe('filterByOrganization', () => {
  const ids = (filter: { folder: string; tag: string }) =>
    filterByOrganization(recordings, organization, filter).map((item) => item.id);

  it('returns everything without a filter', () => {
    expect(ids({ folder: '', tag: '' })).toEqual(['a', 'b', 'c', 'd']);
  });

  it('filters by folder, unfiled and tag, and combines them', () => {
    expect(ids({ folder: 'f1', tag: '' })).toEqual(['a', 'b']);
    expect(ids({ folder: UNFILED, tag: '' })).toEqual(['c', 'd']);
    expect(ids({ folder: '', tag: 'URGENT' })).toEqual(['a', 'c']);
    expect(ids({ folder: 'f1', tag: 'urgent' })).toEqual(['a']);
  });

  it('counts unfiled recordings', () => {
    expect(unfiledCount(organization, recordings)).toBe(2);
  });
});
