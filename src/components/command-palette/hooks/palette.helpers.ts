const COMBINING_MARKS = /[̀-ͯ]/g;

/** Lowercase, without accents (Vietnamese included), so "ghi am" finds "Ghi âm". */
export const fold = (text: string): string =>
  text.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase().replace(/đ/g, 'd');

/** Every word of the query appears somewhere in the text. */
export const matchesQuery = (text: string, query: string): boolean => {
  const haystack = fold(text);

  return fold(query)
    .split(/\s+/)
    .filter((word) => word !== '')
    .every((word) => haystack.includes(word));
};

export const nextIndex = (current: number, step: 1 | -1, length: number): number => {
  if (length === 0) {
    return 0;
  }

  return (current + step + length) % length;
};

export interface Grouped<T> {
  label: string;
  items: T[];
}

/** Drops empty groups and keeps the order of the rest. */
export const nonEmptyGroups = <T>(groups: Grouped<T>[]): Grouped<T>[] =>
  groups.filter((group) => group.items.length > 0);
