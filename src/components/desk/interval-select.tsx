import type { ComponentProps } from 'react';
import { checkIntervals } from '@/products/intervals';
import { CheckInterval } from './check-interval';

export function IntervalSelect(properties: ComponentProps<'select'>) {
  return (
    <select {...properties}>
      {checkIntervals.map((minutes) => (
        <option key={minutes} value={minutes}>
          <CheckInterval minutes={minutes} />
        </option>
      ))}
    </select>
  );
}
