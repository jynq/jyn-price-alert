import { describe, expect, it } from 'vitest';
import {
  dayMilliseconds,
  listChanges,
  pricesIn,
  soldOutPeriods,
  summarize,
  type HistoryPoint,
} from '@/products/history';

const now = 100 * dayMilliseconds;

function point(daysAgo: number, priceMinor: number | null, extra: Partial<HistoryPoint> = {}): HistoryPoint {
  return { at: now - daysAgo * dayMilliseconds, priceMinor, currency: 'PLN', availability: 'in_stock', ...extra };
}

describe('price summary', () => {
  it('uses the price that was valid when the 30-day window started', () => {
    const prices = pricesIn([point(70, 10000), point(40, 8000), point(20, 12000), point(10, 9000)], 'PLN');
    expect(summarize(prices, now)).toEqual({ lowestMinor: 8000, averageMinor: 9500, change: 0.125 });
  });

  it('compares with the first reading of a recently added product', () => {
    const prices = pricesIn([point(2, 10000), point(1, 9000)], 'PLN');
    expect(summarize(prices, now)).toEqual({ lowestMinor: 9000, averageMinor: 9500, change: 9000 / 10000 - 1 });
  });

  it('has no figures without a price', () => {
    expect(summarize(pricesIn([point(1, null)], 'PLN'), now)).toEqual({
      lowestMinor: null,
      averageMinor: null,
      change: null,
    });
  });

  it('skips repeated prices and other currencies', () => {
    const history = [point(3, 10000), point(2, 10000), point(1, 2500, { currency: 'EUR' })];
    expect(pricesIn(history, 'PLN')).toEqual([{ at: now - 3 * dayMilliseconds, priceMinor: 10000 }]);
  });
});

describe('change log', () => {
  it('lists the newest change first and skips repeated readings', () => {
    const history = [
      point(5, 10000),
      point(4, 10000),
      point(3, 9000),
      point(2, null, { availability: 'out_of_stock' }),
      point(1, 9500),
    ];
    expect(listChanges(history, 0).map((change) => change.kind)).toEqual([
      'restocked',
      'rose',
      'sold_out',
      'dropped',
      'started',
    ]);
  });

  it('uses readings from before the window only for comparison', () => {
    expect(listChanges([point(70, 10000), point(50, 9000)], now - 60 * dayMilliseconds)).toEqual([
      { kind: 'dropped', at: now - 50 * dayMilliseconds, beforeMinor: 10000, priceMinor: 9000, currency: 'PLN' },
    ]);
  });

  it('finds periods without stock', () => {
    const history = [
      point(5, 10000, { availability: 'out_of_stock' }),
      point(4, 10000, { availability: 'out_of_stock' }),
      point(3, 10000),
      point(1, 10000, { availability: 'out_of_stock' }),
    ];
    expect(soldOutPeriods(history, now)).toEqual([
      { from: now - 5 * dayMilliseconds, until: now - 3 * dayMilliseconds },
      { from: now - dayMilliseconds, until: now },
    ]);
  });
});
