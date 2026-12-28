import { useTranslations } from 'next-intl';
import { describeInterval } from '@/products/intervals';

export function CheckInterval({ minutes }: { minutes: number }) {
  const translate = useTranslations('panel.intervals');
  const { unit, count } = describeInterval(minutes);
  return translate(unit, { count });
}
