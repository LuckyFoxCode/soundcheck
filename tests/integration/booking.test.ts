import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SoundcheckDatabase } from '../../server/db/client';
import {
  bookingGear,
  bookings,
  gearItems,
  maintenanceBlocks,
  studios,
} from '../../server/db/schema';
import {
  createBooking,
  generateConfirmationCode,
  getBookingById,
  listBookings,
  updateBookingStatus,
} from '../../server/services/booking';
import { ServiceError } from '../../server/services/errors';
import { isSqliteBusyError, withWriteTransaction } from '../../server/services/transaction';
import {
  createFileTestDatabase,
  createTestDatabase,
  type TestDatabaseHandle,
} from '../helpers/test-db';

async function seedCatalog(db: SoundcheckDatabase): Promise<void> {
  await db.insert(studios).values([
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
      featuresJson: JSON.stringify(['Acoustic isolation']),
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
      featuresJson: JSON.stringify(['4 broadcast arms']),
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
      description: 'Inactive studio.',
      featuresJson: '[]',
      isActive: false,
    },
  ]);

  await db.insert(gearItems).values([
    {
      id: 'gear-u87',
      slug: 'neumann-u87-ai',
      name: 'Neumann U87 Ai',
      category: 'microphone',
      priceCents: 4500,
      billingUnit: 'flat',
      totalStock: 2,
      description: 'Flagship condenser microphone.',
      isActive: true,
    },
    {
      id: 'gear-engineer',
      slug: 'dedicated-audio-engineer',
      name: 'Audio Engineer',
      category: 'engineer',
      priceCents: 7500,
      billingUnit: 'hourly',
      totalStock: 1,
      description: 'On-site sound engineer.',
      isActive: true,
    },
    {
      id: 'gear-retired',
      slug: 'retired-mic',
      name: 'Retired Mic',
      category: 'microphone',
      priceCents: 1000,
      billingUnit: 'flat',
      totalStock: 3,
      description: 'Retired gear item.',
      isActive: false,
    },
  ]);
}

