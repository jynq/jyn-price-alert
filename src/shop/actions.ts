'use server';

import { eq } from 'drizzle-orm';
import { refresh } from 'next/cache';
import { getDatabase } from '@/database/client';
import { shopProducts } from '@/database/schema';
import { changeProduct } from './change-product';
import { getShopProduct, isShopSlug } from './products';

export async function changeShopProduct(slug: string) {
  if (!isShopSlug(slug)) return;
  const product = await getShopProduct(slug);
  if (!product) return;
  const { priceMinor, inStock } = changeProduct(product);
  await getDatabase().update(shopProducts).set({ priceMinor, inStock }).where(eq(shopProducts.slug, slug));
  refresh();
}
