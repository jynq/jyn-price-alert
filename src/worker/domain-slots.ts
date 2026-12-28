import { sql } from 'drizzle-orm';
import { getDatabase } from '@/database/client';
import { domainSlots } from '@/database/schema';

export async function reserveDomainSlot(
  domain: string,
  intervalMilliseconds: number,
  maximumWaitMilliseconds: number,
): Promise<number | null> {
  const interval = sql`${intervalMilliseconds} * interval '1 millisecond'`;
  const maximumWait = sql`${maximumWaitMilliseconds} * interval '1 millisecond'`;

  const [slot] = await getDatabase()
    .insert(domainSlots)
    .values({ domain, nextAllowedAt: sql`now() + ${interval}` })
    .onConflictDoUpdate({
      target: domainSlots.domain,
      set: { nextAllowedAt: sql`greatest(${domainSlots.nextAllowedAt}, now()) + ${interval}` },
      setWhere: sql`${domainSlots.nextAllowedAt} <= now() + ${maximumWait}`,
    })
    .returning({
      waitMilliseconds: sql<string>`extract(epoch from ${domainSlots.nextAllowedAt} - ${interval} - now()) * 1000`,
    });

  return slot ? Math.max(0, Math.ceil(Number(slot.waitMilliseconds))) : null;
}
