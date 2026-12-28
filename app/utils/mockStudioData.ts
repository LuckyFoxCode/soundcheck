import type { GearBillingUnit, ScheduleBlocks } from '#shared/types/booking';

export type StudioFormat = 'vocal' | 'podcast' | 'video';
export type GearCategory = 'microphone' | 'camera' | 'lighting' | 'engineer';

export interface StudioCatalogItem {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  format: StudioFormat;
  hourlyRateCents: number;
  capacity: number;
  turnaroundMinutes: number;
  description: string;
  features: readonly string[];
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

const VOCAL_BOOTH_A: StudioCatalogItem = {
  id: 'studio-vocal-a',
  slug: 'vocal-booth-a',
  name: 'Vocal Booth A',
  subtitle: 'Dead-room isolation suite',
  format: 'vocal',
  hourlyRateCents: 6500,
  capacity: 2,
  turnaroundMinutes: 30,
  description:
    'Compact acoustically treated booth engineered for voiceover, solo narration, and dry vocal tracking.',
  features: ['Acoustic isolation', 'Headphone cue box', 'Talkback system'],
  isActive: true,
};

const PODCAST_LAB_B: StudioCatalogItem = {
  id: 'studio-podcast-b',
  slug: 'podcast-lab-b',
  name: 'Podcast Lab B',
  subtitle: '4-mic roundtable room',
  format: 'podcast',
  hourlyRateCents: 9500,
  capacity: 4,
  turnaroundMinutes: 30,
  description:
    'Dedicated multi-guest audio room tuned for natural speech presence, interview shows, and live-to-tape episodes.',
  features: ['4 broadcast arms', 'Rodecaster Pro II', 'Closed-back monitors'],
  isActive: true,
};

const VIDEO_PODCAST_SUITE_C: StudioCatalogItem = {
  id: 'studio-video-c',
  slug: 'video-podcast-suite-c',
  name: 'Video-Podcast Suite C',
  subtitle: 'Multi-cam production stage',
  format: 'video',
  hourlyRateCents: 16000,
  capacity: 6,
  turnaroundMinutes: 30,
  description:
    'Full video-podcast stage with soft key lighting grid, clean acoustic backdrop, and dual-row seating for panels.',
  features: ['3-angle camera grid', 'DMX key lighting', 'Greenroom lounge'],
  isActive: true,
};

export const DEFAULT_STUDIO: StudioCatalogItem = VOCAL_BOOTH_A;
export const DEFAULT_STUDIO_SLUG = DEFAULT_STUDIO.slug;

export const MOCK_STUDIOS: readonly StudioCatalogItem[] = [
  VOCAL_BOOTH_A,
  PODCAST_LAB_B,
  VIDEO_PODCAST_SUITE_C,
];

export const MOCK_GEAR: readonly GearCatalogItem[] = [
  {
    id: 'gear-sm7b',
    slug: 'shure-sm7b',
    name: 'Shure SM7B',
    category: 'microphone',
    priceCents: 1500,
    billingUnit: 'flat',
    totalStock: 6,
    description: 'Dynamic broadcast microphone with inline preamp gain stage.',
    isActive: true,
  },
  {
    id: 'gear-u87',
    slug: 'neumann-u87-ai',
    name: 'Neumann U87 Ai',
    category: 'microphone',
    priceCents: 4500,
    billingUnit: 'flat',
    totalStock: 2,
    description: 'Large-diaphragm condenser for flagship vocal and narration capture.',
    isActive: true,
  },
  {
    id: 'gear-cam-4k',
    slug: 'sony-fx3-4k-cam',
    name: 'Sony FX3 4K Camera',
    category: 'camera',
    priceCents: 5500,
    billingUnit: 'flat',
    totalStock: 3,
    description: 'Cinema-line 4K body with 24-70mm lens, tripod, and SDI feed.',
    isActive: true,
  },
  {
    id: 'gear-light-kit',
    slug: 'aputure-bi-color-kit',
    name: 'Aputure Bi-Color Light Kit',
    category: 'lighting',
    priceCents: 3500,
    billingUnit: 'flat',
    totalStock: 2,
    description: 'Dual softbox LED kit with diffusion domes and grid control.',
    isActive: true,
  },
  {
    id: 'gear-engineer',
    slug: 'dedicated-audio-engineer',
    name: 'Audio Engineer',
    category: 'engineer',
    priceCents: 7500,
    billingUnit: 'hourly',
    totalStock: 2,
    description: 'On-site technician for gain staging, live switching, and multitrack backup.',
    isActive: true,
  },
];

// Deterministic pre-seeded schedule blocks for Phase 2 UI development (replaced by Nitro API in Phase 3).
const MOCK_SCHEDULE_BY_SLUG: Record<string, ScheduleBlocks> = {
  'vocal-booth-a': {
    bookings: [
      { startMinutes: 600, endMinutes: 690, bufferMinutes: 30, status: 'confirmed' }, // 10:00-11:30 + 30m buffer
      { startMinutes: 1020, endMinutes: 1140, bufferMinutes: 30, status: 'confirmed' }, // 17:00-19:00 + 30m buffer
    ],
    maintenance: [
      { startMinutes: 840, endMinutes: 900 }, // 14:00-15:00 mic calibration
    ],
  },
  'podcast-lab-b': {
    bookings: [
      { startMinutes: 570, endMinutes: 690, bufferMinutes: 30, status: 'confirmed' }, // 09:30-11:30 + 30m buffer
      { startMinutes: 810, endMinutes: 930, bufferMinutes: 30, status: 'pending' }, // 13:30-15:30 + 30m buffer
    ],
    maintenance: [
      { startMinutes: 990, endMinutes: 1050 }, // 16:30-17:30 patchbay check
    ],
  },
  'video-podcast-suite-c': {
    bookings: [
      { startMinutes: 660, endMinutes: 840, bufferMinutes: 30, status: 'confirmed' }, // 11:00-14:00 + 30m buffer
      { startMinutes: 960, endMinutes: 1110, bufferMinutes: 30, status: 'confirmed' }, // 16:00-18:30 + 30m buffer
    ],
    maintenance: [
      { startMinutes: 540, endMinutes: 600 }, // 09:00-10:00 lighting grid rig
    ],
  },
};

export function findMockStudioBySlug(slug: string): StudioCatalogItem | undefined {
  return MOCK_STUDIOS.find((studio) => studio.slug === slug && studio.isActive);
}

export function findMockGearById(id: string): GearCatalogItem | undefined {
  return MOCK_GEAR.find((item) => item.id === id && item.isActive);
}

export function getMockScheduleBlocks(studioSlug: string): ScheduleBlocks {
  const blocks = MOCK_SCHEDULE_BY_SLUG[studioSlug];
  if (!blocks) {
    return { bookings: [], maintenance: [] };
  }

  return {
    bookings: blocks.bookings.map((booking) => ({ ...booking })),
    maintenance: blocks.maintenance.map((block) => ({ ...block })),
  };
}

export function getDefaultBookingDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
