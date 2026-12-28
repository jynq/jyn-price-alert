import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Link } from '@/i18n/navigation';
import { shopCurrency } from '@/shop/product-json-ld';
import { listShopProducts } from '@/shop/products';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/[locale]/shop'>): Promise<Metadata> {
  const { locale } = await params;
  const translate = await getTranslations({ locale: locale as Locale, namespace: 'shop' });
  return { title: translate('name'), robots: { index: false } };
}

export default async function ShopPage({ params }: PageProps<'/[locale]/shop'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [translate, format, products] = await Promise.all([
    getTranslations('shop'),
    getFormatter(),
    listShopProducts(),
  ]);

  return (
    <main className="shop">
      <header>
        <h1>{translate('name')}</h1>
        <LanguageSwitcher />
      </header>
      <p>{translate('intro')}</p>
      <ul>
        {products.map(({ slug, priceMinor, inStock }) => (
          <li key={slug}>
            <Link href={`/shop/${slug}`}>{translate(`products.${slug}`)}</Link>
            <span>{translate(inStock ? 'inStock' : 'outOfStock')}</span>
            <strong>{format.number(priceMinor / 100, { style: 'currency', currency: shopCurrency })}</strong>
          </li>
        ))}
      </ul>
      <Link href="/">{translate('backToApp')}</Link>
    </main>
  );
}
