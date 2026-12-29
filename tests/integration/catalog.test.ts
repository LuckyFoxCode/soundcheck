import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bookings, gearItems, maintenanceBlocks, studios } from '../../server/db/schema';
import {
  getStudioBySlug,
  getStudioSchedule,
  listGear,
  listStudios,
} from '../../server/services/catalog';
import { ServiceError } from '../../server/services/errors';
import { createTestDatabase, type TestDatabaseHandle } from '../helpers/test-db';

describe('server/services/catalog', () => {
  let handle: TestDatabaseHandle;

  beforeEach(async () => {
    handle = await createTestDatabase();

    await handle.db.insert(studios).values([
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
        description: 'Dry vocal tracking room.',
        featuresJson: JSON.stringify(['Acoustic isolation', 'Talkback system']),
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
        description: 'Multi-guest audio suite.',
        featuresJson: 'not-valid-json',
        isActive: true,
      },
      {
        id: 'studio-video-c',
        slug: 'video-podcast-suite-c',
        name: 'Video-Podcast Suite C',
        subtitle: 'Multi-cam production stage',
        format: 'video',
        imageUrl: '/images/video-c.jpg',
        hourlyRateCents: 16000,
        capacity: 6,
        turnaroundMinutes: 30,
        description: 'Full video-podcast stage.',
        featuresJson: JSON.stringify({ invalid: true }),
        isActive: true,
      },
      {
        id: 'studio-archived',
        slug: 'archived-room',
        name: 'Archived Room',
        subtitle: 'Offline',
        format: 'vocal',
        imageUrl: null,
        hourlyRateCents: 5000,
        capacity: 2,
        turnaroundMinutes: 30,
        description: 'Inactive room.',
        featuresJson: '[]',
        isActive: false,
      },
    ]);

    await handle.db.insert(gearItems).values([
      {
        id: 'gear-sm7b',
        slug: 'shure-sm7b',
        name: 'Shure SM7B',
        category: 'microphone',
        priceCents: 1500,
        billingUnit: 'flat',
        totalStock: 6,
        description: 'Broadcast mic.',
        isActive: true,
      },
      {
        id: 'gear-retired',
        slug: 'retired-mic',
        name: 'Retired Mic',
        category: 'microphone',
        priceCents: 1000,
        billingUnit: 'flat',
        totalStock: 0,
        description: 'Inactive item.',
        isActive: false,
      },
    ]);
  });

  afterEach(() => {
    handle.close();
  });

  it('lists only active studios ordered by rate and supports format, capacity, and maxRate filters', async () => {
    const all = await listStudios(handle.db);
    expect(all.map((studio) => studio.slug)).toEqual([
      'vocal-booth-a',
      'podcast-lab-b',
      'video-podcast-suite-c',
    ]);
    expect(all[0]?.features).toEqual(['Acoustic isolation', 'Talkback system']);
    expect(all[1]?.features).toEqual([]);
    expect(all[2]?.features).toEqual([]);
    expect(all[2]?.imageUrl).toBe('/images/video-c.jpg');

    const filtered = await listStudios(handle.db, {
      format: 'podcast',
      capacity: 4,
      maxRate: 100,
    });
    expect(filtered.map((studio) => studio.slug)).toEqual(['podcast-lab-b']);
  });

  it('returns active studio by slug and throws ServiceError NOT_FOUND for missing or inactive rooms', async () => {
    const studio = await getStudioBySlug(handle.db, 'vocal-booth-a');
    expect(studio.id).toBe('studio-vocal-a');

    await expect(getStudioBySlug(handle.db, 'archived-room')).rejects.toMatchObject({
      name: 'ServiceError',
      code: 'NOT_FOUND',
    } satisfies Partial<ServiceError>);

    await expect(getStudioBySlug(handle.db, 'does-not-exist')).rejects.toBeInstanceOf(ServiceError);
  });

  it('lists active gear by default and includes inactive gear for owner view', async () => {
    const activeOnly = await listGear(handle.db);
    expect(activeOnly.map((item) => item.id)).toEqual(['gear-sm7b']);

    const withInactive = await listGear(handle.db, { includeInactive: true });
    expect(withInactive.map((item) => item.id)).toEqual(['gear-retired', 'gear-sm7b']);
  });

  it('returns daily studio schedule excluding cancelled bookings and other dates', async () => {
    await handle.db.insert(bookings).values([
      {
        id: 'b-confirmed',
        studioId: 'studio-vocal-a',
        date: '2026-12-29',
        startMinutes: 600,
        endMinutes: 690,
        bufferMinutes: 30,
        clientName: 'Maya Chen',
        clientEmail: 'maya@example.com',
        projectTitle: 'VO Session',
        status: 'confirmed',
        totalCents: 9750,
        confirmationCode: 'SC-TEST-1',
      },
      {
        id: 'b-cancelled',
        studioId: 'studio-vocal-a',
        date: '2026-12-29',
        startMinutes: 720,
        endMinutes: 780,
        bufferMinutes: 30,
        clientName: 'Cancelled User',
        clientEmail: 'cancel@example.com',
        projectTitle: '',
        status: 'cancelled',
        totalCents: 6500,
        confirmationCode: 'SC-TEST-2',
      },
      {
        id: 'b-other-day',
        studioId: 'studio-vocal-a',
        date: '2026-12-30',
        startMinutes: 600,
        endMinutes: 660,
        bufferMinutes: 30,
        clientName: 'Next Day',
        clientEmail: 'next@example.com',
        projectTitle: '',
        status: 'confirmed',
        totalCents: 6500,
        confirmationCode: 'SC-TEST-3',
      },
    ]);

    await handle.db.insert(maintenanceBlocks).values({
      id: 'm-1',
      studioId: 'studio-vocal-a',
      date: '2026-12-29',
      startMinutes: 840,
      endMinutes: 900,
      reason: 'Preamp calibration',
    });

    const schedule = await getStudioSchedule(handle.db, 'vocal-booth-a', '2026-12-29');
    expect(schedule.studio.slug).toBe('vocal-booth-a');
    expect(schedule.date).toBe('2026-12-29');
    expect(schedule.bookings).toEqual([
      { startMinutes: 600, endMinutes: 690, bufferMinutes: 30, status: 'confirmed' },
    ]);
    expect(schedule.maintenance).toHaveLength(1);
    expect(schedule.maintenance[0]).toMatchObject({
      id: 'm-1',
      startMinutes: 840,
      endMinutes: 900,
      reason: 'Preamp calibration',
    });
    expect(typeof schedule.maintenance[0]?.createdAt).toBe('string');
  });
});
