'use server';

import { eq } from 'drizzle-orm';
import { refresh } from 'next/cache';
import { getDatabase } from '@/database/client';
import { shopProducts } from '@/database/schema';
import { reserveDomainSlot } from '@/worker/domain-slots';
import { changeProduct } from './change-product';
import { checkWatchedProduct } from './check-watched-product';
import { getShopProduct, isShopSlug } from './products';

const changePauseMilliseconds = 2_000;

export async function changeShopProduct(slug: string) {
  if (!isShopSlug(slug)) return;
  if ((await reserveDomainSlot(`shop/${slug}`, changePauseMilliseconds, 0)) === null) return;
  const product = await getShopProduct(slug);
  if (!product) return;
  const { priceMinor, inStock } = changeProduct(product);
  await getDatabase().update(shopProducts).set({ priceMinor, inStock }).where(eq(shopProducts.slug, slug));
  await checkWatchedProduct(slug);
  refresh();
}
