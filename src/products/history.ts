import type { Availability } from '@/pricing/types';

export type HistoryPoint = {
  at: number;
  priceMinor: number | null;
  currency: string | null;
  availability: Availability;
};

export type PricePoint = { at: number; priceMinor: number };

export type Change =
  | { kind: 'started'; at: number; priceMinor: number; currency: string }
  | { kind: 'dropped' | 'rose'; at: number; beforeMinor: number; priceMinor: number; currency: string }
  | { kind: 'sold_out' | 'restocked'; at: number };

export type Summary = {
  lowestMinor: number | null;
  averageMinor: number | null;
  change: number | null;
};

export const dayMilliseconds = 86_400_000;
export const historyDays = 60;
const comparisonDays = 30;

export function pricesIn(history: HistoryPoint[], currency: string | null): PricePoint[] {
  const prices: PricePoint[] = [];
  for (const { at, priceMinor, currency: pointCurrency } of history) {
    if (priceMinor === null || pointCurrency !== currency || prices.at(-1)?.priceMinor === priceMinor) continue;
    prices.push({ at, priceMinor });
  }
  return prices;
}

export function priceAt(prices: PricePoint[], time: number): number | null {
  return prices.findLast((price) => price.at <= time)?.priceMinor ?? null;
}

export function pricesSince(prices: PricePoint[], start: number): PricePoint[] {
  const opening = priceAt(prices, start);
  const later = prices.filter((price) => price.at > start);
  return opening === null ? later : [{ at: start, priceMinor: opening }, ...later];
}

export function summarize(prices: PricePoint[], now: number): Summary {
  const recent = pricesSince(prices, now - comparisonDays * dayMilliseconds);
  const visible = pricesSince(prices, now - historyDays * dayMilliseconds);
  const first = recent[0];
  const last = recent.at(-1);
  const start = visible[0];
  if (!first || !last || !start) return { lowestMinor: null, averageMinor: null, change: null };

  const weightedTotal = visible.reduce(
    (total, price, index) => total + price.priceMinor * ((visible[index + 1]?.at ?? now) - price.at),
    0,
  );
  const duration = now - start.at;
  return {
    lowestMinor: Math.min(...recent.map((price) => price.priceMinor)),
    averageMinor: duration > 0 ? Math.round(weightedTotal / duration) : last.priceMinor,
    change: last.priceMinor / first.priceMinor - 1,
  };
}

export function listChanges(history: HistoryPoint[], windowStart: number): Change[] {
  const changes: Change[] = [];
  let lastPrice = null as { priceMinor: number; currency: string } | null;
  let lastAvailability: Availability = 'unknown';

  for (const { at, priceMinor, currency, availability } of history) {
    const isInWindow = at >= windowStart;
    if (priceMinor !== null && currency !== null) {
      const previous = lastPrice?.currency === currency ? lastPrice.priceMinor : null;
      if (isInWindow && previous === null) changes.push({ kind: 'started', at, priceMinor, currency });
      if (isInWindow && previous !== null && previous !== priceMinor) {
        const kind = priceMinor < previous ? 'dropped' : 'rose';
        changes.push({ kind, at, beforeMinor: previous, priceMinor, currency });
      }
      lastPrice = { priceMinor, currency };
    }
    if (availability !== 'unknown') {
      const isKnown = lastAvailability !== 'unknown';
      if (isInWindow && isKnown && availability !== lastAvailability) {
        changes.push({ kind: availability === 'in_stock' ? 'restocked' : 'sold_out', at });
      }
      lastAvailability = availability;
    }
  }
  return changes.reverse();
}

export function soldOutPeriods(history: HistoryPoint[], now: number): { from: number; until: number }[] {
  const periods: { from: number; until: number }[] = [];
  let from: number | null = null;
  for (const { at, availability } of history) {
    if (availability === 'out_of_stock') from ??= at;
    else if (availability === 'in_stock' && from !== null) {
      periods.push({ from, until: at });
      from = null;
    }
  }
  return from === null ? periods : [...periods, { from, until: now }];
}
