import { signal } from '@preact/signals';
import { describe, expect, it, vi } from 'vitest';
import { selectFields } from '../components/settings/hooks/settingsSelectFields';
import type { AppSettingsUpdate } from '../types/desktop';

const draftOf = (outputLanguage: AppSettingsUpdate['outputLanguage']) =>
  signal({ outputLanguage, transcriptionEngine: 'none' } as AppSettingsUpdate);

describe('output language setting', () => {
  it('offers Tiếng Việt and English and shows the saved choice', () => {
    const field = selectFields(draftOf('en'), () => vi.fn()).find(
      (item) => item.key === 'outputLanguage'
    );

    expect(field?.value).toBe('en');
    expect(field?.options.map((option) => option.value)).toEqual(['vi', 'en']);
    expect(field?.hint?.text).toContain('Ask answers');
  });

  it('writes the choice into the draft under outputLanguage', () => {
    const onValueChange = vi.fn();
    const handler = vi.fn();

    onValueChange.mockReturnValue(handler);

    const field = selectFields(draftOf('vi'), onValueChange).find(
      (item) => item.key === 'outputLanguage'
    );

    field?.onValueChange('en');

    expect(onValueChange).toHaveBeenCalledWith('outputLanguage');
    expect(handler).toHaveBeenCalledWith('en');
  });
});
