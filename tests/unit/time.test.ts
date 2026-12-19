import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CLOSE_HOUR,
  DEFAULT_OPEN_HOUR,
  SLOT_STEP_MINUTES,
  TURNAROUND_BUFFER_MINUTES,
  formatMinutesToTime,
} from '#shared/domain/time';

describe('shared/domain/time', () => {
  it('exposes studio scheduling defaults', () => {
    expect(TURNAROUND_BUFFER_MINUTES).toBe(30);
    expect(SLOT_STEP_MINUTES).toBe(30);
    expect(DEFAULT_OPEN_HOUR).toBe(9);
    expect(DEFAULT_CLOSE_HOUR).toBe(22);
  });

  it('formats minutes from midnight into HH:MM', () => {
    expect(formatMinutesToTime(0)).toBe('00:00');
    expect(formatMinutesToTime(9 * 60)).toBe('09:00');
    expect(formatMinutesToTime(14 * 60 + 30)).toBe('14:30');
    expect(formatMinutesToTime(24 * 60)).toBe('24:00');
  });

  it('clamps out-of-range values safely', () => {
    expect(formatMinutesToTime(-30)).toBe('00:00');
    expect(formatMinutesToTime(25 * 60)).toBe('24:00');
  });
});
