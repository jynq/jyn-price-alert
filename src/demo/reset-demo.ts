import { eq, inArray, like, sql } from 'drizzle-orm';
import { getDatabase } from '@/database/client';
import { alertRules, priceHistory, products, shopProducts } from '@/database/schema';
import { appOrigin, isDemo } from '@/lib/environment';
import { dayMilliseconds } from '@/products/history';
import { routing } from '@/i18n/routing';
import { shopCurrency } from '@/shop/product-json-ld';
import { demoProducts } from './products';

const checkIntervalMinutes = 1440;
const availabilityOf = (inStock: boolean) => (inStock ? 'in_stock' : 'out_of_stock');

export async function resetDemo() {
  const origin = appOrigin();
  if (!isDemo() || !origin) throw new Error('Demo mode needs DEMO_MODE and APP_URL');
  const now = Date.now();

  await getDatabase().transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(hashtext('price_alert_demo'))`);
    await transaction.delete(products).where(
      inArray(
        products.id,
        demoProducts.map((product) => product.id),
      ),
    );
    for (const { id, slug, name, history, rule } of demoProducts) {
      const current = history.at(-1);
      if (!current) continue;
      const { priceMinor, inStock } = current;
      await transaction.update(shopProducts).set({ priceMinor, inStock }).where(eq(shopProducts.slug, slug));
      await transaction.insert(products).values({
        id,
        name,
        url: `${origin}/${routing.defaultLocale}/shop/${slug}`,
        checkIntervalMinutes,
        lastCheckedAt: new Date(now),
        nextCheckAt: new Date(now + checkIntervalMinutes * 60_000),
        lastStatus: 'ok',
        priceMinor,
        currency: shopCurrency,
        priceType: 'exact',
        availability: availabilityOf(inStock),
      });
      await transaction.insert(priceHistory).values(
        history.map((point) => ({
          productId: id,
          priceMinor: point.priceMinor,
          currency: shopCurrency,
          priceType: 'exact' as const,
          availability: availabilityOf(point.inStock) as 'in_stock' | 'out_of_stock',
          recordedAt: new Date(now - point.daysAgo * dayMilliseconds),
        })),
      );
      await transaction.insert(alertRules).values({
        productId: id,
        currency: shopCurrency,
        channel: 'panel',
        locale: routing.defaultLocale,
        isArmed: true,
        ...rule,
      });
    }
  });
}

export async function prepareDemo() {
  if (!isDemo()) return;
  const currentProducts = await getDatabase().$count(products, like(products.url, `${appOrigin()}/%`));
  if (currentProducts === 0) await resetDemo();
}
