import { and, asc, eq, inArray, lte, sql } from 'drizzle-orm';
import { getDatabase } from '@/database/client';
import { alertNotifications, products } from '@/database/schema';
import { sendMessage } from './channels';
import { composeMessage } from './compose-message';

const batchSize = 20;
const maximumAttempts = 5;

async function claimNotifications() {
  const due = getDatabase()
    .select({ id: alertNotifications.id })
    .from(alertNotifications)
    .where(and(eq(alertNotifications.status, 'pending'), lte(alertNotifications.nextAttemptAt, new Date())))
    .orderBy(asc(alertNotifications.id))
    .limit(batchSize)
    .for('update', { skipLocked: true });

  return getDatabase()
    .update(alertNotifications)
    .set({
      attempts: sql`${alertNotifications.attempts} + 1`,
      nextAttemptAt: sql`now() + interval '5 minutes' * power(2, ${alertNotifications.attempts})`,
    })
    .where(inArray(alertNotifications.id, due))
    .returning();
}

async function deliver(notification: Awaited<ReturnType<typeof claimNotifications>>[number]) {
  const update = getDatabase().update(alertNotifications);
  const isThis = eq(alertNotifications.id, notification.id);
  try {
    const [product] = await getDatabase().select().from(products).where(eq(products.id, notification.productId));
    if (!product) return 'failed';
    await sendMessage(notification.channel, await composeMessage(notification, product));
  } catch (error) {
    console.error('Alert was not sent', error instanceof Error ? error.message : 'unknown error');
    if (notification.attempts < maximumAttempts) return 'postponed';
    await update.set({ status: 'failed' }).where(isThis);
    return 'failed';
  }
  await update.set({ status: 'sent', sentAt: new Date() }).where(isThis);
  return 'sent';
}

export async function deliverNotifications() {
  const outcomes = await Promise.all((await claimNotifications()).map(deliver));
  const summary: Partial<Record<(typeof outcomes)[number], number>> = {};
  for (const outcome of outcomes) summary[outcome] = (summary[outcome] ?? 0) + 1;
  return summary;
}
