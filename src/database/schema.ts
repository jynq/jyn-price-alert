import {
  bigint,
  boolean,
  index,
  integer,
  pgSchema,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import type { Availability, PriceType, ReadingFailure } from '@/pricing/types';

export type CheckStatus = 'ok' | 'unconfirmed' | ReadingFailure;

export const priceAlert = pgSchema('price_alert');

const moment = (name: string) => timestamp(name, { withTimezone: true });

export const shopProducts = priceAlert.table('shop_products', {
  slug: text('slug').primaryKey(),
  basePriceMinor: integer('base_price_minor').notNull(),
  priceMinor: integer('price_minor').notNull(),
  inStock: boolean('in_stock').notNull().default(true),
});

export const products = priceAlert.table(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    url: text('url').notNull().unique(),
    name: text('name'),
    checkIntervalMinutes: integer('check_interval_minutes').notNull().default(360),
    nextCheckAt: moment('next_check_at').notNull().defaultNow(),
    lastCheckedAt: moment('last_checked_at'),
    lastStatus: text('last_status').$type<CheckStatus>(),
    priceMinor: integer('price_minor'),
    currency: text('currency'),
    priceType: text('price_type').$type<PriceType>(),
    availability: text('availability').$type<Availability>().notNull().default('unknown'),
    unconfirmedPriceMinor: integer('unconfirmed_price_minor'),
  },
  (table) => [index('products_next_check_at_index').on(table.nextCheckAt)],
);

export const priceHistory = priceAlert.table(
  'price_history',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    priceMinor: integer('price_minor'),
    currency: text('currency'),
    priceType: text('price_type').$type<PriceType>(),
    availability: text('availability').$type<Availability>().notNull(),
    recordedAt: moment('recorded_at').notNull().defaultNow(),
  },
  (table) => [index('price_history_product_index').on(table.productId, table.recordedAt)],
);

export const checkRuns = priceAlert.table(
  'check_runs',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    status: text('status').$type<CheckStatus>().notNull(),
    durationMilliseconds: integer('duration_milliseconds').notNull(),
    checkedAt: moment('checked_at').notNull().defaultNow(),
  },
  (table) => [index('check_runs_product_index').on(table.productId, table.checkedAt)],
);

export const domainSlots = priceAlert.table('domain_slots', {
  domain: text('domain').primaryKey(),
  nextAllowedAt: moment('next_allowed_at').notNull(),
});
