import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

let database: NodePgDatabase | undefined;

export function getDatabase(): NodePgDatabase {
  if (!database) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is not set');
    const pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
    pool.on('error', (error) => console.error('Idle database client failed', error));
    database = drizzle({ client: pool });
  }
  return database;
}
