'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { parseTheme, themeCookie, type Theme } from '@/lib/theme';

const yearSeconds = 31_536_000;

function activeTheme(): Theme {
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  return parseTheme(document.documentElement.dataset.theme) ?? systemTheme;
}

export function ThemeToggle() {
  const translate = useTranslations('theme');
  const router = useRouter();

  function toggle() {
    const theme = activeTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    document.cookie = `${themeCookie}=${theme}; path=/; max-age=${yearSeconds}; samesite=lax`;
    router.refresh();
  }

  return (
    <button type="button" className="theme-toggle" aria-label={translate('toggle')} title={translate('toggle')} onClick={toggle}>
      <svg className="moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
      </svg>
      <svg className="sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" />
      </svg>
    </button>
  );
}
