export const SUMMARY_PLACEHOLDERS = ['title', 'date', 'time', 'duration', 'speakers'] as const;

export const placeholderToken = (name: string): string => `{{${name}}}`;
