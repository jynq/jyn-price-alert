import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDatabase } from '@/database/client';
import { domainSlots, priceHistory, products } from '@/database/schema';
import { addProduct, changeCheckInterval, checkNow, previewProduct, removeProduct } from '@/products/actions';
import { normalizeAddress } from '@/products/address';
import { dayMilliseconds } from '@/products/history';
import { getProductDetails, listDeskProducts } from '@/products/queries';
import { productJsonLd } from '@/shop/product-json-ld';

vi.mock('next/cache', () => ({ refresh: vi.fn() }));

const fetchMock = vi.fn<typeof fetch>();
const address = 'http://localhost:3000/en/shop/lamp';

function respondWith(priceMinor: number) {
  const json = productJsonLd('Lamp', { basePriceMinor: priceMinor, priceMinor, inStock: true });
  fetchMock.mockImplementation(async () => new Response(`<script type="application/ld+json">${json}</script>`));
}

async function addLamp() {
  const productId = await addProduct(address, 60);
  if (!productId) throw new Error('Product was not added');
  return productId;
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('APP_URL', 'http://localhost:3000');
  respondWith(31900);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('product address', () => {
  it('removes tracking parameters and the fragment', () => {
    expect(normalizeAddress(' https://WWW.x-kom.pl/p/1-lamp.html?utm_source=mail&sort=price&gclid=1#reviews ')).toBe(
      'https://www.x-kom.pl/p/1-lamp.html?sort=price',
    );
  });

  it.each(['', 'lamp', 'https://example.com/lamp', 'http://127.0.0.1/en/shop/lamp', null, `${address}${'a'.repeat(3000)}`])(
    'rejects %s',
    (value) => expect(normalizeAddress(value)).toBeNull(),
  );
});

describe.skipIf(!process.env.DATABASE_URL)('product actions', () => {
  beforeEach(async () => {
    await getDatabase().delete(products);
    await getDatabase().delete(domainSlots);
  });

  it('previews a product without saving it', async () => {
    expect(await previewProduct(address)).toMatchObject({ status: 'ok', product: { name: 'Lamp' } });
    expect(await previewProduct('https://example.com')).toEqual({ status: 'unsupported_shop' });
    expect(await getDatabase().$count(products)).toBe(0);
  });

  it('does not wait long for a busy shop', async () => {
    await getDatabase()
      .insert(domainSlots)
      .values({ domain: 'x-kom.pl', nextAllowedAt: new Date(Date.now() + 60_000) });
    expect(await previewProduct('https://www.x-kom.pl/p/1')).toEqual({ status: 'busy' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('adds a product with its first price and never twice', async () => {
    const productId = await addLamp();
    expect(await getProductDetails(productId)).toMatchObject({
      name: 'Lamp',
      status: 'in_stock',
      priceMinor: 31900,
      checkIntervalMinutes: 60,
      prices: [{ priceMinor: 31900 }],
    });
    expect(await addProduct(`${address}#details`, 60)).toBe(productId);
    expect(await getDatabase().$count(products)).toBe(1);
  });

  it('refuses unknown shops and intervals', async () => {
    expect(await addProduct('https://example.com', 60)).toBeNull();
    expect(await addProduct(address, 1)).toBeNull();
    expect(await getDatabase().$count(products)).toBe(0);
  });

  it('plans the next check after the interval changes', async () => {
    const productId = await addLamp();
    await changeCheckInterval(productId, 1440);
    await changeCheckInterval(productId, 5);
    const product = await getProductDetails(productId);
    expect(product?.checkIntervalMinutes).toBe(1440);
    expect(product?.nextCheckAt.getTime()).toBe((product?.lastCheckedAt?.getTime() ?? 0) + dayMilliseconds);
  });

  it('checks on demand at most once a minute', async () => {
    const productId = await addLamp();
    respondWith(29900);
    expect(await checkNow(productId)).toBe('recent');
    await getDatabase().update(products).set({ lastCheckedAt: new Date(0) }).where(eq(products.id, productId));
    expect(await checkNow(productId)).toBe('checked');
    expect(await getProductDetails(productId)).toMatchObject({ priceMinor: 29900 });
  });

  it('removes a product with its history', async () => {
    await removeProduct(await addLamp());
    expect(await getDatabase().$count(priceHistory)).toBe(0);
  });

  it('reads the window and the last price before it', async () => {
    const productId = await addLamp();
    await getDatabase().delete(priceHistory);
    await getDatabase()
      .insert(priceHistory)
      .values(
        [90, 70, 10].map((days, index) => ({
          productId,
          priceMinor: 10000 + index,
          currency: 'PLN',
          availability: 'in_stock' as const,
          recordedAt: new Date(Date.now() - days * dayMilliseconds),
        })),
      );
    const [product] = (await listDeskProducts()).products;
    expect(product?.prices.map((price) => price.priceMinor)).toEqual([10001, 10002]);
  });

  it('ignores a malformed product id', async () => {
    expect(await getProductDetails('1')).toBeNull();
    await removeProduct('1');
  });
});
