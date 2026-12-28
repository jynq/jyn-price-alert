'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';

export function LanguageSwitcher() {
  const translate = useTranslations('language');
  const activeLocale = useLocale();
  const pathname = usePathname();

  return (
    <nav className="languages" aria-label={translate('label')}>
      {routing.locales.map((locale) => (
        <Link
          key={locale}
          href={pathname}
          locale={locale}
          aria-label={translate(locale)}
          aria-current={locale === activeLocale ? 'true' : undefined}
        >
          {locale.toUpperCase()}
        </Link>
      ))}
    </nav>
  );
}
