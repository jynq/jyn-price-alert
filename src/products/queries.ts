import { and, asc, desc, eq, gte, lt, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { targetOf } from '@/alerts/rules';
import { getDatabase } from '@/database/client';
import { alertNotifications, alertRules, priceHistory, products } from '@/database/schema';
import type { ReadingFailure } from '@/pricing/types';
import { dayMilliseconds, historyDays, pricesIn, summarize, type HistoryPoint } from './history';

type ProductRow = typeof products.$inferSelect;

export type ProductStatus = 'pending' | 'failed' | ProductRow['availability'];

export type DeskProduct = ReturnType<typeof describeProduct>;

const uuidPattern = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function isProductId(value: unknown): value is string {
  return typeof value === 'string' && uuidPattern.test(value);
}

function failureOf({ lastStatus }: ProductRow): ReadingFailure | null {
  return lastStatus === null || lastStatus === 'ok' || lastStatus === 'unconfirmed' ? null : lastStatus;
}

function statusOf(product: ProductRow): ProductStatus {
  if (product.lastStatus === null) return 'pending';
  return failureOf(product) ? 'failed' : product.availability;
}

function describeProduct(product: ProductRow, history: HistoryPoint[], now: number) {
  const prices = pricesIn(history, product.currency);
  return {
    id: product.id,
    url: product.url,
    shop: new URL(product.url).hostname.replace(/^www\./, ''),
    name: product.name ?? product.url,
    status: statusOf(product),
    failure: failureOf(product),
    priceMinor: product.priceMinor,
    currency: product.currency,
    priceType: product.priceType,
    checkIntervalMinutes: product.checkIntervalMinutes,
    lastCheckedAt: product.lastCheckedAt,
    nextCheckAt: product.nextCheckAt,
    prices,
    summary: summarize(prices, now),
  };
}

async function readHistory(now: number, productId?: string) {
  const windowStart = new Date(now - historyDays * dayMilliseconds);
  const earlier = alias(priceHistory, 'earlier');
  const openingMoment = getDatabase()
    .select({ recordedAt: sql`max(${earlier.recordedAt})` })
    .from(earlier)
    .where(and(eq(earlier.productId, priceHistory.productId), lt(earlier.recordedAt, windowStart)));

  const rows = await getDatabase()
    .select()
    .from(priceHistory)
    .where(
      and(
        gte(priceHistory.recordedAt, sql`coalesce((${openingMoment}), ${windowStart.toISOString()}::timestamptz)`),
        productId ? eq(priceHistory.productId, productId) : undefined,
      ),
    )
    .orderBy(asc(priceHistory.recordedAt), asc(priceHistory.id));

  const historyByProduct = new Map<string, HistoryPoint[]>();
  for (const { productId: owner, recordedAt, priceMinor, currency, availability } of rows) {
    const history = historyByProduct.get(owner) ?? [];
    history.push({ at: recordedAt.getTime(), priceMinor, currency, availability });
    historyByProduct.set(owner, history);
  }
  return historyByProduct;
}

export async function listDeskProducts() {
  const now = Date.now();
  const [rows, history] = await Promise.all([
    getDatabase().select().from(products).orderBy(asc(products.name), asc(products.id)),
    readHistory(now),
  ]);
  return {
    now,
    products: rows.map((product) => describeProduct(product, history.get(product.id) ?? [], now)),
  };
}

export async function getProductDetails(productId: string) {
  if (!isProductId(productId)) return null;
  const now = Date.now();
  const [[product], historyByProduct, [rule], notifications] = await Promise.all([
    getDatabase().select().from(products).where(eq(products.id, productId)),
    readHistory(now, productId),
    getDatabase().select().from(alertRules).where(eq(alertRules.productId, productId)),
    getDatabase()
      .select({
        id: alertNotifications.id,
        at: alertNotifications.createdAt,
        channel: alertNotifications.channel,
        status: alertNotifications.status,
      })
      .from(alertNotifications)
      .where(
        and(
          eq(alertNotifications.productId, productId),
          gte(alertNotifications.createdAt, new Date(now - historyDays * dayMilliseconds)),
        ),
      )
      .orderBy(desc(alertNotifications.createdAt)),
  ]);
  if (!product) return null;
  const history = historyByProduct.get(productId) ?? [];
  return { ...describeProduct(product, history, now), history, now, rule: rule ?? null, target: rule ? targetOf(rule) : null, notifications };
}

export async function findFirstProductId(): Promise<string | null> {
  const [product] = await getDatabase()
    .select({ id: products.id })
    .from(products)
    .orderBy(asc(products.name), asc(products.id))
    .limit(1);
  return product?.id ?? null;
}
