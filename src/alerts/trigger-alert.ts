import { eq } from 'drizzle-orm';
import type { getDatabase } from '@/database/client';
import { alertNotifications, alertRules } from '@/database/schema';
import type { PriceType } from '@/pricing/types';
import { isRuleMet, type ProductState } from './rules';

type Transaction = Parameters<Parameters<ReturnType<typeof getDatabase>['transaction']>[0]>[0];

type AlertContext = {
  productId: string;
  state: ProductState & { priceType: PriceType | null };
  previousPriceMinor: number | null;
  now: Date;
};

export async function triggerAlert(
  transaction: Transaction,
  { productId, state, previousPriceMinor, now }: AlertContext,
) {
  const [rule] = await transaction.select().from(alertRules).where(eq(alertRules.productId, productId)).for('update');
  if (!rule) return;
  const isMet = isRuleMet(rule, state);
  if (isMet === null || isMet !== rule.isArmed) return;

  await transaction.update(alertRules).set({ isArmed: !isMet }).where(eq(alertRules.productId, productId));
  if (!isMet) return;
  await transaction.insert(alertNotifications).values({
    productId,
    ruleType: rule.type,
    channel: rule.channel,
    locale: rule.locale,
    priceMinor: state.priceMinor,
    currency: state.currency,
    priceType: state.priceType,
    previousPriceMinor,
    createdAt: now,
    nextAttemptAt: now,
  });
}
