import { useTranslations } from 'next-intl';
import type { ProductStatus as Status } from '@/products/queries';

export function ProductStatus({ status }: { status: Status }) {
  const translate = useTranslations('panel.status');
  return <span className={`status ${status}`}>{translate(status)}</span>;
}
