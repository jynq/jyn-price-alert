import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('GET /api/health', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it.skipIf(!process.env.DATABASE_URL)('reports a reachable database', async () => {
    const { GET } = await import('@/app/api/health/route');
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ database: 'up' });
  });

  it('returns 503 when the database is unreachable', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://postgres@127.0.0.1:1/missing');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { GET } = await import('@/app/api/health/route');
    const response = await GET();

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ database: 'down' });
  });
});
