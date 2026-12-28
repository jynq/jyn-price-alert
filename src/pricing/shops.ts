import { appOrigin, isDemo } from '@/lib/environment';

export type Shop = {
  couponMarker?: { attribute: string; value: string };
};

const shops: Record<string, Shop> = {
  'mediaexpert.pl': {},
  'morele.net': { couponMarker: { attribute: 'data-testid', value: 'product-discount-code' } },
  'x-kom.pl': { couponMarker: { attribute: 'id', value: 'coupon-code' } },
  'ceneo.pl': {},
};

export function findShop(url: URL): Shop | null {
  if (url.origin === appOrigin()) {
    return /^\/(pl|en)\/shop\//.test(url.pathname) ? {} : null;
  }
  if (isDemo()) return null;
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  const host = url.hostname.replace(/^www\./, '');
  return Object.hasOwn(shops, host) ? (shops[host] ?? null) : null;
}
