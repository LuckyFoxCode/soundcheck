import { randomBytes, randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, ne, or, type SQL } from 'drizzle-orm';
import { findGearStockShortages } from '#shared/domain/gear-stock';
import { calculateBookingTotal } from '#shared/domain/pricing';
import { findRangeConflict } from '#shared/domain/slots';
import type { CreateBookingInput, ListBookingsQuery } from '#shared/schemas/booking';
import type {
  BookingBlock,
  BookingDetail,
  BookingGearDetail,
  BookingStatus,
  GearStockReservation,
  SlotConflictReason,
} from '#shared/types/booking';
import type { SoundcheckDatabase } from '../db/client';
import { bookingGear, bookings, gearItems, maintenanceBlocks, studios } from '../db/schema';
import { ServiceError } from './errors';
import { withWriteTransaction, type SoundcheckTransaction } from './transaction';

type DbExecutor = SoundcheckDatabase | SoundcheckTransaction;

interface BookingWithStudioRow {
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
  createdAt: Date;
}

const CONFIRMATION_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_CODE_GENERATION_ATTEMPTS = 5;

export function generateConfirmationCode(): string {
  const bytes = randomBytes(8);
  let chars = '';

  for (const byte of bytes) {
    chars += CONFIRMATION_ALPHABET[byte & 31];
  }

  return `SC-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

async function generateUniqueConfirmationCode(tx: SoundcheckTransaction): Promise<string> {
  for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt += 1) {
    const candidate = generateConfirmationCode();
    const existing = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(eq(bookings.confirmationCode, candidate))
      .limit(1);

    if (existing.length === 0) {
      return candidate;
    }
  }

  throw new Error('Failed to generate a unique confirmation code');
}

function describeSlotConflict(reason: Exclude<SlotConflictReason, 'invalid_range'>): string {
  switch (reason) {
    case 'maintenance':
      return 'Selected time range overlaps a scheduled maintenance block';
    case 'buffer':
      return 'Selected time range conflicts with the required turnaround buffer';
    case 'booking':
      return 'Selected time range overlaps an existing booking';
  }
}

async function assertStudioSlotAvailable(
  tx: SoundcheckTransaction,
  params: {
    studioId: string;
    date: string;
    startMinutes: number;
    endMinutes: number;
    bufferMinutes: number;
    excludeBookingId?: string;
  },
): Promise<void> {
  const bookingConditions: SQL[] = [
    eq(bookings.studioId, params.studioId),
    eq(bookings.date, params.date),
    ne(bookings.status, 'cancelled'),
  ];

  if (params.excludeBookingId) {
    bookingConditions.push(ne(bookings.id, params.excludeBookingId));
  }

  const [activeBookings, maintenanceRows] = await Promise.all([
    tx
      .select({
        startMinutes: bookings.startMinutes,
        endMinutes: bookings.endMinutes,
        bufferMinutes: bookings.bufferMinutes,
        status: bookings.status,
      })
      .from(bookings)
      .where(and(...bookingConditions)),
    tx
      .select({
        startMinutes: maintenanceBlocks.startMinutes,
        endMinutes: maintenanceBlocks.endMinutes,
      })
      .from(maintenanceBlocks)
      .where(
        and(
          eq(maintenanceBlocks.studioId, params.studioId),
          eq(maintenanceBlocks.date, params.date),
        ),
      ),
  ]);

  const bookingBlocks: BookingBlock[] = activeBookings.map((row) => ({
    startMinutes: row.startMinutes,
    endMinutes: row.endMinutes,
    bufferMinutes: row.bufferMinutes,
    status: row.status,
  }));

  const conflict = findRangeConflict(
    { startMinutes: params.startMinutes, endMinutes: params.endMinutes },
    { bookings: bookingBlocks, maintenance: maintenanceRows },
    { bufferMinutes: params.bufferMinutes },
  );

  if (!conflict) {
    return;
  }

  if (conflict.reason === 'invalid_range') {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Select at least 60 minutes within 09:00-22:00 on 30-minute steps',
      { range: conflict.range },
    );
  }

  throw new ServiceError('SLOT_CONFLICT', describeSlotConflict(conflict.reason), {
    reason: conflict.reason,
    conflictRange: conflict.range,
  });
}

async function assertSharedGearStockAvailable(
  tx: SoundcheckTransaction,
  params: {
    date: string;
    startMinutes: number;
    endMinutes: number;
    bufferMinutes: number;
    requestedItems: readonly { gearItemId: string; quantity: number }[];
    totalStockByGearId: ReadonlyMap<string, number>;
    excludeBookingId?: string;
  },
): Promise<void> {
  if (params.requestedItems.length === 0) {
    return;
  }

  const requestedIds = params.requestedItems.map((item) => item.gearItemId);
  const conditions: SQL[] = [
    eq(bookings.date, params.date),
    ne(bookings.status, 'cancelled'),
    inArray(bookingGear.gearItemId, requestedIds),
  ];

  if (params.excludeBookingId) {
    conditions.push(ne(bookings.id, params.excludeBookingId));
  }

  const usageRows = await tx
    .select({
      bookingId: bookings.id,
      startMinutes: bookings.startMinutes,
      endMinutes: bookings.endMinutes,
      bufferMinutes: bookings.bufferMinutes,
      status: bookings.status,
      gearItemId: bookingGear.gearItemId,
      quantity: bookingGear.quantity,
    })
    .from(bookings)
    .innerJoin(bookingGear, eq(bookingGear.bookingId, bookings.id))
    .where(and(...conditions));

  const reservationsByBooking = new Map<
    string,
    {
      startMinutes: number;
      endMinutes: number;
      bufferMinutes: number;
      status: BookingStatus;
      gearItems: { gearItemId: string; quantity: number }[];
    }
  >();

  for (const row of usageRows) {
    let reservation = reservationsByBooking.get(row.bookingId);
    if (!reservation) {
      reservation = {
        startMinutes: row.startMinutes,
        endMinutes: row.endMinutes,
        bufferMinutes: row.bufferMinutes,
        status: row.status,
        gearItems: [],
      };
      reservationsByBooking.set(row.bookingId, reservation);
    }

    reservation.gearItems.push({
      gearItemId: row.gearItemId,
      quantity: row.quantity,
    });
  }

  const reservations: GearStockReservation[] = Array.from(reservationsByBooking.values());
  const shortages = findGearStockShortages(
    params.totalStockByGearId,
    params.requestedItems,
    { startMinutes: params.startMinutes, endMinutes: params.endMinutes },
    reservations,
    params.bufferMinutes,
  );

  if (shortages.length > 0) {
    throw new ServiceError(
      'INSUFFICIENT_GEAR_STOCK',
      'Requested gear exceeds available shared stock for this time slot',
      { shortages },
    );
  }
}

async function hydrateBookings(
  executor: DbExecutor,
  rows: readonly BookingWithStudioRow[],
): Promise<BookingDetail[]> {
  if (rows.length === 0) {
    return [];
  }

  const bookingIds = rows.map((row) => row.id);
  const gearRows = await executor
    .select({
      bookingId: bookingGear.bookingId,
      gearItemId: bookingGear.gearItemId,
      quantity: bookingGear.quantity,
      unitPriceCents: bookingGear.unitPriceCents,
      name: gearItems.name,
      category: gearItems.category,
      billingUnit: gearItems.billingUnit,
    })
    .from(bookingGear)
    .innerJoin(gearItems, eq(gearItems.id, bookingGear.gearItemId))
    .where(inArray(bookingGear.bookingId, bookingIds))
    .orderBy(asc(gearItems.category), asc(gearItems.name));

  const gearByBookingId = new Map<string, typeof gearRows>();
  for (const gearRow of gearRows) {
    const existing = gearByBookingId.get(gearRow.bookingId);
    if (existing) {
      existing.push(gearRow);
    } else {
      gearByBookingId.set(gearRow.bookingId, [gearRow]);
    }
  }

  return rows.map((row) => {
    const durationMinutes = row.endMinutes - row.startMinutes;
    const attachedGear = gearByBookingId.get(row.id) ?? [];

    const pricing = calculateBookingTotal({
      hourlyRateCents: 0,
      durationMinutes,
      gearItems: attachedGear.map((item) => ({
        id: item.gearItemId,
        name: item.name,
        priceCents: item.unitPriceCents,
        billingUnit: item.billingUnit,
        quantity: item.quantity,
      })),
    });

    const subtotalByGearId = new Map(
      pricing.gearLines.map((line) => [line.id, line.subtotalCents]),
    );

    const gearDetails: BookingGearDetail[] = attachedGear.map((item) => ({
      gearItemId: item.gearItemId,
      name: item.name,
      category: item.category,
      billingUnit: item.billingUnit,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      subtotalCents: subtotalByGearId.get(item.gearItemId) ?? 0,
    }));

    return {
      id: row.id,
      studioId: row.studioId,
      studioSlug: row.studioSlug,
      studioName: row.studioName,
      date: row.date,
      startMinutes: row.startMinutes,
      endMinutes: row.endMinutes,
      bufferMinutes: row.bufferMinutes,
      clientName: row.clientName,
      clientEmail: row.clientEmail,
      projectTitle: row.projectTitle,
      status: row.status,
      totalCents: row.totalCents,
      confirmationCode: row.confirmationCode,
      createdAt: row.createdAt.toISOString(),
      gearItems: gearDetails,
    };
  });
}

function selectBookingWithStudio(executor: DbExecutor) {
  return executor
    .select({
      id: bookings.id,
      studioId: bookings.studioId,
      studioSlug: studios.slug,
      studioName: studios.name,
      date: bookings.date,
      startMinutes: bookings.startMinutes,
      endMinutes: bookings.endMinutes,
      bufferMinutes: bookings.bufferMinutes,
      clientName: bookings.clientName,
      clientEmail: bookings.clientEmail,
      projectTitle: bookings.projectTitle,
      status: bookings.status,
      totalCents: bookings.totalCents,
      confirmationCode: bookings.confirmationCode,
      createdAt: bookings.createdAt,
    })
    .from(bookings)
    .innerJoin(studios, eq(studios.id, bookings.studioId));
}

export async function createBooking(
  db: SoundcheckDatabase,
  input: CreateBookingInput,
): Promise<BookingDetail> {
  const requestedGear = input.gearItems ?? [];

  if (requestedGear.length > 0) {
    const uniqueIds = new Set<string>();
    for (const item of requestedGear) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        throw new ServiceError('VALIDATION_ERROR', 'Gear quantity must be a positive integer', {
          gearItemId: item.gearItemId,
        });
      }
      if (uniqueIds.has(item.gearItemId)) {
        throw new ServiceError('VALIDATION_ERROR', 'Duplicate gear items are not allowed', {
          gearItemId: item.gearItemId,
        });
      }
      uniqueIds.add(item.gearItemId);
    }
  }

  return withWriteTransaction(db, async (tx) => {
    const studioRows = await tx
      .select()
      .from(studios)
      .where(and(eq(studios.id, input.studioId), eq(studios.isActive, true)))
      .limit(1);

    const studio = studioRows[0];
    if (!studio) {
      throw new ServiceError('NOT_FOUND', `Studio "${input.studioId}" was not found`, {
        studioId: input.studioId,
      });
    }

    await assertStudioSlotAvailable(tx, {
      studioId: studio.id,
      date: input.date,
      startMinutes: input.startMinutes,
      endMinutes: input.endMinutes,
      bufferMinutes: studio.turnaroundMinutes,
    });

    const gearById = new Map<string, typeof gearItems.$inferSelect>();

    if (requestedGear.length > 0) {
      const requestedIds = requestedGear.map((item) => item.gearItemId);
      const gearRows = await tx
        .select()
        .from(gearItems)
        .where(and(inArray(gearItems.id, requestedIds), eq(gearItems.isActive, true)));

      for (const row of gearRows) {
        gearById.set(row.id, row);
      }

      const missingGearItemIds = requestedIds.filter((id) => !gearById.has(id));
      if (missingGearItemIds.length > 0) {
        throw new ServiceError('NOT_FOUND', 'One or more requested gear items are unavailable', {
          missingGearItemIds,
        });
      }

      const totalStockByGearId = new Map(gearRows.map((row) => [row.id, row.totalStock]));

      await assertSharedGearStockAvailable(tx, {
        date: input.date,
        startMinutes: input.startMinutes,
        endMinutes: input.endMinutes,
        bufferMinutes: studio.turnaroundMinutes,
        requestedItems: requestedGear,
        totalStockByGearId,
      });
    }

    const durationMinutes = input.endMinutes - input.startMinutes;
    const priceBreakdown = calculateBookingTotal({
      hourlyRateCents: studio.hourlyRateCents,
      durationMinutes,
      gearItems: requestedGear.map((item) => {
        const gearRow = gearById.get(item.gearItemId)!;
        return {
          id: gearRow.id,
          name: gearRow.name,
          priceCents: gearRow.priceCents,
          billingUnit: gearRow.billingUnit,
          quantity: item.quantity,
        };
      }),
    });

    const bookingId = randomUUID();
    const confirmationCode = await generateUniqueConfirmationCode(tx);
    const createdAt = new Date();

    await tx.insert(bookings).values({
      id: bookingId,
      studioId: studio.id,
      date: input.date,
      startMinutes: input.startMinutes,
      endMinutes: input.endMinutes,
      bufferMinutes: studio.turnaroundMinutes,
      clientName: input.clientName.trim(),
      clientEmail: input.clientEmail.trim(),
      projectTitle: (input.projectTitle ?? '').trim(),
      status: 'confirmed',
      totalCents: priceBreakdown.totalCents,
      confirmationCode,
      createdAt,
    });

    if (requestedGear.length > 0) {
      await tx.insert(bookingGear).values(
        requestedGear.map((item) => {
          const gearRow = gearById.get(item.gearItemId)!;
          return {
            bookingId,
            gearItemId: gearRow.id,
            quantity: item.quantity,
            unitPriceCents: gearRow.priceCents,
          };
        }),
      );
    }

    const subtotalByGearId = new Map(
      priceBreakdown.gearLines.map((line) => [line.id, line.subtotalCents]),
    );

    const gearDetails: BookingGearDetail[] = requestedGear
      .map((item) => {
        const gearRow = gearById.get(item.gearItemId)!;
        return {
          gearItemId: gearRow.id,
          name: gearRow.name,
          category: gearRow.category,
          billingUnit: gearRow.billingUnit,
          quantity: item.quantity,
          unitPriceCents: gearRow.priceCents,
          subtotalCents: subtotalByGearId.get(gearRow.id) ?? 0,
        };
      })
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

    return {
      id: bookingId,
      studioId: studio.id,
      studioSlug: studio.slug,
      studioName: studio.name,
      date: input.date,
      startMinutes: input.startMinutes,
      endMinutes: input.endMinutes,
      bufferMinutes: studio.turnaroundMinutes,
      clientName: input.clientName.trim(),
      clientEmail: input.clientEmail.trim(),
      projectTitle: (input.projectTitle ?? '').trim(),
      status: 'confirmed',
      totalCents: priceBreakdown.totalCents,
      confirmationCode,
      createdAt: createdAt.toISOString(),
      gearItems: gearDetails,
    };
  });
}

export async function getBookingById(
  db: SoundcheckDatabase,
  idOrCode: string,
): Promise<BookingDetail> {
  const normalized = idOrCode.trim();
  if (!normalized) {
    throw new ServiceError('NOT_FOUND', 'Booking was not found');
  }

  const upperCode = normalized.toUpperCase();
  const rows = await selectBookingWithStudio(db)
    .where(
      or(
        eq(bookings.id, normalized),
        eq(bookings.confirmationCode, normalized),
        eq(bookings.confirmationCode, upperCode),
      ),
    )
    .limit(1);

  if (rows.length === 0) {
    throw new ServiceError('NOT_FOUND', `Booking "${normalized}" was not found`, {
      idOrCode: normalized,
    });
  }

  const hydrated = await hydrateBookings(db, rows);
  return hydrated[0]!;
}

export async function listBookings(
  db: SoundcheckDatabase,
  query: ListBookingsQuery = {},
): Promise<BookingDetail[]> {
  const conditions: SQL[] = [];

  if (query.date !== undefined) {
    conditions.push(eq(bookings.date, query.date));
  }

  if (query.studioId !== undefined) {
    conditions.push(eq(bookings.studioId, query.studioId));
  }

  if (query.status !== undefined) {
    conditions.push(eq(bookings.status, query.status));
  }

  const baseQuery = selectBookingWithStudio(db);
  const rows =
    conditions.length > 0
      ? await baseQuery
          .where(and(...conditions))
          .orderBy(asc(bookings.date), asc(bookings.startMinutes), asc(bookings.createdAt))
      : await baseQuery.orderBy(
          asc(bookings.date),
          asc(bookings.startMinutes),
          asc(bookings.createdAt),
        );

  return hydrateBookings(db, rows);
}

export async function updateBookingStatus(
  db: SoundcheckDatabase,
  id: string,
  status: BookingStatus,
): Promise<BookingDetail> {
  const normalizedId = id.trim();
  if (!normalizedId) {
    throw new ServiceError('NOT_FOUND', 'Booking was not found');
  }

  return withWriteTransaction(db, async (tx) => {
    const existingRows = await selectBookingWithStudio(tx)
      .where(eq(bookings.id, normalizedId))
      .limit(1);

    const existing = existingRows[0];
    if (!existing) {
      throw new ServiceError('NOT_FOUND', `Booking "${normalizedId}" was not found`, {
        id: normalizedId,
      });
    }

    if (existing.status === status) {
      const hydrated = await hydrateBookings(tx, [existing]);
      return hydrated[0]!;
    }

    if (existing.status === 'cancelled' && status !== 'cancelled') {
      const studioRows = await tx
        .select({ isActive: studios.isActive })
        .from(studios)
        .where(eq(studios.id, existing.studioId))
        .limit(1);

      if (!studioRows[0]?.isActive) {
        throw new ServiceError(
          'SLOT_CONFLICT',
          'Studio is inactive and cannot reactivate this booking',
          { studioId: existing.studioId },
        );
      }

      await assertStudioSlotAvailable(tx, {
        studioId: existing.studioId,
        date: existing.date,
        startMinutes: existing.startMinutes,
        endMinutes: existing.endMinutes,
        bufferMinutes: existing.bufferMinutes,
        excludeBookingId: existing.id,
      });

      const attachedGear = await tx
        .select({
          gearItemId: bookingGear.gearItemId,
          quantity: bookingGear.quantity,
        })
        .from(bookingGear)
        .where(eq(bookingGear.bookingId, existing.id));

      if (attachedGear.length > 0) {
        const gearIds = attachedGear.map((item) => item.gearItemId);
        const gearRows = await tx.select().from(gearItems).where(inArray(gearItems.id, gearIds));

        const totalStockByGearId = new Map(
          gearRows.map((row) => [row.id, row.isActive ? row.totalStock : 0]),
        );

        await assertSharedGearStockAvailable(tx, {
          date: existing.date,
          startMinutes: existing.startMinutes,
          endMinutes: existing.endMinutes,
          bufferMinutes: existing.bufferMinutes,
          requestedItems: attachedGear,
          totalStockByGearId,
          excludeBookingId: existing.id,
        });
      }
    }

    await tx.update(bookings).set({ status }).where(eq(bookings.id, existing.id));

    const hydrated = await hydrateBookings(tx, [{ ...existing, status }]);
    return hydrated[0]!;
  });
}
