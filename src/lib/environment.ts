export function appOrigin(): string | null {
  const { APP_URL: address, VERCEL_PROJECT_PRODUCTION_URL: productionHost } = process.env;
  if (address) return new URL(address).origin;
  return productionHost ? `https://${productionHost}` : null;
}

export function isDemo(): boolean {
  return process.env.DEMO_MODE === 'true';
}
