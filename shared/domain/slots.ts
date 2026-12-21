import {
  DEFAULT_CLOSE_HOUR,
  DEFAULT_OPEN_HOUR,
  SLOT_STEP_MINUTES,
  TURNAROUND_BUFFER_MINUTES,
} from '#shared/domain/time';
import type {
  BookingBlock,
  ScheduleBlocks,
  ScheduleWindowOptions,
  SlotConflict,
  SlotStatus,
  TimeRange,
  TimelineSlot,
} from '#shared/types/booking';

export const DEFAULT_MIN_DURATION_MINUTES = 60;

export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes;
}

export function isValidTimeRange(range: TimeRange, options: ScheduleWindowOptions = {}): boolean {
  const openMinutes = options.openMinutes ?? DEFAULT_OPEN_HOUR * 60;
  const closeMinutes = options.closeMinutes ?? DEFAULT_CLOSE_HOUR * 60;
  const stepMinutes = options.stepMinutes ?? SLOT_STEP_MINUTES;
  const minDurationMinutes = options.minDurationMinutes ?? DEFAULT_MIN_DURATION_MINUTES;
  const { startMinutes, endMinutes } = range;

  if (!Number.isInteger(startMinutes) || !Number.isInteger(endMinutes)) {
    return false;
  }

  if (startMinutes < openMinutes || endMinutes > closeMinutes) {
    return false;
  }

  if (endMinutes - startMinutes < minDurationMinutes) {
    return false;
  }

  return startMinutes % stepMinutes === 0 && endMinutes % stepMinutes === 0;
}

export function findRangeConflict(
  candidate: TimeRange,
  blocks: ScheduleBlocks,
  options: ScheduleWindowOptions = {},
): SlotConflict | null {
  if (!isValidTimeRange(candidate, options)) {
    return {
      reason: 'invalid_range',
      range: { startMinutes: candidate.startMinutes, endMinutes: candidate.endMinutes },
    };
  }

  for (const maintenance of blocks.maintenance) {
    if (rangesOverlap(candidate, maintenance)) {
      return {
        reason: 'maintenance',
        range: { startMinutes: maintenance.startMinutes, endMinutes: maintenance.endMinutes },
      };
    }
  }

  const activeBookings = blocks.bookings.filter((booking) => booking.status !== 'cancelled');

  for (const booking of activeBookings) {
    const bookingRange: TimeRange = {
      startMinutes: booking.startMinutes,
      endMinutes: booking.endMinutes,
    };
    if (rangesOverlap(candidate, bookingRange)) {
      return { reason: 'booking', range: bookingRange };
    }
  }

  const candidateBufferMinutes = options.bufferMinutes ?? TURNAROUND_BUFFER_MINUTES;
  const candidateBuffer: TimeRange = {
    startMinutes: candidate.endMinutes,
    endMinutes: candidate.endMinutes + candidateBufferMinutes,
  };

  for (const booking of activeBookings) {
    if (booking.bufferMinutes > 0) {
      const bookingBuffer: TimeRange = {
        startMinutes: booking.endMinutes,
        endMinutes: booking.endMinutes + booking.bufferMinutes,
      };
      if (rangesOverlap(candidate, bookingBuffer)) {
        return { reason: 'buffer', range: bookingBuffer };
      }
    }

    if (
      candidateBufferMinutes > 0 &&
      rangesOverlap(candidateBuffer, {
        startMinutes: booking.startMinutes,
        endMinutes: booking.endMinutes,
      })
    ) {
      return { reason: 'buffer', range: candidateBuffer };
    }
  }

  return null;
}

function resolveSlotStatus(
  slot: TimeRange,
  activeBookings: readonly BookingBlock[],
  maintenance: readonly TimeRange[],
): SlotStatus {
  if (maintenance.some((block) => rangesOverlap(slot, block))) {
    return 'maintenance';
  }

  if (activeBookings.some((booking) => rangesOverlap(slot, booking))) {
    return 'booked';
  }

  const hitsBuffer = activeBookings.some(
    (booking) =>
      booking.bufferMinutes > 0 &&
      rangesOverlap(slot, {
        startMinutes: booking.endMinutes,
        endMinutes: booking.endMinutes + booking.bufferMinutes,
      }),
  );

  return hitsBuffer ? 'buffer' : 'available';
}

export function buildTimelineSlots(
  blocks: ScheduleBlocks,
  options: ScheduleWindowOptions = {},
): TimelineSlot[] {
  const openMinutes = options.openMinutes ?? DEFAULT_OPEN_HOUR * 60;
  const closeMinutes = options.closeMinutes ?? DEFAULT_CLOSE_HOUR * 60;
  const stepMinutes = options.stepMinutes ?? SLOT_STEP_MINUTES;
  const activeBookings = blocks.bookings.filter((booking) => booking.status !== 'cancelled');
  const slots: TimelineSlot[] = [];

  for (let start = openMinutes; start + stepMinutes <= closeMinutes; start += stepMinutes) {
    const slotRange: TimeRange = { startMinutes: start, endMinutes: start + stepMinutes };
    slots.push({
      ...slotRange,
      status: resolveSlotStatus(slotRange, activeBookings, blocks.maintenance),
    });
  }

  return slots;
}
