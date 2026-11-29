import { describe, expect, it } from 'vitest';
import {
  EVERYTHING,
  isEverything,
  isPinnedTo,
  pinnedScope,
  scopeLabel,
  toggled,
  toggledTag
} from '../components/ask/hooks/ask.helpers';

const names = {
  recordings: [
    { id: 'a', title: 'Budget sync' },
    { id: 'b', title: 'Hiring chat' }
  ],
  folders: [{ id: 'f1', name: 'Clients' }]
};

describe('scope helpers', () => {
  it('knows the whole library and a pinned recording', () => {
    expect(isEverything(EVERYTHING)).toBe(true);
    expect(isEverything(pinnedScope('a'))).toBe(false);
    expect(isPinnedTo(pinnedScope('a'), 'a')).toBe(true);
    expect(isPinnedTo(pinnedScope('a'), 'b')).toBe(false);
    expect(isPinnedTo({ recordingIds: ['a'], folderIds: ['f1'], tags: [] }, 'a')).toBe(false);
    expect(isPinnedTo({ recordingIds: ['a', 'b'], folderIds: [], tags: [] }, 'a')).toBe(false);
  });

  it('toggles ids and tags (tags ignoring case)', () => {
    expect(toggled(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggled(['a', 'b'], 'a')).toEqual(['b']);
    expect(toggledTag(['Budget'], 'q4')).toEqual(['Budget', 'q4']);
    expect(toggledTag(['Budget', 'q4'], 'BUDGET')).toEqual(['q4']);
  });
});

describe('scopeLabel', () => {
  it('describes what a chat covers', () => {
    expect(scopeLabel(EVERYTHING, names)).toBe('All recordings');
    expect(scopeLabel(pinnedScope('a'), names)).toBe('Budget sync');
    expect(scopeLabel(pinnedScope('gone'), names)).toBe('1 recording');
    expect(scopeLabel({ recordingIds: ['a', 'b'], folderIds: [], tags: [] }, names)).toBe(
      '2 recordings'
    );
    expect(
      scopeLabel({ recordingIds: ['a'], folderIds: ['f1', 'x'], tags: ['budget'] }, names)
    ).toBe('Budget sync · Clients · Folder · #budget');
  });
});
