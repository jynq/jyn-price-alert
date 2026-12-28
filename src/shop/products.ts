import { asc, eq } from 'drizzle-orm';
import { getDatabase } from '@/database/client';
import { shopProducts } from '@/database/schema';
import { appOrigin } from '@/lib/environment';

export const shopSlugs = ['headphones', 'coffee-machine', 'console', 'lamp'] as const;

export type ShopSlug = (typeof shopSlugs)[number];

export function isShopSlug(value: string): value is ShopSlug {
  return shopSlugs.some((slug) => slug === value);
}

export async function listShopProducts() {
  const products = await getDatabase().select().from(shopProducts).orderBy(asc(shopProducts.slug));
  return products.flatMap((product) => (isShopSlug(product.slug) ? [{ ...product, slug: product.slug }] : []));
}

export async function getShopProduct(slug: ShopSlug) {
  const [product] = await getDatabase().select().from(shopProducts).where(eq(shopProducts.slug, slug));
  return product;
}

export function shopSlugOf(address: string): ShopSlug | null {
  const { origin, pathname } = new URL(address);
  const slug = pathname.match(/^\/[a-z]+\/shop\/([a-z-]+)$/)?.[1];
  return origin === appOrigin() && slug && isShopSlug(slug) ? slug : null;
}
