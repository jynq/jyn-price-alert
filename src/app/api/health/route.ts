import { getDatabase } from '@/lib/database';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await getDatabase().query('select 1');
    return Response.json({ database: 'up' });
  } catch (error) {
    console.error('Health check failed', error);
    return Response.json({ database: 'down' }, { status: 503 });
  }
}
