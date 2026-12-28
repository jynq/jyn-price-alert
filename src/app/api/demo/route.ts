import { resetDemo } from '@/demo/reset-demo';
import { isDemo } from '@/lib/environment';
import { isAuthorized } from '@/lib/is-authorized';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  if (!isDemo()) return Response.json({ error: 'not_found' }, { status: 404 });
  if (!isAuthorized(request, process.env.CRON_SECRET)) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }
  try {
    await resetDemo();
    return Response.json({ reset: true });
  } catch (error) {
    console.error('Demo reset failed', error);
    return Response.json({ error: 'reset_failed' }, { status: 500 });
  }
}
