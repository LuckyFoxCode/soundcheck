import { describe, expect, it } from 'vitest';
import {
  buildTimelineSlots,
  findRangeConflict,
  isValidTimeRange,
  rangesOverlap,
} from '#shared/domain/slots';
import type { ScheduleBlocks } from '#shared/types/booking';

describe('shared/domain/slots', () => {
  describe('rangesOverlap', () => {
    it('returns true for overlapping half-open ranges and false for touching ones', () => {
      expect(
        rangesOverlap(
          { startMinutes: 600, endMinutes: 720 },
          { startMinutes: 660, endMinutes: 780 },
        ),
      ).toBe(true);
      expect(
        rangesOverlap(
          { startMinutes: 600, endMinutes: 780 },
          { startMinutes: 660, endMinutes: 720 },
        ),
      ).toBe(true);
      expect(
        rangesOverlap(
          { startMinutes: 600, endMinutes: 720 },
          { startMinutes: 720, endMinutes: 840 },
        ),
      ).toBe(false);
      expect(
        rangesOverlap(
          { startMinutes: 720, endMinutes: 840 },
          { startMinutes: 600, endMinutes: 720 },
        ),
      ).toBe(false);
    });
  });

  describe('isValidTimeRange', () => {
    it('accepts aligned ranges of at least 60 minutes inside 09:00-22:00', () => {
      expect(isValidTimeRange({ startMinutes: 540, endMinutes: 600 })).toBe(true);
      expect(isValidTimeRange({ startMinutes: 600, endMinutes: 690 })).toBe(true);
      expect(isValidTimeRange({ startMinutes: 1200, endMinutes: 1320 })).toBe(true);
    });

    it('rejects ranges shorter than minimum duration, inverted, unaligned, non-integer, or out of bounds', () => {
      expect(isValidTimeRange({ startMinutes: 600, endMinutes: 630 })).toBe(false);
      expect(isValidTimeRange({ startMinutes: 600, endMinutes: 600 })).toBe(false);
      expect(isValidTimeRange({ startMinutes: 720, endMinutes: 600 })).toBe(false);
      expect(isValidTimeRange({ startMinutes: 615, endMinutes: 675 })).toBe(false);
      expect(isValidTimeRange({ startMinutes: 600, endMinutes: 675 })).toBe(false);
      expect(isValidTimeRange({ startMinutes: 600.5, endMinutes: 660 })).toBe(false);
      expect(isValidTimeRange({ startMinutes: Number.NaN, endMinutes: 660 })).toBe(false);
      expect(isValidTimeRange({ startMinutes: 600, endMinutes: Number.POSITIVE_INFINITY })).toBe(
        false,
      );
      expect(isValidTimeRange({ startMinutes: 510, endMinutes: 600 })).toBe(false);
      expect(isValidTimeRange({ startMinutes: 1290, endMinutes: 1350 })).toBe(false);
    });

    it('respects custom schedule window options', () => {
      const options = {
        openMinutes: 480,
        closeMinutes: 1200,
        stepMinutes: 15,
        minDurationMinutes: 30,
      };
      expect(isValidTimeRange({ startMinutes: 480, endMinutes: 510 }, options)).toBe(true);
      expect(isValidTimeRange({ startMinutes: 480, endMinutes: 495 }, options)).toBe(false);
    });
  });

  describe('findRangeConflict', () => {
    const emptyBlocks: ScheduleBlocks = { bookings: [], maintenance: [] };

    it('returns invalid_range when candidate violates schedule constraints', () => {
      expect(findRangeConflict({ startMinutes: 600, endMinutes: 630 }, emptyBlocks)).toEqual({
        reason: 'invalid_range',
        range: { startMinutes: 600, endMinutes: 630 },
      });
    });

    it('returns null for valid free range including ending at closing time 22:00', () => {
      expect(findRangeConflict({ startMinutes: 1200, endMinutes: 1320 }, emptyBlocks)).toBeNull();
    });

    it('blocks overlapping maintenance without adding a turnaround buffer', () => {
      const blocks: ScheduleBlocks = {
        bookings: [],
        maintenance: [{ startMinutes: 660, endMinutes: 720 }],
      };
      expect(findRangeConflict({ startMinutes: 600, endMinutes: 690 }, blocks)).toEqual({
        reason: 'maintenance',
        range: { startMinutes: 660, endMinutes: 720 },
      });
      expect(findRangeConflict({ startMinutes: 600, endMinutes: 660 }, blocks)).toBeNull();
      expect(findRangeConflict({ startMinutes: 720, endMinutes: 780 }, blocks)).toBeNull();
    });

    it('enforces active booking overlaps and 30-minute turnaround buffers on both sides', () => {
      const blocks: ScheduleBlocks = {
        bookings: [
          { startMinutes: 660, endMinutes: 780, bufferMinutes: 30, status: 'confirmed' },
          { startMinutes: 600, endMinutes: 720, bufferMinutes: 30, status: 'cancelled' },
        ],
        maintenance: [],
      };
      // Direct overlap with confirmed booking (11:00-13:00)
      expect(findRangeConflict({ startMinutes: 720, endMinutes: 840 }, blocks)).toEqual({
        reason: 'booking',
        range: { startMinutes: 660, endMinutes: 780 },
      });
      // Hits existing booking's trailing buffer (13:00-13:30)
      expect(findRangeConflict({ startMinutes: 780, endMinutes: 840 }, blocks)).toEqual({
        reason: 'buffer',
        range: { startMinutes: 780, endMinutes: 810 },
      });
      // First valid slot right after existing buffer (13:30-14:30)
      expect(findRangeConflict({ startMinutes: 810, endMinutes: 870 }, blocks)).toBeNull();
      // Candidate's own trailing buffer (11:00-11:30) hits existing booking (11:00-13:00)
      expect(findRangeConflict({ startMinutes: 600, endMinutes: 660 }, blocks)).toEqual({
        reason: 'buffer',
        range: { startMinutes: 660, endMinutes: 690 },
      });
      // First valid slot ending before existing booking with candidate buffer (09:30-10:30)
      expect(findRangeConflict({ startMinutes: 570, endMinutes: 630 }, blocks)).toBeNull();
    });

    it('treats pending bookings as blocking and prioritizes booking over buffer', () => {
      const blocks: ScheduleBlocks = {
        bookings: [
          { startMinutes: 600, endMinutes: 720, bufferMinutes: 30, status: 'confirmed' },
          { startMinutes: 750, endMinutes: 840, bufferMinutes: 30, status: 'pending' },
        ],
        maintenance: [],
      };
      // 12:00-13:30 overlaps confirmed buffer (12:00-12:30) and pending booking (12:30-14:00)
      expect(findRangeConflict({ startMinutes: 720, endMinutes: 810 }, blocks)).toEqual({
        reason: 'booking',
        range: { startMinutes: 750, endMinutes: 840 },
      });
    });

    it('respects booking-level bufferMinutes and custom candidate bufferMinutes', () => {
      const blocks: ScheduleBlocks = {
        bookings: [{ startMinutes: 660, endMinutes: 720, bufferMinutes: 0, status: 'confirmed' }],
        maintenance: [],
      };
      expect(findRangeConflict({ startMinutes: 720, endMinutes: 780 }, blocks)).toBeNull();
      expect(
        findRangeConflict({ startMinutes: 600, endMinutes: 660 }, blocks, { bufferMinutes: 0 }),
      ).toBeNull();
      expect(
        findRangeConflict({ startMinutes: 600, endMinutes: 660 }, blocks, { bufferMinutes: 30 }),
      ).toEqual({
        reason: 'buffer',
        range: { startMinutes: 660, endMinutes: 690 },
      });
    });
  });

  describe('buildTimelineSlots', () => {
    it('builds 26 available 30-minute slots from 09:00 to 22:00 by default', () => {
      const slots = buildTimelineSlots({ bookings: [], maintenance: [] });
      expect(slots).toHaveLength(26);
      expect(slots[0]).toEqual({ startMinutes: 540, endMinutes: 570, status: 'available' });
      expect(slots[25]).toEqual({ startMinutes: 1290, endMinutes: 1320, status: 'available' });
    });

    it('marks booked, buffer, and maintenance slots with proper precedence and ignores cancelled bookings', () => {
      const slots = buildTimelineSlots({
        bookings: [
          { startMinutes: 600, endMinutes: 660, bufferMinutes: 30, status: 'confirmed' }, // 10:00-11:00, buf 11:00-11:30
          { startMinutes: 660, endMinutes: 720, bufferMinutes: 30, status: 'pending' }, // 11:00-12:00 wins over buf
          { startMinutes: 750, endMinutes: 810, bufferMinutes: 30, status: 'cancelled' }, // ignored
          { startMinutes: 1200, endMinutes: 1320, bufferMinutes: 30, status: 'confirmed' }, // buf 22:00-22:30 clipped
        ],
        maintenance: [{ startMinutes: 720, endMinutes: 750 }], // 12:00-12:30 wins over pending buf
      });

      const statusAt = (startMinutes: number) =>
        slots.find((slot) => slot.startMinutes === startMinutes)?.status;

      expect(slots).toHaveLength(26);
      expect(statusAt(570)).toBe('available');
      expect(statusAt(600)).toBe('booked');
      expect(statusAt(630)).toBe('booked');
      expect(statusAt(660)).toBe('booked');
      expect(statusAt(690)).toBe('booked');
      expect(statusAt(720)).toBe('maintenance');
      expect(statusAt(750)).toBe('available');
      expect(statusAt(1200)).toBe('booked');
      expect(statusAt(1290)).toBe('booked');
    });

    it('marks trailing buffer as buffer when no harder blocker overlaps it', () => {
      const slots = buildTimelineSlots(
        {
          bookings: [
            { startMinutes: 600, endMinutes: 660, bufferMinutes: 30, status: 'confirmed' },
          ],
          maintenance: [],
        },
        { openMinutes: 540, closeMinutes: 720, stepMinutes: 30 },
      );

      expect(slots).toEqual([
        { startMinutes: 540, endMinutes: 570, status: 'available' },
        { startMinutes: 570, endMinutes: 600, status: 'available' },
        { startMinutes: 600, endMinutes: 630, status: 'booked' },
        { startMinutes: 630, endMinutes: 660, status: 'booked' },
        { startMinutes: 660, endMinutes: 690, status: 'buffer' },
        { startMinutes: 690, endMinutes: 720, status: 'available' },
      ]);
    });
  });
});
