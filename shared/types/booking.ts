export type BookingStatus = 'confirmed' | 'pending' | 'cancelled';

export type StudioFormat = 'vocal' | 'podcast' | 'video';

export type GearCategory = 'microphone' | 'camera' | 'lighting' | 'engineer';

export interface StudioCatalogItem {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  format: StudioFormat;
  imageUrl: string | null;
  hourlyRateCents: number;
  capacity: number;
  turnaroundMinutes: number;
  description: string;
  features: string[];
  isActive: boolean;
}

export interface GearCatalogItem {
  id: string;
  slug: string;
  name: string;
  category: GearCategory;
  priceCents: number;
  billingUnit: GearBillingUnit;
  totalStock: number;
  description: string;
  isActive: boolean;
}

export interface MaintenanceBlockItem {
  id: string;
  studioId: string;
  date: string;
  startMinutes: number;
  endMinutes: number;
  reason: string;
  createdAt: string;
}

export interface BookingGearDetail {
  gearItemId: string;
  name: string;
  category: GearCategory;
  billingUnit: GearBillingUnit;
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
}

export interface BookingDetail {
  id: string;
  studioId: string;
  studioSlug: string;
  studioName: string;
  date: string;
  startMinutes: number;
  endMinutes: number;
  bufferMinutes: number;
  clientName: string;
  clientEmail: string;
  projectTitle: string;
  status: BookingStatus;
  totalCents: number;
  confirmationCode: string;
  createdAt: string;
  gearItems: BookingGearDetail[];
}

export interface StudioScheduleResponse {
  studio: StudioCatalogItem;
  date: string;
  bookings: BookingBlock[];
  maintenance: MaintenanceBlockItem[];
}

export interface GearStockUsage extends TimeRange {
  bufferMinutes: number;
  status: BookingStatus;
  quantity: number;
}

export interface GearStockReservation extends TimeRange {
  bufferMinutes: number;
  status: BookingStatus;
  gearItems: readonly { gearItemId: string; quantity: number }[];
}

export interface GearStockShortage {
  gearItemId: string;
  requested: number;
  available: number;
  totalStock: number;
}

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
