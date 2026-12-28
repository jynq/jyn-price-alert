import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/worker/route';
import { getDatabase } from '@/database/client';
import { checkRuns, domainSlots, priceHistory, products } from '@/database/schema';
import { productJsonLd } from '@/shop/product-json-ld';
import { runInBackground } from '@/worker/background-worker';
import { reserveDomainSlot } from '@/worker/domain-slots';
import { runWorker } from '@/worker/run-worker';

const fetchMock = vi.fn<typeof fetch>();

function respondWith(priceMinor: number, inStock = true) {
  const json = productJsonLd('Lamp', { basePriceMinor: priceMinor, priceMinor, inStock });
  fetchMock.mockImplementation(async () => new Response(`<script type="application/ld+json">${json}</script>`));
}

async function addProduct(url = 'http://localhost:3000/en/shop/lamp') {
  const [product] = await getDatabase().insert(products).values({ url }).returning();
  if (!product) throw new Error('Product was not created');
  return product.id;
}

async function getProduct(id: string) {
  const [product] = await getDatabase().select().from(products).where(eq(products.id, id));
  if (!product) throw new Error('Product does not exist');
  return product;
}

function makeDue(id: string) {
  return getDatabase().update(products).set({ nextCheckAt: new Date(0) }).where(eq(products.id, id));
}

function makeRetryDue() {
  return getDatabase().execute(sql`update price_alert_queue.job set start_after = now() where state = 'retry'`);
}

describe.skipIf(!process.env.DATABASE_URL)('worker', () => {
  beforeEach(async () => {
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('APP_URL', 'http://localhost:3000');
    await getDatabase().delete(products);
    await getDatabase().delete(domainSlots);
    await getDatabase().execute(sql`drop schema if exists price_alert_queue cascade`);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('records changes only and plans the next check', async () => {
    const id = await addProduct();
    respondWith(31900);
    expect(await runWorker()).toEqual({ ok: 1 });
    expect(await getProduct(id)).toMatchObject({ name: 'Lamp', priceMinor: 31900, availability: 'in_stock' });
    expect((await getProduct(id)).nextCheckAt.getTime()).toBeGreaterThan(Date.now() + 359 * 60_000);
    expect(await runWorker()).toEqual({});

    await makeDue(id);
    await runWorker();
    expect(await getDatabase().$count(priceHistory)).toBe(1);
    expect(await getDatabase().$count(checkRuns)).toBe(2);

    await makeDue(id);
    respondWith(29900, false);
    await runWorker();
    expect(await getDatabase().$count(priceHistory)).toBe(2);
    expect(await getProduct(id)).toMatchObject({ priceMinor: 29900, availability: 'out_of_stock' });
  });

  it('confirms a suspicious price with a second reading', async () => {
    const id = await addProduct();
    respondWith(30000);
    await runWorker();
    await makeDue(id);
    respondWith(300);
    expect(await runWorker()).toEqual({ unconfirmed: 1 });
    expect(await getProduct(id)).toMatchObject({ priceMinor: 30000, lastStatus: 'unconfirmed' });
    expect((await getProduct(id)).nextCheckAt.getTime()).toBeLessThan(Date.now() + 6 * 60_000);

    await makeDue(id);
    expect(await runWorker()).toEqual({ ok: 1 });
    expect(await getProduct(id)).toMatchObject({ priceMinor: 300, unconfirmedPriceMinor: null });
  });

  it('retries a temporary failure three times, then waits for the next interval', async () => {
    const id = await addProduct();
    fetchMock.mockImplementation(async () => new Response('', { status: 500 }));
    for (let attempt = 0; attempt < 4; attempt += 1) {
      expect(await runWorker()).toEqual({ shop_error: 1 });
      expect(await runWorker()).toEqual({});
      await makeRetryDue();
    }
    expect(await runWorker()).toEqual({});
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect((await getProduct(id)).nextCheckAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('does not retry a blocked shop', async () => {
    const id = await addProduct();
    fetchMock.mockImplementation(async () => new Response('', { status: 403 }));
    expect(await runWorker()).toEqual({ blocked: 1 });
    await makeRetryDue();
    expect(await runWorker()).toEqual({});
    expect(await getProduct(id)).toMatchObject({ lastStatus: 'blocked' });
  });

  it('checks a product once when two runs overlap', async () => {
    await addProduct();
    respondWith(31900);
    await runWorker(0);
    await Promise.all([runWorker(), runWorker()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('postpones checks that would exceed the time budget', async () => {
    const id = await addProduct('https://www.mediaexpert.pl/lamp');
    await getDatabase()
      .insert(domainSlots)
      .values({ domain: 'mediaexpert.pl', nextAllowedAt: new Date(Date.now() + 60_000) });
    expect(await runWorker(2_000)).toEqual({ postponed: 1 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect((await getProduct(id)).nextCheckAt.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('spaces out concurrent requests to one domain', async () => {
    const waits = await Promise.all([1, 2, 3].map(() => reserveDomainSlot('example.com', 5_000, 60_000)));
    const [first = 0, second = 0, third = 0] = waits.map(Number).sort((left, right) => left - right);
    expect(first).toBeLessThan(100);
    expect(second).toBeGreaterThan(4_800);
    expect(third).toBeGreaterThan(9_800);
    expect(await reserveDomainSlot('other.com', 5_000, 0)).toBe(0);
    expect(await reserveDomainSlot('example.com', 5_000, 1_000)).toBeNull();
  });

  it('keeps checking in the background until stopped', async () => {
    const id = await addProduct();
    respondWith(31900);
    const controller = new AbortController();
    const running = runInBackground(controller.signal);
    await vi.waitFor(async () => expect(await getProduct(id)).toMatchObject({ priceMinor: 31900 }), 5_000);
    controller.abort();
    await running;
  });

  it('requires the secret', async () => {
    const call = (authorization?: string) =>
      POST(new Request('http://localhost/api/worker', { method: 'POST', headers: authorization ? { authorization } : {} }));
    expect((await call('Bearer undefined')).status).toBe(401);
    vi.stubEnv('WORKER_SECRET', 'secret');
    expect((await call()).status).toBe(401);
    expect((await call('Bearer wrong')).status).toBe(401);
    expect(await (await call('Bearer secret')).json()).toEqual({ checks: {}, alerts: {} });
  });
});
