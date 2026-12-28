import { findShop } from '@/pricing/shops';

const maximumAddressLength = 2048;
const trackingParameter = /^(utm_.*|gclid|fbclid|msclkid)$/;

export function normalizeAddress(address: unknown): string | null {
  if (typeof address !== 'string' || address.length > maximumAddressLength) return null;
  const trimmed = address.trim();
  if (!URL.canParse(trimmed)) return null;
  const url = new URL(trimmed);
  if (!findShop(url)) return null;
  url.hash = '';
  const trackingNames = [...url.searchParams.keys()].filter((name) => trackingParameter.test(name));
  for (const name of trackingNames) url.searchParams.delete(name);
  return url.href;
}
