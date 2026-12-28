import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AddProduct } from '@/components/desk/add-product';
import { ProductList } from '@/components/desk/product-list';
import { LanguageSwitcher } from '@/components/language-switcher';
import { Link } from '@/i18n/navigation';
import { listDeskProducts } from '@/products/queries';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function DeskLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [translate, { products, now }] = await Promise.all([getTranslations(), listDeskProducts()]);

  return (
    <div className="desk">
      <aside>
        <header>
          <h1>{translate('app.name')}</h1>
          <LanguageSwitcher />
        </header>
        <AddProduct />
        <ProductList products={products} now={now} />
        <Link className="desk-shop" href="/shop">
          {translate('desk.openShop')}
        </Link>
      </aside>
      {children}
    </div>
  );
}
