export const checkIntervals = [60, 360, 1440] as const;

export type CheckInterval = (typeof checkIntervals)[number];

export const defaultCheckInterval: CheckInterval = 360;

export function isCheckInterval(value: unknown): value is CheckInterval {
  return checkIntervals.some((interval) => interval === value);
}
