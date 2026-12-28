import { deliverNotifications } from '@/alerts/deliver-notifications';
import { isAuthorized } from '@/lib/is-authorized';
import { runWorker } from '@/worker/run-worker';

export const maxDuration = 300;

export async function POST(request: Request) {
  if (!isAuthorized(request, process.env.WORKER_SECRET)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const checks = await runWorker();
    return Response.json({ checks, alerts: await deliverNotifications() });
  } catch (error) {
    console.error('Worker run failed', error);
    return Response.json({ error: 'worker_failed' }, { status: 500 });
  }
}
