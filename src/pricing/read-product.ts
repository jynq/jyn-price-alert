import { readHtml } from './read-html';
import { readJsonLd } from './read-json-ld';
import { findShop } from './shops';
import type { ReadingFailure, ReadingResult } from './types';

const timeoutMilliseconds = 15_000;
const maximumBytes = 5_000_000;
const maximumRedirects = 3;

function failureFor(response: Response): ReadingFailure | null {
  if (response.headers.get('cf-mitigated') === 'challenge') return 'blocked';
  if (response.ok) return null;
  if (response.status === 404 || response.status === 410) return 'not_found';
  if (response.status === 429) return 'rate_limited';
  if (response.status >= 500) return 'shop_error';
  return 'blocked';
}

async function readBody(response: Response): Promise<string | null> {
  const decoder = new TextDecoder();
  let html = '';
  let receivedBytes = 0;
  if (!response.body) return null;
  for await (const chunk of response.body) {
    receivedBytes += chunk.byteLength;
    if (receivedBytes > maximumBytes) return null;
    html += decoder.decode(chunk, { stream: true });
  }
  return html + decoder.decode();
}

export async function readProduct(address: string): Promise<ReadingResult> {
  const signal = AbortSignal.timeout(timeoutMilliseconds);
  let url = URL.canParse(address) ? new URL(address) : null;

  try {
    for (let redirects = 0; redirects <= maximumRedirects; redirects += 1) {
      const shop = url && findShop(url);
      if (!url || !shop) return { status: 'unsupported_shop' };

      const response = await fetch(url, {
        redirect: 'manual',
        cache: 'no-store',
        signal,
        headers: { accept: 'text/html', 'user-agent': 'jyn-price-alert/0.1' },
      });

      const location = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel();
        url = URL.canParse(location, url) ? new URL(location, url) : null;
        if (url && /captcha/i.test(url.pathname)) return { status: 'blocked' };
        continue;
      }

      const failure = failureFor(response);
      if (failure) {
        await response.body?.cancel();
        return { status: failure };
      }

      const html = await readBody(response);
      if (html === null) return { status: 'structure_changed' };
      const { jsonLd, hasCoupon } = readHtml(html, shop);
      const product = readJsonLd(jsonLd, url, hasCoupon);
      return product ? { status: 'ok', product } : { status: 'structure_changed' };
    }
    return { status: 'shop_error' };
  } catch (error) {
    return { status: error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'network_error' };
  }
}
