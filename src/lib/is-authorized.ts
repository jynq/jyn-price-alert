import { createHash, timingSafeEqual } from 'node:crypto';

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

export function isAuthorized(request: Request, secret: string | undefined): boolean {
  const header = request.headers.get('authorization');
  return Boolean(secret && header) && timingSafeEqual(digest(header ?? ''), digest(`Bearer ${secret}`));
}
