import { inArray } from 'drizzle-orm';
import { deliverNotifications } from '@/alerts/deliver-notifications';
import { getDatabase } from '@/database/client';
import { products } from '@/database/schema';
import { routing } from '@/i18n/routing';
import { appOrigin } from '@/lib/environment';
import { checkProduct } from '@/worker/check-product';
import type { ShopSlug } from './products';

const checkWaitMilliseconds = 10_000;

function addressesOf(slug: ShopSlug): string[] {
  return routing.locales.map((locale) => `${appOrigin()}/${locale}/shop/${slug}`);
}

export async function findWatchedProduct(slug: ShopSlug): Promise<string | null> {
  const [product] = await getDatabase()
    .select({ id: products.id })
    .from(products)
    .where(inArray(products.url, addressesOf(slug)))
    .limit(1);
  return product?.id ?? null;
}

export async function checkWatchedProduct(slug: ShopSlug) {
  const watched = await getDatabase()
    .update(products)
    .set({ nextCheckAt: new Date() })
    .where(inArray(products.url, addressesOf(slug)))
    .returning({ id: products.id });
  if (watched.length === 0) return;
  const options = { deadline: Date.now() + checkWaitMilliseconds, isLastAttempt: true };
  await Promise.all(watched.map(({ id }) => checkProduct(id, options)));
  await deliverNotifications();
}
