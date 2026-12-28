import { describe, expect, it } from 'vitest';
import { parsePrice, toMinorUnits } from '@/pricing/parse-price';

describe('parsePrice', () => {
  it.each([
    ['1 299,00 zł', 129900, 'PLN'],
    ['1\u00a0299,00\u00a0zł', 129900, 'PLN'],
    ['1299.00 PLN', 129900, 'PLN'],
    ['1.299 zł', 129900, 'PLN'],
    ['1.299,99 €', 129999, 'EUR'],
    ['€29.99', 2999, 'EUR'],
    ['$1,299.50', 129950, 'USD'],
    ['£5', 500, 'GBP'],
    ['12,5 zł', 1250, 'PLN'],
    ['1 234 567,89 zł', 123456789, 'PLN'],
    ['49,- zł', 4900, 'PLN'],
  ])('reads %s', (text, amountMinor, currency) => {
    expect(parsePrice(text)).toEqual({ amountMinor, currency, isFrom: false });
  });

  it('marks a starting price', () => {
    expect(parsePrice('od 199 zł')).toEqual({ amountMinor: 19900, currency: 'PLN', isFrom: true });
  });

  it('uses the fallback currency only when the text has none', () => {
    expect(parsePrice('199,99', 'PLN')?.currency).toBe('PLN');
    expect(parsePrice('199,99 €', 'PLN')?.currency).toBe('EUR');
  });

  it.each(['', 'brak ceny', '199', '199 zł 249 zł', '0 zł', '12,34,5 zł'])('rejects "%s"', (text) => {
    expect(parsePrice(text)).toBeNull();
  });
});

describe('toMinorUnits', () => {
  it('avoids floating point errors', () => {
    expect(toMinorUnits(1.005, 'PLN')).toBe(101);
    expect(toMinorUnits(248.99, 'PLN')).toBe(24899);
  });

  it('respects currencies without decimals', () => {
    expect(toMinorUnits(1500, 'JPY')).toBe(1500);
  });
});
