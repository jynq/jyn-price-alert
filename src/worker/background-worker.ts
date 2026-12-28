import { setTimeout as sleep } from 'node:timers/promises';
import { runChecks } from './run-checks';

const intervalMilliseconds = 60_000;

export async function runInBackground(signal?: AbortSignal) {
  while (!signal?.aborted) {
    try {
      const { checks, alerts } = await runChecks();
      if (Object.keys(checks).length + Object.keys(alerts).length > 0) console.info('Checks finished', checks, alerts);
    } catch (error) {
      console.error('Worker run failed', error);
    }
    await sleep(intervalMilliseconds, undefined, { signal }).catch(() => undefined);
  }
}
