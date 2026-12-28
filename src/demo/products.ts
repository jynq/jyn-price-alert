import type { AlertRule } from '@/alerts/rules';
import type { ShopSlug } from '@/shop/products';

type DemoProduct = {
  id: string;
  slug: ShopSlug;
  name: string;
  history: { daysAgo: number; priceMinor: number; inStock: boolean }[];
  rule: Pick<AlertRule, 'type'> & Partial<AlertRule>;
};

export const demoProducts: DemoProduct[] = [
  {
    id: '5f0c1f0e-6b1f-4a57-9a53-0d1b8f5b1a01',
    slug: 'headphones',
    name: 'Aurio H7',
    history: [
      { daysAgo: 60, priceMinor: 129900, inStock: true },
      { daysAgo: 48, priceMinor: 119900, inStock: true },
      { daysAgo: 41, priceMinor: 129900, inStock: true },
      { daysAgo: 22, priceMinor: 124900, inStock: true },
      { daysAgo: 9, priceMinor: 114900, inStock: true },
      { daysAgo: 1, priceMinor: 104900, inStock: true },
    ],
    rule: { type: 'below', thresholdMinor: 100000 },
  },
  {
    id: '5f0c1f0e-6b1f-4a57-9a53-0d1b8f5b1a02',
    slug: 'coffee-machine',
    name: 'Morra Duo',
    history: [
      { daysAgo: 60, priceMinor: 239900, inStock: true },
      { daysAgo: 33, priceMinor: 219900, inStock: true },
      { daysAgo: 25, priceMinor: 219900, inStock: false },
      { daysAgo: 19, priceMinor: 224900, inStock: true },
      { daysAgo: 4, priceMinor: 224900, inStock: false },
    ],
    rule: { type: 'restock' },
  },
  {
    id: '5f0c1f0e-6b1f-4a57-9a53-0d1b8f5b1a03',
    slug: 'console',
    name: 'Piko 2',
    history: [
      { daysAgo: 60, priceMinor: 199900, inStock: true },
      { daysAgo: 50, priceMinor: 189900, inStock: true },
      { daysAgo: 31, priceMinor: 194900, inStock: true },
      { daysAgo: 17, priceMinor: 184900, inStock: true },
      { daysAgo: 5, priceMinor: 192900, inStock: true },
    ],
    rule: { type: 'drop', dropPercent: 5, referencePriceMinor: 192900 },
  },
  {
    id: '5f0c1f0e-6b1f-4a57-9a53-0d1b8f5b1a04',
    slug: 'lamp',
    name: 'Oslo',
    history: [
      { daysAgo: 60, priceMinor: 34900, inStock: true },
      { daysAgo: 28, priceMinor: 31900, inStock: true },
      { daysAgo: 12, priceMinor: 33900, inStock: true },
    ],
    rule: { type: 'below', thresholdMinor: 32000 },
  },
];
