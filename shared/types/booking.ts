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

export type GearBillingUnit = 'flat' | 'hourly';

export interface PricingGearItem {
  id: string;
  name: string;
  priceCents: number;
  billingUnit: GearBillingUnit;
  quantity: number;
}

export interface GearLinePrice extends PricingGearItem {
  subtotalCents: number;
}

export interface BookingPriceInput {
  hourlyRateCents: number;
  durationMinutes: number;
  gearItems?: readonly PricingGearItem[];
}

export interface BookingPriceBreakdown {
  durationMinutes: number;
  studioSubtotalCents: number;
  gearSubtotalCents: number;
  totalCents: number;
  gearLines: GearLinePrice[];
}

export interface SetupGearSelection {
  id: string;
  quantity: number;
}

export interface BookingSetupDraft {
  studio?: string;
  date?: string;
  startMinutes?: number;
  endMinutes?: number;
  gear: SetupGearSelection[];
}

export type SetupQueryInput = Record<string, string | string[] | null | undefined>;
