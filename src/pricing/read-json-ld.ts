import { parsePrice, toMinorUnits } from './parse-price';
import type { Availability, Money, ProductReading } from './types';

type Node = Record<string, unknown>;

function toNodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(toNodes);
  return value !== null && typeof value === 'object' ? [value as Node] : [];
}

function hasType(node: Node, type: string): boolean {
  return [node['@type']].flat().some((name) => String(name).split('/').at(-1) === type);
}

function findProducts(value: unknown): Node[] {
  return toNodes(value).flatMap((node) => [
    ...(hasType(node, 'Product') ? [node] : []),
    ...toNodes(node['@graph']).flatMap(findProducts),
    ...toNodes(node.hasVariant).flatMap(findProducts),
  ]);
}

function pathOf(value: unknown, base: URL): string | null {
  return typeof value === 'string' && URL.canParse(value, base) ? new URL(value, base).pathname : null;
}

function selectProduct(products: Node[], url: URL): Node | null {
  const offered = products.filter((product) => toNodes(product.offers).length > 0);
  if (offered.length <= 1) return offered[0] ?? null;

  const matching = offered.filter(
    (product) => (pathOf(product.url, url) ?? pathOf(product['@id'], url)) === url.pathname,
  );
  return matching.length === 1 ? (matching[0] ?? null) : null;
}

function readMoney(amount: unknown, currency: unknown): Money | null {
  const code = typeof currency === 'string' ? currency.trim().toUpperCase() : undefined;
  if (typeof amount === 'string' && !/^\s*\d+(\.\d+)?\s*$/.test(amount)) {
    const parsed = parsePrice(amount, code);
    return parsed && { amountMinor: parsed.amountMinor, currency: parsed.currency };
  }
  if ((typeof amount !== 'number' && typeof amount !== 'string') || !code) return null;
  const amountMinor = toMinorUnits(Number(amount), code);
  return amountMinor === null ? null : { amountMinor, currency: code };
}

function readOfferPrice(offer: Node): Money | null {
  const specification = toNodes(offer.priceSpecification).find(
    ({ priceType }) => !/ListPrice|StrikethroughPrice/.test(String(priceType)),
  );
  return (
    readMoney(offer.lowPrice ?? offer.price, offer.priceCurrency) ??
    readMoney(specification?.price, specification?.priceCurrency ?? offer.priceCurrency)
  );
}

function readAvailability(offer: Node): Availability {
  const value = String(offer.availability ?? '').split('/').at(-1);
  if (/^(InStock|LimitedAvailability|OnlineOnly|InStoreOnly)$/.test(value ?? '')) return 'in_stock';
  if (/^(OutOfStock|SoldOut|Discontinued|BackOrder|PreOrder|PreSale)$/.test(value ?? '')) return 'out_of_stock';
  return 'unknown';
}

function isRange(offer: Node, price: Money): boolean {
  if (!hasType(offer, 'AggregateOffer')) return false;
  const highPrice = readMoney(offer.highPrice, offer.priceCurrency);
  return highPrice ? highPrice.amountMinor !== price.amountMinor : Number(offer.offerCount) !== 1;
}

export function readJsonLd(documents: unknown[], url: URL, hasCoupon: boolean): ProductReading | null {
  const product = selectProduct(documents.flatMap(findProducts), url);
  if (!product || typeof product.name !== 'string' || !product.name.trim()) return null;

  const offers = toNodes(product.offers);
  const availabilities = offers.map(readAvailability);
  const availability =
    availabilities.find((value) => value === 'in_stock') ??
    availabilities.find((value) => value === 'out_of_stock') ??
    'unknown';

  const priced = offers
    .filter((offer) => readAvailability(offer) === availability)
    .flatMap((offer) => {
      const price = readOfferPrice(offer);
      return price ? [{ ...price, isRange: isRange(offer, price) }] : [];
    })
    .sort((left, right) => left.amountMinor - right.amountMinor);

  const cheapest = priced[0];
  if (!cheapest) {
    return availability === 'out_of_stock' ? { name: product.name.trim(), price: null, availability } : null;
  }
  if (priced.some(({ currency }) => currency !== cheapest.currency)) return null;

  const hasRange = cheapest.isRange || priced.at(-1)?.amountMinor !== cheapest.amountMinor;
  return {
    name: product.name.trim(),
    price: {
      amountMinor: cheapest.amountMinor,
      currency: cheapest.currency,
      type: hasCoupon ? 'coupon' : hasRange ? 'from' : 'exact',
    },
    availability,
  };
}
