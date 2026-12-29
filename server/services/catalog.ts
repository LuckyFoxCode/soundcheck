import { and, asc, eq, gte, lte, ne, type SQL } from 'drizzle-orm';
import type { StudioListQuery } from '#shared/schemas/booking';
import type {
  BookingBlock,
  GearCatalogItem,
  MaintenanceBlockItem,
  StudioCatalogItem,
  StudioScheduleResponse,
} from '#shared/types/booking';
import type { SoundcheckDatabase } from '../db/client';
import { bookings, gearItems, maintenanceBlocks, studios } from '../db/schema';
import { ServiceError } from './errors';

type StudioRow = typeof studios.$inferSelect;
type GearRow = typeof gearItems.$inferSelect;
type MaintenanceRow = typeof maintenanceBlocks.$inferSelect;

function parseFeaturesJson(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

export function toStudioCatalogItem(row: StudioRow): StudioCatalogItem {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    subtitle: row.subtitle,
    format: row.format,
    imageUrl: row.imageUrl,
    hourlyRateCents: row.hourlyRateCents,
    capacity: row.capacity,
    turnaroundMinutes: row.turnaroundMinutes,
    description: row.description,
    features: parseFeaturesJson(row.featuresJson),
    isActive: row.isActive,
  };
}

export function toGearCatalogItem(row: GearRow): GearCatalogItem {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    priceCents: row.priceCents,
    billingUnit: row.billingUnit,
    totalStock: row.totalStock,
    description: row.description,
    isActive: row.isActive,
  };
}

export function toMaintenanceBlockItem(row: MaintenanceRow): MaintenanceBlockItem {
  return {
    id: row.id,
    studioId: row.studioId,
    date: row.date,
    startMinutes: row.startMinutes,
    endMinutes: row.endMinutes,
    reason: row.reason,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listStudios(
  db: SoundcheckDatabase,
  query: StudioListQuery = {},
): Promise<StudioCatalogItem[]> {
  const conditions: SQL[] = [eq(studios.isActive, true)];

  if (query.format !== undefined) {
    conditions.push(eq(studios.format, query.format));
  }

  if (query.capacity !== undefined) {
    conditions.push(gte(studios.capacity, query.capacity));
  }

  if (query.maxRate !== undefined) {
    conditions.push(lte(studios.hourlyRateCents, query.maxRate * 100));
  }

  const rows = await db
    .select()
    .from(studios)
    .where(and(...conditions))
    .orderBy(asc(studios.hourlyRateCents), asc(studios.name));

  return rows.map(toStudioCatalogItem);
}

export async function getStudioBySlug(
  db: SoundcheckDatabase,
  slug: string,
): Promise<StudioCatalogItem> {
  const rows = await db
    .select()
    .from(studios)
    .where(and(eq(studios.slug, slug), eq(studios.isActive, true)))
    .limit(1);

  const row = rows[0];
  if (!row) {
    throw new ServiceError('NOT_FOUND', `Studio "${slug}" was not found`, { slug });
  }

  return toStudioCatalogItem(row);
}

export async function listGear(
  db: SoundcheckDatabase,
  options: { includeInactive?: boolean } = {},
): Promise<GearCatalogItem[]> {
  const rows = options.includeInactive
    ? await db.select().from(gearItems).orderBy(asc(gearItems.category), asc(gearItems.name))
    : await db
        .select()
        .from(gearItems)
        .where(eq(gearItems.isActive, true))
        .orderBy(asc(gearItems.category), asc(gearItems.name));

  return rows.map(toGearCatalogItem);
}

export async function getStudioSchedule(
  db: SoundcheckDatabase,
  slug: string,
  date: string,
): Promise<StudioScheduleResponse> {
  const studio = await getStudioBySlug(db, slug);

  const [bookingRows, maintenanceRows] = await Promise.all([
    db
      .select({
        startMinutes: bookings.startMinutes,
        endMinutes: bookings.endMinutes,
        bufferMinutes: bookings.bufferMinutes,
        status: bookings.status,
      })
      .from(bookings)
      .where(
        and(
          eq(bookings.studioId, studio.id),
          eq(bookings.date, date),
          ne(bookings.status, 'cancelled'),
        ),
      )
      .orderBy(asc(bookings.startMinutes)),
    db
      .select()
      .from(maintenanceBlocks)
      .where(and(eq(maintenanceBlocks.studioId, studio.id), eq(maintenanceBlocks.date, date)))
      .orderBy(asc(maintenanceBlocks.startMinutes)),
  ]);

  const scheduleBookings: BookingBlock[] = bookingRows.map((row) => ({
    startMinutes: row.startMinutes,
    endMinutes: row.endMinutes,
    bufferMinutes: row.bufferMinutes,
    status: row.status,
  }));

  return {
    studio,
    date,
    bookings: scheduleBookings,
    maintenance: maintenanceRows.map(toMaintenanceBlockItem),
  };
}
