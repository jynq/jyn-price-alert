import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { prepareDemo } from '@/demo/reset-demo';
import { AddProduct } from '@/components/desk/add-product';
import { ProductList } from '@/components/desk/product-list';
import { SiteHeader } from '@/components/site-header';
import { Link } from '@/i18n/navigation';
import { isDemo } from '@/lib/environment';
import { version } from '../../../../package.json';
import { getProductLocalizer } from '@/products/localize';
import { listDeskProducts } from '@/products/queries';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function DeskLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await prepareDemo();
  const [translate, localize, { products, now }] = await Promise.all([
    getTranslations(),
    getProductLocalizer(),
    listDeskProducts(),
  ]);

  const shopLink = (
    <Link className={isDemo() ? 'primary' : 'desk-shop'} href="/shop">
      {translate('desk.openShop')}
    </Link>
  );
  const demoNote = (
    <>
      <p className="demo-note">{translate('desk.demo')}</p>
      {shopLink}
    </>
  );

  return (
    <div className="desk">
      <SiteHeader />
      <aside>
        {isDemo() ? demoNote : <AddProduct />}
        <ProductList products={products.map(localize)} now={now} />
        {!isDemo() && shopLink}
      </aside>
      {children}
      <footer className="site-footer">
        {translate('app.rights', { year: String(new Date().getFullYear()), version })}
      </footer>
    </div>
  );
}
