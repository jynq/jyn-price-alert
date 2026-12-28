'use server';

import { eq } from 'drizzle-orm';
import { hasLocale } from 'next-intl';
import { refresh } from 'next/cache';
import { getDatabase } from '@/database/client';
import { alertRules, products } from '@/database/schema';
import { routing } from '@/i18n/routing';
import { isDemo } from '@/lib/environment';
import { isProductId } from '@/products/queries';
import { availableChannels, isChannel } from './channels';
import { isRuleMet, ruleTypes, type AlertRule, type RuleType } from './rules';

export type AlertSettings = { type: string; value: number | null; channel: string; locale: string };

const maximumPriceMinor = 1_000_000_000;

function isRuleType(value: string): value is RuleType {
  return ruleTypes.some((type) => type === value);
}

function createRule(
  { type, value }: AlertSettings,
  product: { priceMinor: number | null; currency: string | null },
): AlertRule | null {
  if (!isRuleType(type)) return null;
  const empty = { thresholdMinor: null, dropPercent: null, referencePriceMinor: null, currency: product.currency };
  if (type === 'restock') return { ...empty, type };
  if (typeof value !== 'number' || product.currency === null) return null;
  if (type === 'below') {
    const thresholdMinor = Math.round(value * 100);
    return thresholdMinor > 0 && thresholdMinor <= maximumPriceMinor ? { ...empty, type, thresholdMinor } : null;
  }
  if (!Number.isInteger(value) || value < 1 || value > 99 || product.priceMinor === null) return null;
  return { ...empty, type, dropPercent: value, referencePriceMinor: product.priceMinor };
}

export async function saveAlertRule(productId: string, settings: AlertSettings): Promise<boolean> {
  const { channel, locale } = settings;
  if (isDemo()) return false;
  if (!isProductId(productId) || !hasLocale(routing.locales, locale)) return false;
  if (!isChannel(channel) || !availableChannels().includes(channel)) return false;

  const isSaved = await getDatabase().transaction(async (transaction) => {
    const [product] = await transaction.select().from(products).where(eq(products.id, productId)).for('update');
    const rule = product && createRule(settings, product);
    if (!rule) return false;
    const values = { ...rule, channel, locale, isArmed: isRuleMet(rule, product) !== true };
    await transaction
      .insert(alertRules)
      .values({ productId, ...values })
      .onConflictDoUpdate({ target: alertRules.productId, set: values });
    return true;
  });
  if (isSaved) refresh();
  return isSaved;
}

export async function removeAlertRule(productId: string) {
  if (isDemo() || !isProductId(productId)) return;
  await getDatabase().delete(alertRules).where(eq(alertRules.productId, productId));
  refresh();
}
