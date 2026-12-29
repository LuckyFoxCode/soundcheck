import 'dotenv/config';
import { openDatabase } from './client';
import { bookingGear, bookings, gearItems, maintenanceBlocks, studios } from './schema';

const SEED_STUDIOS = [
  {
    id: 'studio-vocal-a',
    slug: 'vocal-booth-a',
    name: 'Vocal Booth A',
    subtitle: 'Dead-room isolation suite',
    format: 'vocal',
    imageUrl: null,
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
    format: 'podcast',
    imageUrl: null,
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
    format: 'video',
    imageUrl: null,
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

function getTodayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildSeedSchedule(date: string) {
  const demoBookings = [
    {
      id: 'seed-booking-vocal-1',
      studioId: 'studio-vocal-a',
      date,
      startMinutes: 600, // 10:00
      endMinutes: 690, // 11:30
      bufferMinutes: 30,
      clientName: 'Maya Chen',
      clientEmail: 'maya@artsdistrictaudio.example',
      projectTitle: 'Audiobook Chapter 12 VO',
      status: 'confirmed' as const,
      totalCents: 14250, // 1.5h * $65 + 1x U87 ($45)
      confirmationCode: 'SC-VOCL-1001',
    },
    {
      id: 'seed-booking-vocal-2',
      studioId: 'studio-vocal-a',
      date,
      startMinutes: 1020, // 17:00
      endMinutes: 1140, // 19:00
      bufferMinutes: 30,
      clientName: 'Devon Brooks',
      clientEmail: 'devon@echopost.example',
      projectTitle: 'Commercial ADR Pickup',
      status: 'confirmed' as const,
      totalCents: 14500, // 2h * $65 + 1x SM7B ($15)
      confirmationCode: 'SC-VOCL-1002',
    },
    {
      id: 'seed-booking-podcast-1',
      studioId: 'studio-podcast-b',
      date,
      startMinutes: 570, // 09:30
      endMinutes: 690, // 11:30
      bufferMinutes: 30,
      clientName: 'Elena Rostova',
      clientEmail: 'elena@signalcast.example',
      projectTitle: 'Signal Dispatch Ep. 42',
      status: 'confirmed' as const,
      totalCents: 22000, // 2h * $95 + 2x SM7B ($30)
      confirmationCode: 'SC-PODL-2001',
    },
    {
      id: 'seed-booking-podcast-2',
      studioId: 'studio-podcast-b',
      date,
      startMinutes: 810, // 13:30
      endMinutes: 930, // 15:30
      bufferMinutes: 30,
      clientName: 'Marcus Vance',
      clientEmail: 'marcus@westcoastpods.example',
      projectTitle: 'Founder Roundtable Interview',
      status: 'pending' as const,
      totalCents: 34000, // 2h * $95 + 1x Engineer (2h * $75)
      confirmationCode: 'SC-PODL-2002',
    },
    {
      id: 'seed-booking-video-1',
      studioId: 'studio-video-c',
      date,
      startMinutes: 660, // 11:00
      endMinutes: 840, // 14:00
      bufferMinutes: 30,
      clientName: 'Sofia Alvarez',
      clientEmail: 'sofia@frameandsound.example',
      projectTitle: 'Creator Economy Live Panel',
      status: 'confirmed' as const,
      totalCents: 62500, // 3h * $160 + 2x FX3 ($110) + 1x Aputure ($35)
      confirmationCode: 'SC-VIDS-3001',
    },
    {
      id: 'seed-booking-video-2',
      studioId: 'studio-video-c',
      date,
      startMinutes: 960, // 16:00
      endMinutes: 1110, // 18:30
      bufferMinutes: 30,
      clientName: 'Liam OConnor',
      clientEmail: 'liam@launchnotes.example',
      projectTitle: 'Product Teardown Video Cast',
      status: 'confirmed' as const,
      totalCents: 64250, // 2.5h * $160 + 1x FX3 ($55) + 1x Engineer (2.5h * $75)
      confirmationCode: 'SC-VIDS-3002',
    },
  ];

  const demoBookingGear = [
    {
      bookingId: 'seed-booking-vocal-1',
      gearItemId: 'gear-u87',
      quantity: 1,
      unitPriceCents: 4500,
    },
    {
      bookingId: 'seed-booking-vocal-2',
      gearItemId: 'gear-sm7b',
      quantity: 1,
      unitPriceCents: 1500,
    },
    {
      bookingId: 'seed-booking-podcast-1',
      gearItemId: 'gear-sm7b',
      quantity: 2,
      unitPriceCents: 1500,
    },
    {
      bookingId: 'seed-booking-podcast-2',
      gearItemId: 'gear-engineer',
      quantity: 1,
      unitPriceCents: 7500,
    },
    {
      bookingId: 'seed-booking-video-1',
      gearItemId: 'gear-cam-4k',
      quantity: 2,
      unitPriceCents: 5500,
    },
    {
      bookingId: 'seed-booking-video-1',
      gearItemId: 'gear-light-kit',
      quantity: 1,
      unitPriceCents: 3500,
    },
    {
      bookingId: 'seed-booking-video-2',
      gearItemId: 'gear-cam-4k',
      quantity: 1,
      unitPriceCents: 5500,
    },
    {
      bookingId: 'seed-booking-video-2',
      gearItemId: 'gear-engineer',
      quantity: 1,
      unitPriceCents: 7500,
    },
  ];

  const demoMaintenance = [
    {
      id: 'seed-maint-vocal-1',
      studioId: 'studio-vocal-a',
      date,
      startMinutes: 840, // 14:00
      endMinutes: 900, // 15:00
      reason: 'Vocal mic preamp calibration',
    },
    {
      id: 'seed-maint-podcast-1',
      studioId: 'studio-podcast-b',
      date,
      startMinutes: 990, // 16:30
      endMinutes: 1050, // 17:30
      reason: 'Patchbay routing & cue mix check',
    },
    {
      id: 'seed-maint-video-1',
      studioId: 'studio-video-c',
      date,
      startMinutes: 540, // 09:00
      endMinutes: 600, // 10:00
      reason: 'DMX lighting grid rig check',
    },
  ];

  return { demoBookings, demoBookingGear, demoMaintenance };
}

async function main(): Promise<void> {
  const url = process.env.TURSO_DATABASE_URL || 'file:data/dev.db';
  const authToken = process.env.TURSO_AUTH_TOKEN || undefined;
  const { db, client } = openDatabase(url, authToken);

  try {
    for (const studio of SEED_STUDIOS) {
      await db
        .insert(studios)
        .values(studio)
        .onConflictDoUpdate({
          target: studios.id,
          set: { format: studio.format },
        });
    }

    for (const item of SEED_GEAR) {
      await db.insert(gearItems).values(item).onConflictDoNothing({ target: gearItems.id });
    }

    const today = getTodayIsoDate();
    const { demoBookings, demoBookingGear, demoMaintenance } = buildSeedSchedule(today);

    for (const booking of demoBookings) {
      await db.insert(bookings).values(booking).onConflictDoNothing({ target: bookings.id });
    }

    for (const entry of demoBookingGear) {
      await db
        .insert(bookingGear)
        .values(entry)
        .onConflictDoNothing({ target: [bookingGear.bookingId, bookingGear.gearItemId] });
    }

    for (const block of demoMaintenance) {
      await db
        .insert(maintenanceBlocks)
        .values(block)
        .onConflictDoNothing({ target: maintenanceBlocks.id });
    }

    console.log(
      `Seed complete (${today}): ensured ${SEED_STUDIOS.length} studios, ${SEED_GEAR.length} gear items, ${demoBookings.length} bookings, and ${demoMaintenance.length} maintenance blocks.`,
    );
  } finally {
    client.close();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to seed database:', error);
  process.exitCode = 1;
});
