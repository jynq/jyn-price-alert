import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { checkIntervals } from '@/products/intervals';

export function IntervalSelect(properties: ComponentProps<'select'>) {
  const translate = useTranslations('panel.intervals');
  return (
    <select {...properties}>
      {checkIntervals.map((minutes) => (
        <option key={minutes} value={minutes}>
          {translate(`${minutes}`)}
        </option>
      ))}
    </select>
  );
}
