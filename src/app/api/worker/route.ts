import { isAuthorized } from '@/lib/is-authorized';
import { runChecks } from '@/worker/run-checks';

export const maxDuration = 300;

export async function POST(request: Request) {
  if (!isAuthorized(request, process.env.WORKER_SECRET)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  try {
    return Response.json(await runChecks());
  } catch (error) {
    console.error('Worker run failed', error);
    return Response.json({ error: 'worker_failed' }, { status: 500 });
  }
}
