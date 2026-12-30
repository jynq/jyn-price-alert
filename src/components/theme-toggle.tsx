'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { revealTheme } from '@/lib/reveal-theme';
import { parseTheme, themeCookie, type Theme } from '@/lib/theme';

const yearSeconds = 31_536_000;

function activeTheme(): Theme {
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  return parseTheme(document.documentElement.dataset.theme) ?? systemTheme;
}

export function ThemeToggle() {
  const translate = useTranslations('theme');
  const router = useRouter();

  function toggle(origin: Element) {
    const theme = activeTheme() === 'dark' ? 'light' : 'dark';
    document.cookie = `${themeCookie}=${theme}; path=/; max-age=${yearSeconds}; samesite=lax`;
    revealTheme(origin, () => {
      document.documentElement.dataset.theme = theme;
    });
    router.refresh();
  }

  return (
    <button type="button" className="theme-toggle" aria-label={translate('toggle')} title={translate('toggle')} onClick={(event) => toggle(event.currentTarget)}>
      <svg className="moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
      </svg>
      <svg className="sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    </button>
  );
}
