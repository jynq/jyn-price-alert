export const checkIntervals = [15, 30, 45, 60, 120, 180, 240, 300, 360, 600, 840, 1080, 1440] as const;

export type CheckInterval = (typeof checkIntervals)[number];

export const defaultCheckInterval: CheckInterval = 360;

export function isCheckInterval(value: unknown): value is CheckInterval {
  return checkIntervals.some((interval) => interval === value);
}

export function describeInterval(minutes: number): { unit: 'minutes' | 'hours'; count: number } {
  return minutes < 60 ? { unit: 'minutes', count: minutes } : { unit: 'hours', count: minutes / 60 };
}
