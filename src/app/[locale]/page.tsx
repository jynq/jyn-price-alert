import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/language-switcher';

export default async function DeskPage({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const translate = await getTranslations();

  return (
    <div className="desk">
      <aside>
        <header>
          <h1>{translate('app.name')}</h1>
          <LanguageSwitcher />
        </header>
        <section>
          <h2>{translate('desk.products')}</h2>
          <p>{translate('desk.noProducts')}</p>
        </section>
      </aside>
      <main>
        <h2>{translate('desk.emptyTitle')}</h2>
        <p>{translate('desk.emptyText')}</p>
      </main>
    </div>
  );
}
