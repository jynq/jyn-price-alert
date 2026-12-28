import { Pool } from 'pg';

let pool: Pool | undefined;

export function getDatabase(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is not set');
    pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
    pool.on('error', (error) => console.error('Idle database client failed', error));
  }
  return pool;
}
