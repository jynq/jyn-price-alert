import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export default function NotFoundPage() {
  const translate = useTranslations('notFound');

  return (
    <main className="not-found">
      <h1>{translate('title')}</h1>
      <Link href="/">{translate('back')}</Link>
    </main>
  );
}
