'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { dayMilliseconds, historyDays, priceAt, pricesSince, type PricePoint } from '@/products/history';

type PriceChartProps = {
  name: string;
  prices: PricePoint[];
  currency: string | null;
  target: number | null;
  soldOut: { from: number; until: number }[];
  now: number;
};

const ranges = [7, 30, historyDays];
const edges = { left: 8, right: 60, top: 14, bottom: 30 };
const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].map((step) => step * 100);

function scaleFor(amounts: number[]) {
  const lowest = Math.min(...amounts);
  const highest = Math.max(...amounts);
  const spread = highest - lowest || Math.max(highest * 0.1, 100);
  const step = steps.find((size) => spread / size <= 4) ?? Math.ceil(spread / 400_000) * 100_000;
  const bottom = Math.max(0, Math.floor((lowest - spread * 0.12) / step) * step);
  const top = Math.ceil((highest + spread * 0.08) / step) * step;
  const lines = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (value, index) => bottom + index * step);
  return { bottom, top, lines };
}

export function PriceChart({ name, prices, currency, target, soldOut, now }: PriceChartProps) {
  const translate = useTranslations('panel.chart');
  const format = useFormatter();
  const container = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 860, height: 340 });
  const [range, setRange] = useState(historyDays);
  const [focusedTime, setFocusedTime] = useState<number | null>(null);

  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry?.contentRect.width) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  const start = now - range * dayMilliseconds;
  const visible = pricesSince(prices, start);
  const first = visible[0];
  const last = visible.at(-1);

  if (!first || !last || !currency) {
    return (
      <div className="chart" ref={container}>
        <p className="empty">{translate('empty')}</p>
      </div>
    );
  }

  const { width, height } = size;
  const plotWidth = width - edges.left - edges.right;
  const baseline = height - edges.bottom;
  const { bottom, top, lines } = scaleFor(
    visible.map((price) => price.priceMinor).concat(target ?? []),
  );
  const horizontal = (time: number) => edges.left + ((time - start) / (now - start)) * plotWidth;
  const vertical = (amount: number) => baseline - ((amount - bottom) / (top - bottom)) * (baseline - edges.top);
  const end = horizontal(now);
  const line = visible
    .map(({ at, priceMinor }, index) =>
      index === 0 ? `M${horizontal(at)} ${vertical(priceMinor)}` : `H${horizontal(at)}V${vertical(priceMinor)}`,
    )
    .concat(`H${end}`)
    .join('');
  const tickCount = width < 480 ? 3 : 5;
  const ticks = Array.from({ length: tickCount }, (value, index) => ({
    time: start + ((now - start) * index) / (tickCount - 1),
    anchor: index === 0 ? ('start' as const) : index === tickCount - 1 ? ('end' as const) : ('middle' as const),
  }));
  const bands = soldOut
    .filter((period) => period.until > start)
    .map((period) => {
      const left = horizontal(Math.max(start, period.from));
      return { left, width: Math.max(2, horizontal(period.until) - left) };
    });

  const limitTime = (time: number) => Math.min(now, Math.max(first.at, time));
  const pointer = focusedTime === null ? null : limitTime(focusedTime);
  const pointedPrice = pointer === null ? null : priceAt(visible, pointer);

  function followPointer(event: PointerEvent<SVGSVGElement>) {
    const offset = event.clientX - event.currentTarget.getBoundingClientRect().left - edges.left;
    setFocusedTime(start + (offset / plotWidth) * (now - start));
  }

  function moveByDay(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const direction = event.key === 'ArrowLeft' ? -1 : 1;
    setFocusedTime(limitTime((pointer ?? now) + direction * dayMilliseconds));
  }

  return (
    <>
      <div className="choices chart-range" role="group" aria-label={translate('range')}>
        {ranges.map((days) => (
          <button key={days} type="button" aria-pressed={days === range} onClick={() => setRange(days)}>
            {translate('days', { count: days })}
          </button>
        ))}
      </div>
      <div className="chart" ref={container}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          tabIndex={0}
          aria-label={translate('label', { name })}
          onPointerMove={followPointer}
          onPointerLeave={() => setFocusedTime(null)}
          onFocus={(event) => event.currentTarget.matches(':focus-visible') && setFocusedTime(now)}
          onBlur={() => setFocusedTime(null)}
          onKeyDown={moveByDay}
        >
          {lines.map((amount) => (
            <g key={amount}>
              <line className="grid" x1={edges.left} x2={end} y1={vertical(amount)} y2={vertical(amount)} />
              <text x={end + 10} y={vertical(amount) + 4}>
                {format.number(amount / 100, { useGrouping: 'always' })}
              </text>
            </g>
          ))}
          {bands.map((band) => (
            <g key={band.left}>
              <rect className="sold-out" x={band.left} y={edges.top} width={band.width} height={baseline - edges.top} />
              {band.width > 44 && (
                <text x={band.left + 6} y={baseline - 8}>
                  {translate('soldOut')}
                </text>
              )}
            </g>
          ))}
          <path className="area" d={`${line}V${baseline}H${horizontal(first.at)}Z`} />
          {target !== null && (
            <>
              <line className="target" x1={edges.left} x2={end} y1={vertical(target)} y2={vertical(target)} />
              <text className="target-label" x={edges.left + 4} y={vertical(target) + 17}>
                {translate('target', {
                  price: format.number(target / 100, { style: 'currency', currency, useGrouping: 'always' }),
                })}
              </text>
            </>
          )}
          <path className="line" d={line} />
          <circle className="end-ring" cx={end} cy={vertical(last.priceMinor)} r="7" />
          <circle className="end" cx={end} cy={vertical(last.priceMinor)} r="5" />
          {ticks.map(({ time, anchor }) => (
            <text key={time} x={horizontal(time)} y={height - 8} textAnchor={anchor}>
              {format.dateTime(time, { day: 'numeric', month: 'short' })}
            </text>
          ))}
          {pointer !== null && pointedPrice !== null && (
            <g className="pointer">
              <line x1={horizontal(pointer)} x2={horizontal(pointer)} y1={edges.top} y2={baseline} />
              <circle cx={horizontal(pointer)} cy={vertical(pointedPrice)} r="5" />
            </g>
          )}
        </svg>
        <div
          className="tooltip"
          role="status"
          hidden={pointedPrice === null}
          style={
            pointer === null || pointedPrice === null
              ? undefined
              : {
                  left: Math.min(width - 70, Math.max(70, horizontal(pointer))),
                  top: Math.max(56, vertical(pointedPrice) - 14),
                }
          }
        >
          {pointer !== null && pointedPrice !== null && (
            <>
              <strong>
                {format.number(pointedPrice / 100, { style: 'currency', currency, useGrouping: 'always' })}
              </strong>
              <span>{format.dateTime(pointer, { day: 'numeric', month: 'long' })}</span>
            </>
          )}
        </div>
      </div>
    </>
  );
}
