export type BookingStatus = 'confirmed' | 'pending' | 'cancelled';

export interface TimeRange {
  startMinutes: number;
  endMinutes: number;
}

export interface BookingBlock extends TimeRange {
  bufferMinutes: number;
  status: BookingStatus;
}

export interface ScheduleBlocks {
  bookings: readonly BookingBlock[];
  maintenance: readonly TimeRange[];
}

export interface ScheduleWindowOptions {
  openMinutes?: number;
  closeMinutes?: number;
  stepMinutes?: number;
  minDurationMinutes?: number;
  bufferMinutes?: number;
}

export type SlotConflictReason = 'invalid_range' | 'booking' | 'buffer' | 'maintenance';

export interface SlotConflict {
  reason: SlotConflictReason;
  range: TimeRange;
}

export type SlotStatus = 'available' | 'booked' | 'buffer' | 'maintenance';

export interface TimelineSlot extends TimeRange {
  status: SlotStatus;
}
