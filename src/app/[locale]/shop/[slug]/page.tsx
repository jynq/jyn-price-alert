import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Link } from '@/i18n/navigation';
import { changeShopProduct } from '@/shop/actions';
import { findWatchedProduct } from '@/shop/check-watched-product';
import { productJsonLd, shopCurrency } from '@/shop/product-json-ld';
import { getShopProduct, isShopSlug } from '@/shop/products';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/[locale]/shop/[slug]'>): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isShopSlug(slug)) return {};
  const translate = await getTranslations({ locale: locale as Locale, namespace: 'shop' });
  return { title: translate(`products.${slug}`), robots: { index: false } };
}

export default async function ShopProductPage({ params }: PageProps<'/[locale]/shop/[slug]'>) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);
  if (!isShopSlug(slug)) notFound();
  const [translate, format, product, watchedId] = await Promise.all([
    getTranslations('shop'),
    getFormatter(),
    getShopProduct(slug),
    findWatchedProduct(slug),
  ]);
  if (!product) notFound();
  const name = translate(`products.${slug}`);

  return (
    <main className="shop">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: productJsonLd(name, product) }}
      />
      <header>
        <Link href="/shop">{translate('name')}</Link>
        <LanguageSwitcher />
      </header>
      <h1>{name}</h1>
      <div aria-live="polite">
        <p className="shop-price">
          {format.number(product.priceMinor / 100, { style: 'currency', currency: shopCurrency })}
        </p>
        <p>{translate(product.inStock ? 'inStock' : 'outOfStock')}</p>
      </div>
      <form action={changeShopProduct.bind(null, slug)}>
        <button type="submit">{translate('change')}</button>
      </form>
      {watchedId && <Link href={`/products/${watchedId}`}>{translate('openPanel')}</Link>}
    </main>
  );
}
