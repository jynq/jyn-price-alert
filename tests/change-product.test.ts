import { describe, expect, it } from 'vitest';
import { changeProduct } from '@/shop/change-product';

const initial = { basePriceMinor: 100000, priceMinor: 100000, inStock: true };

function sequence(...values: number[]) {
  return () => values.shift() ?? 0;
}

describe('changeProduct', () => {
  it('can sell out and always comes back next', () => {
    const soldOut = changeProduct(initial, sequence(0.1));
    expect(soldOut).toEqual({ ...initial, inStock: false });
    expect(changeProduct(soldOut)).toEqual(initial);
  });

  it('lowers and raises the price', () => {
    expect(changeProduct(initial, sequence(0.5, 0, 0.1)).priceMinor).toBe(95000);
    expect(changeProduct(initial, sequence(0.5, 0, 0.9)).priceMinor).toBe(105000);
  });

  it('keeps the price near the base price and always changes something', () => {
    let state = initial;
    for (let step = 0; step < 2000; step += 1) {
      const next = changeProduct(state);
      expect(next).not.toEqual(state);
      expect(next.priceMinor).toBeGreaterThanOrEqual(60000);
      expect(next.priceMinor).toBeLessThanOrEqual(120000);
      state = next;
    }
  });
});
