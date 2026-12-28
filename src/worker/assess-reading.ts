import type { Availability, ProductReading } from '@/pricing/types';

export type KnownState = {
  priceMinor: number | null;
  currency: string | null;
  priceType: string | null;
  availability: Availability;
  unconfirmedPriceMinor: number | null;
  lastRecordedAt: Date | null;
};

export type Assessment = 'unconfirmed' | 'record' | 'unchanged';

const suspiciousChange = 0.5;
const heartbeatMilliseconds = 24 * 60 * 60 * 1000;

function isSuspicious(before: number, after: number): boolean {
  return Math.abs(after - before) / before > suspiciousChange;
}

export function assessReading(known: KnownState, { price, availability }: ProductReading, now: Date): Assessment {
  if (price && known.priceMinor !== null && price.currency === known.currency) {
    const isConfirmed =
      known.unconfirmedPriceMinor !== null && !isSuspicious(known.unconfirmedPriceMinor, price.amountMinor);
    if (isSuspicious(known.priceMinor, price.amountMinor) && !isConfirmed) return 'unconfirmed';
  }

  const priceChanged =
    price !== null &&
    (price.amountMinor !== known.priceMinor || price.currency !== known.currency || price.type !== known.priceType);
  const isHeartbeatDue =
    !known.lastRecordedAt || now.getTime() - known.lastRecordedAt.getTime() >= heartbeatMilliseconds;

  return priceChanged || availability !== known.availability || isHeartbeatDue ? 'record' : 'unchanged';
}
