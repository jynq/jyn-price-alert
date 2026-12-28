export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.WORKER_ENABLED !== 'true') return;
  const { runInBackground } = await import('@/worker/background-worker');
  void runInBackground();
}
