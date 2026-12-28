import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema.ts',
  out: './migrations',
  migrations: { schema: 'price_alert' },
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
