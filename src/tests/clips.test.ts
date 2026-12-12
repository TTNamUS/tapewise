import { describe, expect, it } from 'vitest';
import { clipFileName, clipRangeAround, parseClockInput } from '../utils/clips';

describe('clipRangeAround', () => {
  it('starts a little before the moment and runs longer after it', () => {
    expect(clipRangeAround(100, 600)).toEqual({ start: 90, end: 130 });
  });

  it('stays inside the recording', () => {
    expect(clipRangeAround(4, 600)).toEqual({ start: 0, end: 34 });
    expect(clipRangeAround(590, 600)).toEqual({ start: 580, end: 600 });
  });

  it('does not clamp the end when the duration is unknown', () => {
    expect(clipRangeAround(50, null)).toEqual({ start: 40, end: 80 });
  });
});

describe('clipFileName', () => {
  it('builds a safe wav name with the moment in it', () => {
    expect(clipFileName('Weekly: sync?', 125)).toBe('Weekly sync 2m05s.wav');
    expect(clipFileName('  ', 5)).toBe('clip 0m05s.wav');
  });
});

describe('parseClockInput', () => {
  it('parses plain seconds, minutes and hours', () => {
    expect(parseClockInput('75')).toBe(75);
    expect(parseClockInput('1:05')).toBe(65);
    expect(parseClockInput('1:02:03')).toBe(3723);
    expect(parseClockInput(' 2:30 ')).toBe(150);
  });

  it('rejects malformed or out-of-range times', () => {
    expect(parseClockInput('')).toBeNull();
    expect(parseClockInput('abc')).toBeNull();
    expect(parseClockInput('1:75')).toBeNull();
    expect(parseClockInput('1:2:3:4')).toBeNull();
    expect(parseClockInput('-5')).toBeNull();
  });
});
