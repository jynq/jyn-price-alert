import { createHash, timingSafeEqual } from 'node:crypto';
import { deliverNotifications } from '@/alerts/deliver-notifications';
import { runWorker } from '@/worker/run-worker';

export const maxDuration = 300;

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

function isAuthorized(request: Request): boolean {
  const secret = process.env.WORKER_SECRET;
  const header = request.headers.get('authorization');
  return Boolean(secret && header) && timingSafeEqual(digest(header ?? ''), digest(`Bearer ${secret}`));
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const checks = await runWorker();
    return Response.json({ checks, alerts: await deliverNotifications() });
  } catch (error) {
    console.error('Worker run failed', error);
    return Response.json({ error: 'worker_failed' }, { status: 500 });
  }
}
