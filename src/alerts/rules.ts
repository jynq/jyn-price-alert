import type { Availability } from '@/pricing/types';

export const ruleTypes = ['below', 'drop', 'restock'] as const;

export type RuleType = (typeof ruleTypes)[number];

export type AlertRule = {
  type: RuleType;
  thresholdMinor: number | null;
  dropPercent: number | null;
  referencePriceMinor: number | null;
  currency: string | null;
};

export type ProductState = {
  priceMinor: number | null;
  currency: string | null;
  availability: Availability;
};

export function targetOf({ type, thresholdMinor, dropPercent, referencePriceMinor }: AlertRule): number | null {
  if (type === 'below') return thresholdMinor;
  if (type === 'drop' && dropPercent !== null && referencePriceMinor !== null) {
    return Math.floor((referencePriceMinor * (100 - dropPercent)) / 100);
  }
  return null;
}

export function isRuleMet(rule: AlertRule, state: ProductState): boolean | null {
  if (rule.type === 'restock') return state.availability === 'unknown' ? null : state.availability === 'in_stock';
  const target = targetOf(rule);
  if (target === null || state.priceMinor === null || state.currency !== rule.currency) return null;
  return rule.type === 'below' ? state.priceMinor < target : state.priceMinor <= target;
}
