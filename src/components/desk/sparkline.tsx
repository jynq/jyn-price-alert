import { dayMilliseconds, historyDays, type PricePoint } from '@/products/history';

const lineWidth = 72;

export function Sparkline({ prices, now }: { prices: PricePoint[]; now: number }) {
  const start = now - historyDays * dayMilliseconds;
  const amounts = prices.map((price) => price.priceMinor);
  const lowest = Math.min(...amounts);
  const spread = Math.max(...amounts) - lowest || 1;
  const horizontal = (time: number) => Math.max(0, (time - start) / (now - start)) * lineWidth;
  const vertical = (amount: number) => 22 - ((amount - lowest) / spread) * 18;
  const path = prices
    .map(({ at, priceMinor }, index) =>
      index === 0
        ? `M${horizontal(at)} ${vertical(priceMinor)}`
        : `H${horizontal(at)}V${vertical(priceMinor)}`,
    )
    .join('');
  const last = amounts.at(-1);

  return (
    <svg className="sparkline" viewBox="0 0 76 26" aria-hidden="true">
      {last !== undefined && (
        <>
          <path d={`${path}H${lineWidth}`} />
          <circle cx={lineWidth} cy={vertical(last)} r="3" />
        </>
      )}
    </svg>
  );
}
