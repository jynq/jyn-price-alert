import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { HeaderTools } from './header-tools';

const authorAddress = 'https://jyn.com.pl/';

export function SiteHeader() {
  const translate = useTranslations('app');

  return (
    <header className="site-header">
      <a className="author-logo" href={authorAddress} aria-label={translate('author')}>
        <span aria-hidden="true">{'<'}</span>
        {translate('authorLogo')}
        <span aria-hidden="true">{'/>'}</span>
      </a>
      <Link className="app-name" href="/">
        {translate('name')}
      </Link>
      <HeaderTools />
    </header>
  );
}
