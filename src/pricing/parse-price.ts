import type { Money } from './types';

const currencyPatterns: [RegExp, string][] = [
  [/zł|pln/i, 'PLN'],
  [/€|eur/i, 'EUR'],
  [/£|gbp/i, 'GBP'],
  [/kč|czk/i, 'CZK'],
  [/\$|usd/i, 'USD'],
];

export type ParsedPrice = Money & { isFrom: boolean };

export function toMinorUnits(amount: number, currency: string): number | null {
  if (!Number.isFinite(amount) || amount <= 0 || !/^[A-Z]{3}$/.test(currency)) return null;
  const { maximumFractionDigits = 2 } = new Intl.NumberFormat('en', {
    style: 'currency',
    currency,
  }).resolvedOptions();
  return Math.round(Number(`${amount}e${maximumFractionDigits}`));
}

function parseAmount(text: string): number {
  const compact = text.replace(/[\s'’]/g, '').replace(/[.,]+$/, '');
  const decimals = compact.match(/[.,](\d{1,2})$/)?.[1] ?? '';
  const whole = decimals ? compact.slice(0, -decimals.length - 1) : compact;
  if (!/^\d+$|^\d{1,3}([.,]?\d{3})+$/.test(whole)) return Number.NaN;
  return Number(`${whole.replace(/[.,]/g, '')}.${decimals || 0}`);
}

export function parsePrice(text: string, fallbackCurrency?: string): ParsedPrice | null {
  const currency = currencyPatterns.find(([pattern]) => pattern.test(text))?.[1] ?? fallbackCurrency;
  const numbers = text.match(/\d(?:[\d.,'’\s]*\d)?/g);
  if (!currency || numbers?.length !== 1) return null;

  const amountMinor = toMinorUnits(parseAmount(numbers[0]), currency);
  if (amountMinor === null) return null;
  return { amountMinor, currency, isFrom: /^\s*(od|from|ab)\s/i.test(text) };
}
