import { lte } from 'drizzle-orm';
import { PgBoss, type Job } from 'pg-boss';
import { getDatabase } from '@/database/client';
import { products } from '@/database/schema';
import { checkProduct, isRetryable, type CheckOutcome } from './check-product';

type CheckJob = { productId: string };

const queueName = 'check-product';
const retryLimit = 3;
const concurrency = 5;
const maximumProductsPerRun = 100;
const defaultBudgetMilliseconds = 240_000;

const queueOptions = {
  retryLimit,
  retryDelay: 60,
  retryBackoff: true,
  expireInSeconds: 300,
  deleteAfterSeconds: 86_400,
};

async function enqueueDueProducts(boss: PgBoss) {
  const dueProducts = await getDatabase()
    .select({ productId: products.id })
    .from(products)
    .where(lte(products.nextCheckAt, new Date()))
    .orderBy(products.nextCheckAt)
    .limit(maximumProductsPerRun);
  if (dueProducts.length === 0) return;
  await boss.insert(
    queueName,
    dueProducts.map(({ productId }) => ({ data: { productId }, singletonKey: productId })),
  );
}

async function processJob(boss: PgBoss, job: Job<CheckJob>, deadline: number): Promise<CheckOutcome | 'crashed'> {
  const isLastAttempt = job.retryCount >= retryLimit;
  try {
    const outcome = await checkProduct(job.data.productId, { deadline, isLastAttempt });
    if (isRetryable(outcome)) await boss.fail(queueName, job.id, { outcome });
    else await boss.complete(queueName, job.id, { outcome });
    return outcome;
  } catch (error) {
    console.error('Product check crashed', error);
    await boss.fail(queueName, job.id, { outcome: 'crashed' });
    return 'crashed';
  }
}

export async function runWorker(budgetMilliseconds = defaultBudgetMilliseconds) {
  const deadline = Date.now() + budgetMilliseconds;
  const boss = new PgBoss({
    connectionString: process.env.DATABASE_URL,
    schema: 'price_alert_queue',
    max: 2,
    supervise: false,
    schedule: false,
  });
  boss.on('error', (error) => console.error('Queue failed', error));

  const summary: Partial<Record<CheckOutcome | 'crashed', number>> = {};
  await boss.start();
  try {
    await boss.createQueue(queueName, { policy: 'exclusive', ...queueOptions });
    await boss.supervise(queueName);
    await enqueueDueProducts(boss);

    while (Date.now() < deadline) {
      const jobs = await boss.fetch<CheckJob>(queueName, { batchSize: concurrency });
      if (jobs.length === 0) break;
      const outcomes = await Promise.all(jobs.map((job) => processJob(boss, job, deadline)));
      for (const outcome of outcomes) summary[outcome] = (summary[outcome] ?? 0) + 1;
    }
  } finally {
    await boss.stop({ graceful: false });
  }
  return summary;
}
