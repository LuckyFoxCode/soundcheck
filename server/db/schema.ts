import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const studios = sqliteTable('studios', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  subtitle: text('subtitle').notNull(),
  format: text('format', { enum: ['vocal', 'podcast', 'video'] })
    .notNull()
    .default('podcast'),
  imageUrl: text('image_url'),
  hourlyRateCents: integer('hourly_rate_cents').notNull(),
  capacity: integer('capacity').notNull(),
  turnaroundMinutes: integer('turnaround_minutes').notNull().default(30),
  description: text('description').notNull(),
  featuresJson: text('features_json').notNull().default('[]'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const gearItems = sqliteTable('gear_items', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category', {
    enum: ['microphone', 'camera', 'lighting', 'engineer'],
  }).notNull(),
  priceCents: integer('price_cents').notNull(),
  billingUnit: text('billing_unit', { enum: ['flat', 'hourly'] })
    .notNull()
    .default('flat'),
  totalStock: integer('total_stock').notNull(),
  description: text('description').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

export const bookings = sqliteTable(
  'bookings',
  {
    id: text('id').primaryKey(),
    studioId: text('studio_id')
      .notNull()
      .references(() => studios.id, { onDelete: 'restrict' }),
    date: text('date').notNull(), // YYYY-MM-DD
    startMinutes: integer('start_minutes').notNull(), // Minutes from midnight
    endMinutes: integer('end_minutes').notNull(), // Minutes from midnight
    bufferMinutes: integer('buffer_minutes').notNull().default(30),
    clientName: text('client_name').notNull(),
    clientEmail: text('client_email').notNull(),
    projectTitle: text('project_title').notNull().default(''),
    status: text('status', {
      enum: ['confirmed', 'pending', 'cancelled'],
    })
      .notNull()
      .default('confirmed'),
    totalCents: integer('total_cents').notNull(),
    confirmationCode: text('confirmation_code').notNull().unique(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('bookings_studio_date_idx').on(table.studioId, table.date),
    index('bookings_date_idx').on(table.date),
  ],
);

export const bookingGear = sqliteTable(
  'booking_gear',
  {
    bookingId: text('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    gearItemId: text('gear_item_id')
      .notNull()
      .references(() => gearItems.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').notNull(),
    unitPriceCents: integer('unit_price_cents').notNull(),
  },
  (table) => [primaryKey({ columns: [table.bookingId, table.gearItemId] })],
);

export const maintenanceBlocks = sqliteTable(
  'maintenance_blocks',
  {
    id: text('id').primaryKey(),
    studioId: text('studio_id')
      .notNull()
      .references(() => studios.id, { onDelete: 'cascade' }),
    date: text('date').notNull(), // YYYY-MM-DD
    startMinutes: integer('start_minutes').notNull(),
    endMinutes: integer('end_minutes').notNull(),
    reason: text('reason').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('maintenance_blocks_studio_date_idx').on(table.studioId, table.date)],
);
