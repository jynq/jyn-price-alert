import { describe, expect, it } from 'vitest';
import type { ProductReading } from '@/pricing/types';
import { assessReading, type KnownState } from '@/worker/assess-reading';

const now = new Date('2026-12-28T12:00:00Z');
const known: KnownState = {
  priceMinor: 10000,
  currency: 'PLN',
  priceType: 'exact',
  availability: 'in_stock',
  unconfirmedPriceMinor: null,
  lastRecordedAt: new Date('2026-12-28T11:00:00Z'),
};

function reading(amountMinor: number | null, extra: Partial<ProductReading> = {}): ProductReading {
  return {
    name: 'Sample',
    price: amountMinor === null ? null : { amountMinor, currency: 'PLN', type: 'exact' },
    availability: 'in_stock',
    ...extra,
  };
}

describe('assessReading', () => {
  it('skips a repeated value and records a change', () => {
    expect(assessReading(known, reading(10000), now)).toBe('unchanged');
    expect(assessReading(known, reading(9900), now)).toBe('record');
    expect(assessReading(known, reading(10000, { availability: 'out_of_stock' }), now)).toBe('record');
  });

  it('records a price that starts to need a coupon', () => {
    const couponPrice = { amountMinor: 10000, currency: 'PLN', type: 'coupon' as const };
    expect(assessReading(known, reading(null, { price: couponPrice }), now)).toBe('record');
  });

  it('records a heartbeat after a day', () => {
    const lastRecordedAt = new Date('2026-12-27T12:00:00Z');
    expect(assessReading({ ...known, lastRecordedAt }, reading(10000), now)).toBe('record');
  });

  it('asks for a second reading after a jump above 50%', () => {
    expect(assessReading(known, reading(5000), now)).toBe('record');
    expect(assessReading(known, reading(4900), now)).toBe('unconfirmed');
    expect(assessReading(known, reading(15100), now)).toBe('unconfirmed');
    expect(assessReading({ ...known, unconfirmedPriceMinor: 4900 }, reading(4900), now)).toBe('record');
    expect(assessReading({ ...known, unconfirmedPriceMinor: 4900 }, reading(100), now)).toBe('unconfirmed');
  });
});
