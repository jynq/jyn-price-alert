import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { prepareDemo } from '@/demo/reset-demo';
import { redirect } from '@/i18n/navigation';
import { findFirstProductId } from '@/products/queries';

export default async function DeskPage({ params }: PageProps<'/[locale]'>) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  await prepareDemo();
  const [translate, productId] = await Promise.all([getTranslations('desk'), findFirstProductId()]);
  if (productId) redirect({ href: `/products/${productId}`, locale });

  return (
    <main className="desk-empty">
      <h2>{translate('emptyTitle')}</h2>
      <p>{translate('emptyText')}</p>
    </main>
  );
}
