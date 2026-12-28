import { createFormatter, createTranslator, type Locale } from 'next-intl';
import type { alertNotifications } from '@/database/schema';
import { shopSlugOf } from '@/shop/products';
import type { AlertMessage } from './channels';

type Notification = Pick<
  typeof alertNotifications.$inferSelect,
  'ruleType' | 'locale' | 'priceMinor' | 'currency' | 'priceType' | 'previousPriceMinor'
>;

export async function composeMessage(
  { ruleType, locale, priceMinor, currency, priceType, previousPriceMinor }: Notification,
  product: { name: string | null; url: string },
): Promise<AlertMessage> {
  const { default: messages } = await import(`../../messages/${locale}.json`);
  const translate = createTranslator({ locale: locale as Locale, messages });
  const format = createFormatter({ locale });
  const showPrice = (amountMinor: number, type: string) =>
    currency === null
      ? translate('panel.price.none')
      : translate(`panel.price.${type}`, {
          price: format.number(amountMinor / 100, { style: 'currency', currency, useGrouping: 'always' }),
        });

  const slug = shopSlugOf(product.url);
  const shop = slug ? translate('shop.name') : new URL(product.url).hostname.replace(/^www\./, '');
  const name = slug ? translate(`shop.products.${slug}`) : (product.name ?? product.url);
  const lines = [translate('notification.shop', { shop })];
  if (previousPriceMinor !== null && previousPriceMinor !== priceMinor) {
    lines.unshift(translate('notification.previousPrice', { price: showPrice(previousPriceMinor, 'exact') }));
  }
  if (priceMinor !== null) {
    lines.unshift(translate('notification.price', { price: showPrice(priceMinor, priceType ?? 'exact') }));
  }
  return {
    title: translate(`notification.title.${ruleType}`, { name }),
    lines,
    url: product.url,
  };
}
