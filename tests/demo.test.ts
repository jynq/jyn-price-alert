import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveAlertRule } from '@/alerts/actions';
import { GET } from '@/app/api/demo/route';
import { getDatabase } from '@/database/client';
import { domainSlots, products, shopProducts } from '@/database/schema';
import { demoProducts } from '@/demo/products';
import { prepareDemo, resetDemo } from '@/demo/reset-demo';
import { addProduct, changeCheckInterval, previewProduct, removeProduct } from '@/products/actions';
import { getProductDetails, listDeskProducts } from '@/products/queries';
import { changeShopProduct } from '@/shop/actions';
import { productJsonLd } from '@/shop/product-json-ld';
import { getShopProduct, isShopSlug, shopSlugOf } from '@/shop/products';

vi.mock('next/cache', () => ({ refresh: vi.fn() }));

const origin = 'https://demo.example';
const coffeeMachine = demoProducts.find((product) => product.slug === 'coffee-machine')?.id ?? '';

const fetchMock = vi.fn<typeof fetch>(async (address) => {
  const slug = String(address).split('/').at(-1) ?? '';
  const product = isShopSlug(slug) ? await getShopProduct(slug) : undefined;
  if (!product) return new Response(null, { status: 404 });
  return new Response(`<script type="application/ld+json">${productJsonLd(slug, product)}</script>`);
});

function callReset(authorization?: string) {
  return GET(new Request(`${origin}/api/demo`, { headers: authorization ? { authorization } : {} }));
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('APP_URL', '');
  vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'demo.example');
  vi.stubEnv('DEMO_MODE', 'true');
});

afterEach(() => {
  fetchMock.mockClear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('recognizes test shop products', () => {
  expect(shopSlugOf(`${origin}/en/shop/lamp`)).toBe('lamp');
  expect(shopSlugOf(`${origin}/en/shop/other`)).toBeNull();
  expect(shopSlugOf('https://www.x-kom.pl/en/shop/lamp')).toBeNull();
});

describe.skipIf(!process.env.DATABASE_URL)('demo', () => {
  beforeEach(async () => {
    await getDatabase().delete(products);
    await getDatabase().delete(domainSlots);
  });

  it('creates the products once, even for simultaneous visitors', async () => {
    await Promise.all([prepareDemo(), prepareDemo()]);
    const { products: listed } = await listDeskProducts();
    expect(listed.map((product) => product.id).sort()).toEqual(demoProducts.map((product) => product.id).sort());
    expect(listed.every((product) => product.prices.length >= 3)).toBe(true);
  });

  it('moves the products to a new domain', async () => {
    await prepareDemo();
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'new.example');
    await prepareDemo();
    const addresses = await getDatabase().select({ url: products.url }).from(products);
    expect(addresses).toHaveLength(demoProducts.length);
    expect(addresses.every(({ url }) => url.startsWith('https://new.example/'))).toBe(true);
  });

  it('starts with alerts that can still fire', async () => {
    await resetDemo();
    for (const { id } of demoProducts) {
      const product = await getProductDetails(id);
      if (product?.target) expect(product.priceMinor).toBeGreaterThan(product.target);
      else expect(product?.status).toBe('out_of_stock');
    }
  });

  it('shows an alert right after a change in the test shop', async () => {
    await resetDemo();
    await changeShopProduct('coffee-machine');
    expect(await getProductDetails(coffeeMachine)).toMatchObject({
      status: 'in_stock',
      notifications: [{ channel: 'panel', status: 'sent' }],
    });
    await changeShopProduct('coffee-machine');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('blocks changes made by guests', async () => {
    await resetDemo();
    expect(await previewProduct('https://www.x-kom.pl/p/1')).toEqual({ status: 'unsupported_shop' });
    expect(await addProduct(`${origin}/en/shop/lamp`, 60)).toBeNull();
    await removeProduct(coffeeMachine);
    await changeCheckInterval(coffeeMachine, 60);
    const settings = { type: 'below', value: 1, channel: 'panel', locale: 'en' };
    expect(await saveAlertRule(coffeeMachine, settings)).toBe(false);
    expect(await getProductDetails(coffeeMachine)).toMatchObject({
      checkIntervalMinutes: 1440,
      rule: { type: 'restock' },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('resets only with the secret and only in demo mode', async () => {
    vi.stubEnv('CRON_SECRET', 'secret');
    await resetDemo();
    await getDatabase().update(shopProducts).set({ priceMinor: 1 }).where(eq(shopProducts.slug, 'lamp'));
    expect((await callReset()).status).toBe(401);
    expect((await callReset('Bearer secret')).status).toBe(200);
    expect((await getShopProduct('lamp'))?.priceMinor).toBe(33900);
    vi.stubEnv('DEMO_MODE', '');
    expect((await callReset('Bearer secret')).status).toBe(404);
    await expect(resetDemo()).rejects.toThrow();
  });
});
