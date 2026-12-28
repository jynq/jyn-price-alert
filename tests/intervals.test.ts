import { describe, expect, it } from 'vitest';
import { checkIntervals, defaultCheckInterval, describeInterval, isCheckInterval } from '@/products/intervals';

describe('check intervals', () => {
  it('range from 15 minutes to a day and keep the earlier choices', () => {
    expect(checkIntervals[0]).toBe(15);
    expect(checkIntervals.at(-1)).toBe(1440);
    expect([60, 360, 1440, defaultCheckInterval].every(isCheckInterval)).toBe(true);
    expect(isCheckInterval(20)).toBe(false);
  });

  it('are described in minutes below an hour and in full hours above', () => {
    expect(describeInterval(45)).toEqual({ unit: 'minutes', count: 45 });
    expect(describeInterval(60)).toEqual({ unit: 'hours', count: 1 });
    expect(checkIntervals.every((minutes) => Number.isInteger(describeInterval(minutes).count))).toBe(true);
  });
});
