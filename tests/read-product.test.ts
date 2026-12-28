import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readProduct } from '@/pricing/read-product';
import { productJsonLd } from '@/shop/product-json-ld';

const fetchMock = vi.fn<typeof fetch>();

function page(...documents: unknown[]): string {
  return documents.map((document) => `<script type="application/ld+json">${JSON.stringify(document)}</script>`).join('');
}

function respond(body: string | null, init?: ResponseInit) {
  fetchMock.mockResolvedValueOnce(new Response(body, init));
}

function product(offers: unknown, extra = {}) {
  return { '@context': 'https://schema.org', '@type': 'Product', name: 'Sample', offers, ...extra };
}

const offer = { '@type': 'Offer', price: '249.00', priceCurrency: 'PLN', availability: 'https://schema.org/InStock' };
const mediaExpert = 'https://www.mediaexpert.pl/sample';

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('APP_URL', 'http://localhost:3000');
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('shop pages', () => {
  it('reads an exact price from Media Expert', async () => {
    respond(page({ '@graph': [{ '@type': 'Organization' }] }, product(offer)));
    expect(await readProduct(mediaExpert)).toEqual({
      status: 'ok',
      product: {
        name: 'Sample',
        price: { amountMinor: 24900, currency: 'PLN', type: 'exact' },
        availability: 'in_stock',
      },
    });
  });

  it('marks the x-kom price that needs a coupon and ignores the list price', async () => {
    const listPrice = { price: 6900, priceCurrency: 'PLN', priceType: 'https://schema.org/ListPrice' };
    respond(
      `<button id="coupon-code">sale</button>${page(
        product({ ...offer, price: 5999, availability: 'http://schema.org/InStock', priceSpecification: [listPrice] }),
      )}`,
    );
    expect(await readProduct('https://www.x-kom.pl/p/1-sample.html')).toMatchObject({
      product: { price: { amountMinor: 599900, type: 'coupon' } },
    });
  });

  it('picks the Morele variant that matches the address', async () => {
    const group = { '@type': 'ProductGroup', name: 'Group' };
    const black = product({ ...offer, price: 199 }, { url: 'https://www.morele.net/black-1/' });
    const white = product({ ...offer, price: 189 }, { url: 'https://www.morele.net/white-2/' });
    const withoutOffer = { '@type': 'Product', url: 'https://www.morele.net/blue-3/' };
    respond(`<span data-testid="product-discount-code">CODE</span>${page([group, white, black, withoutOffer])}`);
    expect(await readProduct('https://www.morele.net/black-1/?source=list')).toMatchObject({
      product: { price: { amountMinor: 19900, type: 'coupon' } },
    });
  });

  it('reads the lowest Ceneo offer as a starting price', async () => {
    const aggregate = { ...offer, '@type': 'AggregateOffer', price: undefined, lowPrice: 979, highPrice: 1299 };
    respond(page(product(aggregate)));
    expect(await readProduct('https://www.ceneo.pl/1')).toMatchObject({
      product: { price: { amountMinor: 97900, type: 'from' } },
    });
  });

  it('reads the test shop', async () => {
    const json = productJsonLd('Lamp </script>', { basePriceMinor: 31900, priceMinor: 28900, inStock: false });
    respond(`<script type="application/ld+json">${json}</script>`);
    expect(await readProduct('http://localhost:3000/en/shop/lamp')).toEqual({
      status: 'ok',
      product: {
        name: 'Lamp </script>',
        price: { amountMinor: 28900, currency: 'PLN', type: 'exact' },
        availability: 'out_of_stock',
      },
    });
  });

  it('accepts a missing price only when the product is out of stock', async () => {
    respond(page(product({ availability: 'OutOfStock' })));
    expect(await readProduct(mediaExpert)).toMatchObject({
      status: 'ok',
      product: { price: null, availability: 'out_of_stock' },
    });
    respond(page(product({ availability: 'InStock' })));
    expect(await readProduct(mediaExpert)).toEqual({ status: 'structure_changed' });
  });

  it('refuses to guess between several products', async () => {
    respond(page(product(offer), product({ ...offer, price: 10 })));
    expect(await readProduct(mediaExpert)).toEqual({ status: 'structure_changed' });
  });

  it('survives broken JSON next to a valid product', async () => {
    respond(`<script type="application/ld+json">{broken</script>${page(product(offer))}`);
    expect(await readProduct(mediaExpert)).toMatchObject({ status: 'ok' });
  });
});

describe('fetching', () => {
  it.each([
    'not an address',
    'https://allegro.pl/oferta/1',
    'http://www.mediaexpert.pl/sample',
    'https://mediaexpert.pl.example.com/sample',
    'https://user@www.mediaexpert.pl/sample',
    'https://www.mediaexpert.pl:8443/sample',
    'http://169.254.169.254/latest/meta-data',
    'http://localhost:3000/api/health',
    'https://constructor/',
  ])('never contacts %s', async (address) => {
    expect(await readProduct(address)).toEqual({ status: 'unsupported_shop' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('follows a redirect inside the shop', async () => {
    respond(null, { status: 301, headers: { location: '/new-address' } });
    respond(page(product(offer)));
    expect(await readProduct(mediaExpert)).toMatchObject({ status: 'ok' });
    expect(String(fetchMock.mock.calls[1]?.[0])).toBe('https://www.mediaexpert.pl/new-address');
  });

  it('does not follow a redirect to another host', async () => {
    respond(null, { status: 302, headers: { location: 'http://127.0.0.1/' } });
    expect(await readProduct(mediaExpert)).toEqual({ status: 'unsupported_shop' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stops at a captcha', async () => {
    respond(null, { status: 302, headers: { location: '/Captcha/Add' } });
    expect(await readProduct(mediaExpert)).toEqual({ status: 'blocked' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stops after three redirects', async () => {
    for (let count = 0; count < 4; count += 1) respond(null, { status: 302, headers: { location: '/loop' } });
    expect(await readProduct(mediaExpert)).toEqual({ status: 'shop_error' });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it.each([
    [403, {}, 'blocked'],
    [503, { 'cf-mitigated': 'challenge' }, 'blocked'],
    [429, {}, 'rate_limited'],
    [404, {}, 'not_found'],
    [500, {}, 'shop_error'],
  ])('maps HTTP %i %o to %s', async (status, headers, expected) => {
    respond('', { status, headers });
    expect(await readProduct(mediaExpert)).toEqual({ status: expected });
  });

  it('gives up on an oversized page', async () => {
    respond('x'.repeat(5_000_001));
    expect(await readProduct(mediaExpert)).toEqual({ status: 'structure_changed' });
  });

  it('tells a timeout from a network error', async () => {
    fetchMock.mockRejectedValueOnce(new DOMException('Too slow', 'TimeoutError'));
    expect(await readProduct(mediaExpert)).toEqual({ status: 'timeout' });
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect(await readProduct(mediaExpert)).toEqual({ status: 'network_error' });
  });
});
