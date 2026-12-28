import { useFormatter, useTranslations } from 'next-intl';
import type { PriceType } from '@/pricing/types';

type PriceProps = { amountMinor: number | null; currency: string | null; type?: PriceType | null };

export function Price({ amountMinor, currency, type }: PriceProps) {
  const translate = useTranslations('panel.price');
  const format = useFormatter();
  if (amountMinor === null || currency === null) return translate('none');
  const price = format.number(amountMinor / 100, { style: 'currency', currency, useGrouping: 'always' });
  return translate(type ?? 'exact', { price });
}
