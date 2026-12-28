import { deliverNotifications } from '@/alerts/deliver-notifications';
import { runWorker } from './run-worker';

export async function runChecks() {
  const checks = await runWorker();
  return { checks, alerts: await deliverNotifications() };
}
