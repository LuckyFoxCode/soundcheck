import { describe, expect, it } from 'vitest';
import {
  createBookingSchema,
  createMaintenanceBlockSchema,
  listBookingsQuerySchema,
  studioListQuerySchema,
  studioScheduleQuerySchema,
  updateBookingStatusSchema,
  updateGearItemSchema,
} from '#shared/schemas/booking';

describe('shared/schemas/booking', () => {
  describe('createBookingSchema', () => {
    const validPayload = {
      studioId: 'studio-podcast-b',
      date: '2026-12-25',
      startMinutes: 600,
      endMinutes: 720,
      clientName: '  Alex Rivera  ',
      clientEmail: 'alex@example.com',
      projectTitle: '  Episode 12  ',
      gearItems: [
        { gearItemId: 'gear-sm7b', quantity: 2 },
        { gearItemId: 'gear-engineer', quantity: 1 },
      ],
    };

    it('accepts valid booking payloads, trims strings, and defaults optional fields', () => {
      const parsed = createBookingSchema.parse(validPayload);
      expect(parsed).toEqual({
        studioId: 'studio-podcast-b',
        date: '2026-12-25',
        startMinutes: 600,
        endMinutes: 720,
        clientName: 'Alex Rivera',
        clientEmail: 'alex@example.com',
        projectTitle: 'Episode 12',
        gearItems: [
          { gearItemId: 'gear-sm7b', quantity: 2 },
          { gearItemId: 'gear-engineer', quantity: 1 },
        ],
      });

      const minimal = createBookingSchema.parse({
        studioId: 'studio-vocal-a',
        date: '2026-12-26',
        startMinutes: 540,
        endMinutes: 600,
        clientName: 'Sam Lee',
        clientEmail: 'sam@example.com',
      });
      expect(minimal.projectTitle).toBe('');
      expect(minimal.gearItems).toEqual([]);
    });

    it('rejects invalid dates, invalid time ranges, bad emails, and duplicate or invalid gear', () => {
      expect(createBookingSchema.safeParse({ ...validPayload, date: '2026-02-31' }).success).toBe(
        false,
      );
      expect(createBookingSchema.safeParse({ ...validPayload, date: '12/25/2026' }).success).toBe(
        false,
      );
      expect(createBookingSchema.safeParse({ ...validPayload, endMinutes: 630 }).success).toBe(
        false,
      );
      expect(createBookingSchema.safeParse({ ...validPayload, clientEmail: 'bad' }).success).toBe(
        false,
      );
      expect(createBookingSchema.safeParse({ ...validPayload, clientName: 'A' }).success).toBe(
        false,
      );
      expect(
        createBookingSchema.safeParse({
          ...validPayload,
          gearItems: [
            { gearItemId: 'gear-sm7b', quantity: 1 },
            { gearItemId: 'gear-sm7b', quantity: 2 },
          ],
        }).success,
      ).toBe(false);
      expect(
        createBookingSchema.safeParse({
          ...validPayload,
          gearItems: [{ gearItemId: 'gear-sm7b', quantity: 0 }],
        }).success,
      ).toBe(false);
    });
  });

  describe('updateBookingStatusSchema', () => {
    it('accepts valid booking statuses and rejects unknown ones', () => {
      expect(updateBookingStatusSchema.parse({ status: 'confirmed' })).toEqual({
        status: 'confirmed',
      });
      expect(updateBookingStatusSchema.parse({ status: 'pending' })).toEqual({
        status: 'pending',
      });
      expect(updateBookingStatusSchema.parse({ status: 'cancelled' })).toEqual({
        status: 'cancelled',
      });
      expect(updateBookingStatusSchema.safeParse({ status: 'archived' }).success).toBe(false);
    });
  });

  describe('createMaintenanceBlockSchema', () => {
    it('allows 30-minute aligned maintenance blocks inside 09:00-22:00 and trims reason', () => {
      expect(
        createMaintenanceBlockSchema.parse({
          studioId: 'studio-vocal-a',
          date: '2026-12-25',
          startMinutes: 720,
          endMinutes: 750,
          reason: '  Mic capsule swap  ',
        }),
      ).toEqual({
        studioId: 'studio-vocal-a',
        date: '2026-12-25',
        startMinutes: 720,
        endMinutes: 750,
        reason: 'Mic capsule swap',
      });
    });

    it('rejects empty reason, invalid dates, or out-of-window/unaligned ranges', () => {
      const base = {
        studioId: 'studio-vocal-a',
        date: '2026-12-25',
        startMinutes: 720,
        endMinutes: 750,
        reason: 'Maintenance',
      };
      expect(createMaintenanceBlockSchema.safeParse({ ...base, reason: '  ' }).success).toBe(false);
      expect(createMaintenanceBlockSchema.safeParse({ ...base, date: '2026-02-29' }).success).toBe(
        false,
      );
      expect(createMaintenanceBlockSchema.safeParse({ ...base, endMinutes: 735 }).success).toBe(
        false,
      );
      expect(createMaintenanceBlockSchema.safeParse({ ...base, startMinutes: 510 }).success).toBe(
        false,
      );
    });
  });

  describe('query and gear update schemas', () => {
    it('coerces studio catalog filters and validates schedule/bookings queries', () => {
      expect(
        studioListQuerySchema.parse({ format: 'podcast', capacity: '4', maxRate: '120' }),
      ).toEqual({
        format: 'podcast',
        capacity: 4,
        maxRate: 120,
      });
      expect(studioListQuerySchema.safeParse({ format: 'drone' }).success).toBe(false);
      expect(studioListQuerySchema.safeParse({ capacity: '0' }).success).toBe(false);

      expect(studioScheduleQuerySchema.parse({ date: '2026-12-29' })).toEqual({
        date: '2026-12-29',
      });
      expect(studioScheduleQuerySchema.safeParse({ date: '2026-02-30' }).success).toBe(false);

      expect(
        listBookingsQuerySchema.parse({
          date: '2026-12-29',
          studioId: ' studio-vocal-a ',
          status: 'confirmed',
        }),
      ).toEqual({
        date: '2026-12-29',
        studioId: 'studio-vocal-a',
        status: 'confirmed',
      });
      expect(listBookingsQuerySchema.parse({})).toEqual({});
    });

    it('requires at least one valid field when updating gear items', () => {
      expect(updateGearItemSchema.parse({ priceCents: 2000 })).toEqual({ priceCents: 2000 });
      expect(updateGearItemSchema.parse({ totalStock: 4, isActive: false })).toEqual({
        totalStock: 4,
        isActive: false,
      });
      expect(updateGearItemSchema.safeParse({}).success).toBe(false);
      expect(updateGearItemSchema.safeParse({ totalStock: -1 }).success).toBe(false);
      expect(updateGearItemSchema.safeParse({ priceCents: 10.5 }).success).toBe(false);
    });
  });
});
