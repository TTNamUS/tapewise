export const CLIP_SECONDS_BEFORE = 10;
export const CLIP_SECONDS_AFTER = 30;

export interface ClipRange {
  start: number;
  end: number;
}

/** Default clip around a moment: a little lead-in and a longer tail, within the recording. */
export const clipRangeAround = (seconds: number, duration: number | null): ClipRange => {
  const start = Math.max(0, seconds - CLIP_SECONDS_BEFORE);
  const wanted = seconds + CLIP_SECONDS_AFTER;

  return { start, end: duration === null ? wanted : Math.min(wanted, duration) };
};

export const clipFileName = (title: string, seconds: number): string => {
  const safe = title
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  const total = Math.max(0, Math.floor(seconds));
  const stamp = `${Math.floor(total / 60)}m${(total % 60).toString().padStart(2, '0')}s`;

  return `${safe === '' ? 'clip' : safe} ${stamp}.wav`;
};

/** Parses "s", "m:ss" or "h:mm:ss" text into seconds; null when invalid. */
export const parseClockInput = (text: string): number | null => {
  const trimmed = text.trim();

  if (!/^\d{1,3}(:\d{1,2}){0,2}$/.test(trimmed)) {
    return null;
  }

  const parts = trimmed.split(':').map(Number);

  if (parts.some((part, index) => index > 0 && part > 59)) {
    return null;
  }

  return parts.reduce((total, part) => total * 60 + part, 0);
};
