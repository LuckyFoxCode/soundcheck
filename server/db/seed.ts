import 'dotenv/config';
import { createDatabase } from './client';
import { gearItems, studios } from './schema';

const SEED_STUDIOS = [
  {
    id: 'studio-vocal-a',
    slug: 'vocal-booth-a',
    name: 'Vocal Booth A',
    subtitle: 'Dead-room isolation suite',
    hourlyRateCents: 6500,
    capacity: 2,
    turnaroundMinutes: 30,
    description:
      'Compact acoustically treated booth engineered for voiceover, solo narration, and dry vocal tracking.',
    featuresJson: JSON.stringify(['Acoustic isolation', 'Headphone cue box', 'Talkback system']),
    isActive: true,
  },
  {
    id: 'studio-podcast-b',
    slug: 'podcast-lab-b',
    name: 'Podcast Lab B',
    subtitle: '4-mic roundtable room',
    hourlyRateCents: 9500,
    capacity: 4,
    turnaroundMinutes: 30,
    description:
      'Dedicated multi-guest audio room tuned for natural speech presence, interview shows, and live-to-tape episodes.',
    featuresJson: JSON.stringify(['4 broadcast arms', 'Rodecaster Pro II', 'Closed-back monitors']),
    isActive: true,
  },
  {
    id: 'studio-video-c',
    slug: 'video-podcast-suite-c',
    name: 'Video-Podcast Suite C',
    subtitle: 'Multi-cam production stage',
    hourlyRateCents: 16000,
    capacity: 6,
    turnaroundMinutes: 30,
    description:
      'Full video-podcast stage with soft key lighting grid, clean acoustic backdrop, and dual-row seating for panels.',
    featuresJson: JSON.stringify(['3-angle camera grid', 'DMX key lighting', 'Greenroom lounge']),
    isActive: true,
  },
] as const;

const SEED_GEAR = [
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
] as const;

async function main(): Promise<void> {
  const url = process.env.TURSO_DATABASE_URL || 'file:data/dev.db';
  const authToken = process.env.TURSO_AUTH_TOKEN || undefined;
  const db = createDatabase(url, authToken);

  for (const studio of SEED_STUDIOS) {
    await db.insert(studios).values(studio).onConflictDoNothing({ target: studios.id });
  }

  for (const item of SEED_GEAR) {
    await db.insert(gearItems).values(item).onConflictDoNothing({ target: gearItems.id });
  }

  console.log(
    `Seed complete: ensured ${SEED_STUDIOS.length} studios and ${SEED_GEAR.length} gear items.`,
  );
}

main().catch((error: unknown) => {
  console.error('Failed to seed database:', error);
  process.exitCode = 1;
});
