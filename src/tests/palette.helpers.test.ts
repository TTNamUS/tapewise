import { describe, expect, it } from 'vitest';
import {
  fold,
  matchesQuery,
  nextIndex,
  nonEmptyGroups
} from '../components/command-palette/hooks/palette.helpers';

describe('palette helpers', () => {
  it('folds accents and case, Vietnamese included', () => {
    expect(fold('Cuộc họp Đầu Tiên')).toBe('cuoc hop dau tien');
  });

  it('matches when every word of the query appears', () => {
    expect(matchesQuery('Họp ngân sách quý 4', 'ngan sach')).toBe(true);
    expect(matchesQuery('Họp ngân sách quý 4', 'sach hop')).toBe(true);
    expect(matchesQuery('Họp ngân sách quý 4', 'sach tuyen dung')).toBe(false);
    expect(matchesQuery('anything', '   ')).toBe(true);
  });

  it('wraps the highlighted index in both directions', () => {
    expect(nextIndex(0, -1, 3)).toBe(2);
    expect(nextIndex(2, 1, 3)).toBe(0);
    expect(nextIndex(1, 1, 3)).toBe(2);
    expect(nextIndex(0, 1, 0)).toBe(0);
  });

  it('drops empty groups and keeps the order of the rest', () => {
    const groups = nonEmptyGroups([
      { label: 'A', items: [] },
      { label: 'B', items: [1] },
      { label: 'C', items: [2, 3] }
    ]);

    expect(groups.map((group) => group.label)).toEqual(['B', 'C']);
  });
});
