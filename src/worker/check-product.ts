import { setTimeout as sleep } from 'node:timers/promises';
import { desc, eq } from 'drizzle-orm';
import { getDatabase } from '@/database/client';
import { checkRuns, priceHistory, products, type CheckStatus } from '@/database/schema';
import { readProduct } from '@/pricing/read-product';
import type { ReadingFailure, ReadingResult } from '@/pricing/types';
import { assessReading } from './assess-reading';
import { reserveDomainSlot } from './domain-slots';

export type CheckOutcome = CheckStatus | 'postponed' | 'skipped';

const domainIntervalMilliseconds = 5_000;
const confirmationMinutes = 5;
const retryableFailures: CheckOutcome[] = [
  'timeout',
  'network_error',
  'shop_error',
  'rate_limited',
] satisfies ReadingFailure[];

export function isRetryable(outcome: CheckOutcome): boolean {
  return retryableFailures.includes(outcome);
}

function intervalFor(url: URL): number {
  const isTestShop = process.env.APP_URL && url.origin === new URL(process.env.APP_URL).origin;
  return isTestShop ? 0 : domainIntervalMilliseconds;
}

async function saveResult(
  productId: string,
  result: ReadingResult,
  durationMilliseconds: number,
  willRetry: boolean,
): Promise<CheckStatus> {
  return getDatabase().transaction(async (transaction) => {
    const [product] = await transaction.select().from(products).where(eq(products.id, productId)).for('update');
    if (!product) return result.status;

    const now = new Date();
    const minutesFromNow = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
    let status: CheckStatus = result.status;
    let changes: Partial<typeof products.$inferInsert> = {};

    if (result.status === 'ok') {
      const { name, price, availability } = result.product;
      const [latest] = await transaction
        .select({ recordedAt: priceHistory.recordedAt })
        .from(priceHistory)
        .where(eq(priceHistory.productId, productId))
        .orderBy(desc(priceHistory.recordedAt))
        .limit(1);
      const assessment = assessReading({ ...product, lastRecordedAt: latest?.recordedAt ?? null }, result.product, now);

      if (assessment === 'unconfirmed') {
        status = 'unconfirmed';
        changes = { unconfirmedPriceMinor: price?.amountMinor };
      } else {
        const priceColumns = price && {
          priceMinor: price.amountMinor,
          currency: price.currency,
          priceType: price.type,
        };
        changes = { name, availability, unconfirmedPriceMinor: null, ...priceColumns };
        if (assessment === 'record') {
          await transaction.insert(priceHistory).values({ productId, availability, recordedAt: now, ...priceColumns });
        }
      }
    }

    await transaction.insert(checkRuns).values({ productId, status, durationMilliseconds, checkedAt: now });
    await transaction
      .update(products)
      .set({
        ...changes,
        lastStatus: status,
        lastCheckedAt: now,
        ...(!willRetry && {
          nextCheckAt: minutesFromNow(status === 'unconfirmed' ? confirmationMinutes : product.checkIntervalMinutes),
        }),
      })
      .where(eq(products.id, productId));
    return status;
  });
}

export async function checkProduct(
  productId: string,
  { deadline, isLastAttempt }: { deadline: number; isLastAttempt: boolean },
): Promise<CheckOutcome> {
  const [product] = await getDatabase()
    .select({ url: products.url, nextCheckAt: products.nextCheckAt })
    .from(products)
    .where(eq(products.id, productId));
  if (!product || product.nextCheckAt.getTime() > Date.now()) return 'skipped';

  const url = new URL(product.url);
  const waitMilliseconds = await reserveDomainSlot(
    url.hostname.replace(/^www\./, ''),
    intervalFor(url),
    Math.max(0, deadline - Date.now()),
  );
  if (waitMilliseconds === null) return 'postponed';
  await sleep(waitMilliseconds);

  const startedAt = performance.now();
  const result = await readProduct(product.url);
  const willRetry = isRetryable(result.status) && !isLastAttempt;
  return saveResult(productId, result, Math.round(performance.now() - startedAt), willRetry);
}
