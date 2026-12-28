'use server';

import { and, eq, isNull, lt, or } from 'drizzle-orm';
import { refresh } from 'next/cache';
import { deliverNotifications } from '@/alerts/deliver-notifications';
import { getDatabase } from '@/database/client';
import { products } from '@/database/schema';
import { isDemo } from '@/lib/environment';
import { readProduct } from '@/pricing/read-product';
import type { ReadingFailure, ReadingResult } from '@/pricing/types';
import { checkProduct } from '@/worker/check-product';
import { waitForDomainSlot } from '@/worker/domain-slots';
import { normalizeAddress } from './address';
import { isCheckInterval } from './intervals';
import { isProductId } from './queries';

export type PreviewResult = Extract<ReadingResult, { status: 'ok' }> | { status: ReadingFailure | 'busy' };

const previewWaitMilliseconds = 10_000;
const checkWaitMilliseconds = 20_000;
const manualCheckPauseMilliseconds = 60_000;

function checkImmediately(productId: string) {
  return checkProduct(productId, { deadline: Date.now() + checkWaitMilliseconds, isLastAttempt: true });
}

export async function previewProduct(address: string): Promise<PreviewResult> {
  const url = normalizeAddress(address);
  if (!url) return { status: 'unsupported_shop' };
  if (!(await waitForDomainSlot(new URL(url), previewWaitMilliseconds))) return { status: 'busy' };
  return readProduct(url);
}

export async function addProduct(address: string, checkIntervalMinutes: number): Promise<string | null> {
  if (isDemo()) return null;
  const url = normalizeAddress(address);
  if (!url || !isCheckInterval(checkIntervalMinutes)) return null;
  const [added] = await getDatabase()
    .insert(products)
    .values({ url, checkIntervalMinutes, nextCheckAt: new Date() })
    .onConflictDoNothing()
    .returning({ id: products.id });
  if (added) {
    await checkImmediately(added.id);
    refresh();
    return added.id;
  }
  const [existing] = await getDatabase().select({ id: products.id }).from(products).where(eq(products.url, url));
  return existing?.id ?? null;
}

export async function changeCheckInterval(productId: string, checkIntervalMinutes: number) {
  if (isDemo() || !isProductId(productId) || !isCheckInterval(checkIntervalMinutes)) return;
  await getDatabase().transaction(async (transaction) => {
    const [product] = await transaction.select().from(products).where(eq(products.id, productId)).for('update');
    if (!product) return;
    const nextCheckAt = product.lastCheckedAt
      ? new Date(product.lastCheckedAt.getTime() + checkIntervalMinutes * 60_000)
      : product.nextCheckAt;
    await transaction.update(products).set({ checkIntervalMinutes, nextCheckAt }).where(eq(products.id, productId));
  });
  refresh();
}

export async function checkNow(productId: string): Promise<'checked' | 'queued' | 'recent'> {
  if (!isProductId(productId)) return 'checked';
  const [product] = await getDatabase()
    .update(products)
    .set({ nextCheckAt: new Date() })
    .where(
      and(
        eq(products.id, productId),
        or(
          isNull(products.lastCheckedAt),
          lt(products.lastCheckedAt, new Date(Date.now() - manualCheckPauseMilliseconds)),
        ),
      ),
    )
    .returning({ id: products.id });
  if (!product) return 'recent';
  const outcome = await checkImmediately(productId);
  await deliverNotifications();
  refresh();
  return outcome === 'postponed' ? 'queued' : 'checked';
}

export async function removeProduct(productId: string) {
  if (isDemo() || !isProductId(productId)) return;
  await getDatabase().delete(products).where(eq(products.id, productId));
  refresh();
}