describe('server/services/transaction', () => {
  let handle: TestDatabaseHandle;

  beforeEach(async () => {
    handle = await createTestDatabase();
    await seedCatalog(handle.db);
  });

  afterEach(() => {
    handle.close();
  });

  it('detects SQLITE_BUSY, SQLITE_LOCKED, TRANSACTION_ACTIVE, and nested causes while ignoring ServiceError', () => {
    expect(isSqliteBusyError({ code: 'SQLITE_BUSY', message: 'busy' })).toBe(true);
    expect(isSqliteBusyError({ code: 'SQLITE_BUSY_SNAPSHOT', message: 'busy' })).toBe(true);
    expect(isSqliteBusyError({ code: 'SQLITE_LOCKED', message: 'locked' })).toBe(true);
    expect(isSqliteBusyError({ code: 'TRANSACTION_ACTIVE', message: 'active' })).toBe(true);
    expect(
      isSqliteBusyError(
        new Error('DrizzleQueryError', {
          cause: Object.assign(new Error('database is locked'), { code: 'SQLITE_BUSY' }),
        }),
      ),
    ).toBe(true);

    expect(isSqliteBusyError(new ServiceError('SLOT_CONFLICT', 'database is locked'))).toBe(false);
    expect(isSqliteBusyError(new Error('Unique constraint failed'))).toBe(false);
    expect(isSqliteBusyError(null)).toBe(false);
  });

  it('retries transient busy errors and succeeds once the lock clears', async () => {
    let attempts = 0;
    const fakeDb = {
      transaction: vi.fn(async (fn: (tx: unknown) => Promise<string>) => {
        attempts += 1;
        if (attempts < 3) {
          throw Object.assign(new Error('database is locked'), { code: 'SQLITE_BUSY' });
        }
        return fn({});
      }),
    } as unknown as SoundcheckDatabase;

    const result = await withWriteTransaction(fakeDb, async () => 'ok', {
      maxAttempts: 3,
      baseDelayMs: 1,
      maxJitterMs: 1,
    });

    expect(result).toBe('ok');
    expect(attempts).toBe(3);
  });

  it('throws DATABASE_BUSY after exhausting retries on persistent lock errors', async () => {
    const fakeDb = {
      transaction: vi.fn(async () => {
        throw Object.assign(new Error('SQLITE_BUSY: database is locked'), { code: 'SQLITE_BUSY' });
      }),
    } as unknown as SoundcheckDatabase;

    await expect(
      withWriteTransaction(fakeDb, async () => 'never', {
        maxAttempts: 2,
        baseDelayMs: 1,
        maxJitterMs: 0,
      }),
    ).rejects.toMatchObject({
      name: 'ServiceError',
      code: 'DATABASE_BUSY',
    } satisfies Partial<ServiceError>);

    expect(fakeDb.transaction).toHaveBeenCalledTimes(2);
  });

  it('never retries ServiceError', async () => {
    const fakeDb = {
      transaction: vi.fn(async () => {
        throw new ServiceError('SLOT_CONFLICT', 'Already booked');
      }),
    } as unknown as SoundcheckDatabase;

    await expect(
      withWriteTransaction(fakeDb, async () => 'never', {
        maxAttempts: 3,
        baseDelayMs: 1,
        maxJitterMs: 0,
      }),
    ).rejects.toMatchObject({
      name: 'ServiceError',
      code: 'SLOT_CONFLICT',
    } satisfies Partial<ServiceError>);

    expect(fakeDb.transaction).toHaveBeenCalledTimes(1);
  });

  it('rolls back database writes when an error is thrown inside the transaction', async () => {
    await expect(
      withWriteTransaction(handle.db, async (tx) => {
        await tx.insert(bookings).values({
          id: 'tx-rollback-booking',
          studioId: 'studio-vocal-a',
          date: '2026-12-29',
          startMinutes: 600,
          endMinutes: 660,
          bufferMinutes: 30,
          clientName: 'Rollback Test',
          clientEmail: 'rollback@example.com',
          projectTitle: '',
          status: 'confirmed',
          totalCents: 6500,
          confirmationCode: 'SC-ROLL-BACK',
        });

        throw new ServiceError('VALIDATION_ERROR', 'Abort transaction');
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    const remaining = await handle.db.select().from(bookings);
    expect(remaining).toHaveLength(0);
  });
});

describe('server/services/booking', () => {
  let handle: TestDatabaseHandle;

  beforeEach(async () => {
    handle = await createTestDatabase();
    await seedCatalog(handle.db);
  });

  afterEach(() => {
    handle.close();
  });

  it('calculates total server-side for studio rate, flat gear, and hourly gear with unique confirmation codes', async () => {
    const first = await createBooking(handle.db, {
      studioId: 'studio-vocal-a',
      date: '2026-12-29',
      startMinutes: 600, // 10:00
      endMinutes: 690, // 11:30 (1.5h)
      clientName: 'Maya Chen',
      clientEmail: 'maya@example.com',
      projectTitle: 'VO Session',
      gearItems: [
        { gearItemId: 'gear-u87', quantity: 1 }, // flat $45
        { gearItemId: 'gear-engineer', quantity: 1 }, // hourly $75 * 1.5h = $112.50
      ],
    });

    // Studio: 1.5h * $65 = $97.50 (9750) + U87 (4500) + Engineer (11250) = 25500
    expect(first.totalCents).toBe(25500);
    expect(first.status).toBe('confirmed');
    expect(first.bufferMinutes).toBe(30);
    expect(first.studioSlug).toBe('vocal-booth-a');
    expect(first.confirmationCode).toMatch(/^SC-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(first.gearItems).toEqual([
      expect.objectContaining({
        gearItemId: 'gear-engineer',
        quantity: 1,
        unitPriceCents: 7500,
        subtotalCents: 11250,
      }),
      expect.objectContaining({
        gearItemId: 'gear-u87',
        quantity: 1,
        unitPriceCents: 4500,
        subtotalCents: 4500,
      }),
    ]);

    const second = await createBooking(handle.db, {
      studioId: 'studio-vocal-a',
      date: '2026-12-29',
      startMinutes: 720, // 12:00 (starts exactly after 11:30 + 30m buffer)
      endMinutes: 780, // 13:00
      clientName: 'Devon Brooks',
      clientEmail: 'devon@example.com',
      projectTitle: '',
      gearItems: [],
    });

    expect(second.totalCents).toBe(6500);
    expect(second.confirmationCode).not.toBe(first.confirmationCode);
    expect(generateConfirmationCode()).toMatch(/^SC-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  });

  it('rejects overlaps with existing bookings, turnaround buffers, and maintenance blocks', async () => {
    await createBooking(handle.db, {
      studioId: 'studio-vocal-a',
      date: '2026-12-29',
      startMinutes: 660, // 11:00
      endMinutes: 720, // 12:00 (+ 30m buffer until 12:30)
      clientName: 'Existing Client',
      clientEmail: 'existing@example.com',
      projectTitle: '',
      gearItems: [],
    });

    await handle.db.insert(maintenanceBlocks).values({
      id: 'maint-1',
      studioId: 'studio-vocal-a',
      date: '2026-12-29',
      startMinutes: 900, // 15:00
      endMinutes: 960, // 16:00
      reason: 'Preamp calibration',
    });

    // Direct booking overlap
    await expect(
      createBooking(handle.db, {
        studioId: 'studio-vocal-a',
        date: '2026-12-29',
        startMinutes: 690,
        endMinutes: 750,
        clientName: 'Overlap',
        clientEmail: 'overlap@example.com',
        projectTitle: '',
        gearItems: [],
      }),
    ).rejects.toMatchObject({
      code: 'SLOT_CONFLICT',
      details: { reason: 'booking' },
    });

    // Candidate starts inside existing booking's trailing 30m buffer (12:00-12:30)
    await expect(
      createBooking(handle.db, {
        studioId: 'studio-vocal-a',
        date: '2026-12-29',
        startMinutes: 720,
        endMinutes: 780,
        clientName: 'Trailing Buffer',
        clientEmail: 'trailing@example.com',
        projectTitle: '',
        gearItems: [],
      }),
    ).rejects.toMatchObject({
      code: 'SLOT_CONFLICT',
      details: { reason: 'buffer' },
    });

    // Candidate's own trailing 30m buffer (10:30-11:00) overlaps existing booking at 11:00 -> 10:00-11:00 conflicts
    await expect(
      createBooking(handle.db, {
        studioId: 'studio-vocal-a',
        date: '2026-12-29',
        startMinutes: 600,
        endMinutes: 660,
        clientName: 'Leading Buffer',
        clientEmail: 'leading@example.com',
        projectTitle: '',
        gearItems: [],
      }),
    ).rejects.toMatchObject({
      code: 'SLOT_CONFLICT',
      details: { reason: 'buffer' },
    });

    // Overlaps maintenance block
    await expect(
      createBooking(handle.db, {
        studioId: 'studio-vocal-a',
        date: '2026-12-29',
        startMinutes: 870,
        endMinutes: 930,
        clientName: 'Maint Conflict',
        clientEmail: 'maint@example.com',
        projectTitle: '',
        gearItems: [],
      }),
    ).rejects.toMatchObject({
      code: 'SLOT_CONFLICT',
      details: { reason: 'maintenance' },
    });
  });

  it('enforces shared gear stock across different studios including turnaround buffer windows', async () => {
    // Vocal Booth A reserves both U87 mics (totalStock = 2) for 10:00-11:00 (+ buffer until 11:30)
    await createBooking(handle.db, {
      studioId: 'studio-vocal-a',
      date: '2026-12-29',
      startMinutes: 600,
      endMinutes: 660,
      clientName: 'Room A Client',
      clientEmail: 'rooma@example.com',
      projectTitle: '',
      gearItems: [{ gearItemId: 'gear-u87', quantity: 2 }],
    });

    // Podcast Lab B tries to borrow 1 U87 at 11:00-12:00 (overlaps Room A's 11:00-11:30 buffer)
    await expect(
      createBooking(handle.db, {
        studioId: 'studio-podcast-b',
        date: '2026-12-29',
        startMinutes: 660,
        endMinutes: 720,
        clientName: 'Room B Client',
        clientEmail: 'roomb@example.com',
        projectTitle: '',
        gearItems: [{ gearItemId: 'gear-u87', quantity: 1 }],
      }),
    ).rejects.toMatchObject({
      code: 'INSUFFICIENT_GEAR_STOCK',
      details: {
        shortages: [{ gearItemId: 'gear-u87', requested: 1, available: 0, totalStock: 2 }],
      },
    });

    // No orphan rows persisted after shortage rejection
    const storedBookings = await handle.db.select().from(bookings);
    expect(storedBookings).toHaveLength(1);

    // Podcast Lab B succeeds at 11:30-12:30 once Room A's buffer expires
    const allowed = await createBooking(handle.db, {
      studioId: 'studio-podcast-b',
      date: '2026-12-29',
      startMinutes: 690,
      endMinutes: 750,
      clientName: 'Room B Client',
      clientEmail: 'roomb@example.com',
      projectTitle: '',
      gearItems: [{ gearItemId: 'gear-u87', quantity: 2 }],
    });

    expect(allowed.studioId).toBe('studio-podcast-b');
    expect(allowed.gearItems[0]?.quantity).toBe(2);
  });

  it('rejects inactive studios, unavailable gear, and invalid ranges without leaving partial rows', async () => {
    await expect(
      createBooking(handle.db, {
        studioId: 'studio-archived',
        date: '2026-12-29',
        startMinutes: 600,
        endMinutes: 660,
        clientName: 'Archived',
        clientEmail: 'archived@example.com',
        projectTitle: '',
        gearItems: [],
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    await expect(
      createBooking(handle.db, {
        studioId: 'studio-vocal-a',
        date: '2026-12-29',
        startMinutes: 600,
        endMinutes: 660,
        clientName: 'Retired Gear',
        clientEmail: 'retired@example.com',
        projectTitle: '',
        gearItems: [{ gearItemId: 'gear-retired', quantity: 1 }],
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    await expect(
      createBooking(handle.db, {
        studioId: 'studio-vocal-a',
        date: '2026-12-29',
        startMinutes: 600,
        endMinutes: 630, // less than 60m minimum
        clientName: 'Too Short',
        clientEmail: 'short@example.com',
        projectTitle: '',
        gearItems: [],
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    expect(await handle.db.select().from(bookings)).toHaveLength(0);
    expect(await handle.db.select().from(bookingGear)).toHaveLength(0);
  });

  it('retrieves bookings by id or confirmationCode and preserves unitPriceCents snapshots', async () => {
    const created = await createBooking(handle.db, {
      studioId: 'studio-vocal-a',
      date: '2026-12-29',
      startMinutes: 600,
      endMinutes: 660,
      clientName: 'Maya Chen',
      clientEmail: 'maya@example.com',
      projectTitle: 'Snapshot Test',
      gearItems: [{ gearItemId: 'gear-u87', quantity: 1 }],
    });

    // Owner increases catalog price after booking was created
    await handle.db.update(gearItems).set({ priceCents: 9900 }).where(eq(gearItems.id, 'gear-u87'));

    const byId = await getBookingById(handle.db, created.id);
    const byCode = await getBookingById(handle.db, created.confirmationCode.toLowerCase());

    expect(byId.id).toBe(created.id);
    expect(byCode.id).toBe(created.id);
    expect(byCode.gearItems[0]?.unitPriceCents).toBe(4500);
    expect(byCode.gearItems[0]?.subtotalCents).toBe(4500);

    await expect(getBookingById(handle.db, 'SC-DOES-NOT-EXIST')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('lists bookings in chronological order with optional date, studioId, and status filters', async () => {
    const b1 = await createBooking(handle.db, {
      studioId: 'studio-podcast-b',
      date: '2026-12-30',
      startMinutes: 720,
      endMinutes: 780,
      clientName: 'Later Day',
      clientEmail: 'later@example.com',
      projectTitle: '',
      gearItems: [{ gearItemId: 'gear-u87', quantity: 1 }],
    });

    const b2 = await createBooking(handle.db, {
      studioId: 'studio-vocal-a',
      date: '2026-12-29',
      startMinutes: 600,
      endMinutes: 660,
      clientName: 'Earlier Day',
      clientEmail: 'earlier@example.com',
      projectTitle: '',
      gearItems: [],
    });

    await updateBookingStatus(handle.db, b1.id, 'pending');

    const all = await listBookings(handle.db);
    expect(all.map((item) => item.id)).toEqual([b2.id, b1.id]);

    const pendingOnly = await listBookings(handle.db, { status: 'pending' });
    expect(pendingOnly.map((item) => item.id)).toEqual([b1.id]);
    expect(pendingOnly[0]?.gearItems).toHaveLength(1);

    const vocalOnDec29 = await listBookings(handle.db, {
      date: '2026-12-29',
      studioId: 'studio-vocal-a',
    });
    expect(vocalOnDec29.map((item) => item.id)).toEqual([b2.id]);
  });

  it('re-validates slot and shared gear stock transactionally when reactivating a cancelled booking', async () => {
    const original = await createBooking(handle.db, {
      studioId: 'studio-vocal-a',
      date: '2026-12-29',
      startMinutes: 600,
      endMinutes: 660,
      clientName: 'Original Client',
      clientEmail: 'orig@example.com',
      projectTitle: '',
      gearItems: [{ gearItemId: 'gear-engineer', quantity: 1 }],
    });

    const cancelled = await updateBookingStatus(handle.db, original.id, 'cancelled');
    expect(cancelled.status).toBe('cancelled');

    // Another studio claims the only Audio Engineer during 10:00-11:00
    const roomB = await createBooking(handle.db, {
      studioId: 'studio-podcast-b',
      date: '2026-12-29',
      startMinutes: 600,
      endMinutes: 660,
      clientName: 'Podcast Client',
      clientEmail: 'podcast@example.com',
      projectTitle: '',
      gearItems: [{ gearItemId: 'gear-engineer', quantity: 1 }],
    });

    // Reactivating original fails because shared gear stock is now depleted
    await expect(updateBookingStatus(handle.db, original.id, 'confirmed')).rejects.toMatchObject({
      code: 'INSUFFICIENT_GEAR_STOCK',
    });

    // Free the engineer by cancelling roomB, then occupy Vocal Booth A slot with another booking
    await updateBookingStatus(handle.db, roomB.id, 'cancelled');
    const roomAReplacement = await createBooking(handle.db, {
      studioId: 'studio-vocal-a',
      date: '2026-12-29',
      startMinutes: 600,
      endMinutes: 660,
      clientName: 'Replacement Client',
      clientEmail: 'replacement@example.com',
      projectTitle: '',
      gearItems: [],
    });

    // Reactivating original fails because the studio slot is now occupied
    await expect(updateBookingStatus(handle.db, original.id, 'pending')).rejects.toMatchObject({
      code: 'SLOT_CONFLICT',
      details: { reason: 'booking' },
    });

    // Free the studio slot and reactivate -> succeeds
    await updateBookingStatus(handle.db, roomAReplacement.id, 'cancelled');
    const reactivated = await updateBookingStatus(handle.db, original.id, 'confirmed');
    expect(reactivated.status).toBe('confirmed');
  });
});

describe('server/services/booking concurrency (multi-connection libSQL)', () => {
  let handle: TestDatabaseHandle;

  beforeEach(async () => {
    handle = await createFileTestDatabase();
    await seedCatalog(handle.db);
  });

  afterEach(() => {
    handle.close();
  });

  it('prevents double-booking the same studio slot under concurrent Promise.all requests', async () => {
    const results = await Promise.allSettled([
      createBooking(handle.db, {
        studioId: 'studio-vocal-a',
        date: '2026-12-29',
        startMinutes: 600,
        endMinutes: 690,
        clientName: 'Client One',
        clientEmail: 'one@example.com',
        projectTitle: 'Session 1',
        gearItems: [],
      }),
      createBooking(handle.db, {
        studioId: 'studio-vocal-a',
        date: '2026-12-29',
        startMinutes: 630,
        endMinutes: 720,
        clientName: 'Client Two',
        clientEmail: 'two@example.com',
        projectTitle: 'Session 2',
        gearItems: [],
      }),
    ]);

    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.reason).toBeInstanceOf(ServiceError);
    expect((rejected[0]?.reason as ServiceError).code).toBe('SLOT_CONFLICT');

    const stored = await handle.db.select().from(bookings);
    expect(stored).toHaveLength(1);
  });

  it('prevents overselling shared gear stock across different studios under concurrent Promise.all requests', async () => {
    const results = await Promise.allSettled([
      createBooking(handle.db, {
        studioId: 'studio-vocal-a',
        date: '2026-12-29',
        startMinutes: 600,
        endMinutes: 660,
        clientName: 'Vocal Client',
        clientEmail: 'vocal@example.com',
        projectTitle: 'Vocal Track',
        gearItems: [{ gearItemId: 'gear-engineer', quantity: 1 }],
      }),
      createBooking(handle.db, {
        studioId: 'studio-podcast-b',
        date: '2026-12-29',
        startMinutes: 630,
        endMinutes: 690,
        clientName: 'Podcast Client',
        clientEmail: 'podcast@example.com',
        projectTitle: 'Podcast Episode',
        gearItems: [{ gearItemId: 'gear-engineer', quantity: 1 }],
      }),
    ]);

    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]?.reason).toBeInstanceOf(ServiceError);
    expect((rejected[0]?.reason as ServiceError).code).toBe('INSUFFICIENT_GEAR_STOCK');

    const stored = await handle.db.select().from(bookings);
    expect(stored).toHaveLength(1);
  });
});
