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
import type { Channel } from '@/alerts/channels';
import type { RuleType } from '@/alerts/rules';
import type { Availability, PriceType, ReadingFailure } from '@/pricing/types';

export type CheckStatus = 'ok' | 'unconfirmed' | ReadingFailure;

export type NotificationStatus = 'pending' | 'sent' | 'failed';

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

export const alertRules = priceAlert.table('alert_rules', {
  productId: uuid('product_id')
    .primaryKey()
    .references(() => products.id, { onDelete: 'cascade' }),
  type: text('type').$type<RuleType>().notNull(),
  thresholdMinor: integer('threshold_minor'),
  dropPercent: integer('drop_percent'),
  referencePriceMinor: integer('reference_price_minor'),
  currency: text('currency'),
  channel: text('channel').$type<Channel>().notNull(),
  locale: text('locale').notNull(),
  isArmed: boolean('is_armed').notNull(),
});

export const alertNotifications = priceAlert.table(
  'alert_notifications',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    ruleType: text('rule_type').$type<RuleType>().notNull(),
    channel: text('channel').$type<Channel>().notNull(),
    locale: text('locale').notNull(),
    priceMinor: integer('price_minor'),
    currency: text('currency'),
    priceType: text('price_type').$type<PriceType>(),
    previousPriceMinor: integer('previous_price_minor'),
    status: text('status').$type<NotificationStatus>().notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    createdAt: moment('created_at').notNull().defaultNow(),
    nextAttemptAt: moment('next_attempt_at').notNull().defaultNow(),
    sentAt: moment('sent_at'),
  },
  (table) => [
    index('alert_notifications_product_index').on(table.productId, table.createdAt),
    index('alert_notifications_due_index').on(table.status, table.nextAttemptAt),
  ],
);
