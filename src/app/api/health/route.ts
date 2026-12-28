import { getDatabase } from '@/database/client';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await getDatabase().execute('select 1');
    return Response.json({ database: 'up' });
  } catch (error) {
    console.error('Health check failed', error);
    return Response.json({ database: 'down' }, { status: 503 });
  }
}
