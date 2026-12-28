import type { ShopState } from './change-product';

export const shopCurrency = 'PLN';

export function productJsonLd(name: string, { priceMinor, inStock }: ShopState): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    offers: {
      '@type': 'Offer',
      price: (priceMinor / 100).toFixed(2),
      priceCurrency: shopCurrency,
      availability: `https://schema.org/${inStock ? 'InStock' : 'OutOfStock'}`,
    },
  }).replace(/</g, '\\u003c');
}
