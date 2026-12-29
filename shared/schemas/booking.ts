import { z } from 'zod';
import { isValidTimeRange } from '#shared/domain/slots';
import { ISO_DATE_PATTERN, SLOT_STEP_MINUTES, isValidIsoDate } from '#shared/domain/time';

export const isoDateSchema = z
  .string()
  .regex(ISO_DATE_PATTERN, 'Date must use YYYY-MM-DD format')
  .refine(isValidIsoDate, 'Date must be a real calendar date');

export const studioFormatSchema = z.enum(['vocal', 'podcast', 'video']);

export const bookingStatusSchema = z.enum(['confirmed', 'pending', 'cancelled']);

const bookingGearSelectionSchema = z.object({
  gearItemId: z.string().trim().min(1, 'Gear item is required'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1').max(50),
});

export const createBookingSchema = z
  .object({
    studioId: z.string().trim().min(1, 'Studio is required'),
    date: isoDateSchema,
    startMinutes: z.number().int(),
    endMinutes: z.number().int(),
    clientName: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    clientEmail: z.email('Enter a valid email address').max(160),
    projectTitle: z.string().trim().max(120).optional().default(''),
    gearItems: z
      .array(bookingGearSelectionSchema)
      .optional()
      .default([])
      .refine(
        (items) => new Set(items.map((item) => item.gearItemId)).size === items.length,
        'Duplicate gear items are not allowed',
      ),
  })
  .refine((data) => isValidTimeRange(data), {
    message: 'Select at least 60 minutes within 09:00-22:00 on 30-minute steps',
    path: ['endMinutes'],
  });

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const updateBookingStatusSchema = z.object({
  status: bookingStatusSchema,
});

export type UpdateBookingStatusInput = z.infer<typeof updateBookingStatusSchema>;

export const createMaintenanceBlockSchema = z
  .object({
    studioId: z.string().trim().min(1, 'Studio is required'),
    date: isoDateSchema,
    startMinutes: z.number().int(),
    endMinutes: z.number().int(),
    reason: z.string().trim().min(1, 'Reason is required').max(140),
  })
  .refine((data) => isValidTimeRange(data, { minDurationMinutes: SLOT_STEP_MINUTES }), {
    message: 'Select at least 30 minutes within 09:00-22:00 on 30-minute steps',
    path: ['endMinutes'],
  });

export type CreateMaintenanceBlockInput = z.infer<typeof createMaintenanceBlockSchema>;

export const studioListQuerySchema = z.object({
  format: studioFormatSchema.optional(),
  capacity: z.coerce.number().int().min(1).max(50).optional(),
  maxRate: z.coerce.number().int().min(1).max(10000).optional(),
});

export type StudioListQuery = z.infer<typeof studioListQuerySchema>;

export const studioScheduleQuerySchema = z.object({
  date: isoDateSchema,
});

export type StudioScheduleQuery = z.infer<typeof studioScheduleQuerySchema>;

export const listBookingsQuerySchema = z.object({
  date: isoDateSchema.optional(),
  studioId: z.string().trim().min(1).optional(),
  status: bookingStatusSchema.optional(),
});

export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>;

export const updateGearItemSchema = z
  .object({
    priceCents: z.number().int().min(0).max(1_000_000).optional(),
    totalStock: z.number().int().min(0).max(500).optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.priceCents !== undefined || data.totalStock !== undefined || data.isActive !== undefined,
    { message: 'Provide at least one field to update' },
  );

export type UpdateGearItemInput = z.infer<typeof updateGearItemSchema>;
