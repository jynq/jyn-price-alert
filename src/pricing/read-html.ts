import { Parser } from 'htmlparser2';
import type { Shop } from './shops';

export type PageData = { jsonLd: unknown[]; hasCoupon: boolean };

export function readHtml(html: string, { couponMarker }: Shop): PageData {
  const blocks: string[] = [];
  let insideJsonLd = false;
  let hasCoupon = false;

  const parser = new Parser({
    onopentag(name, attributes) {
      if (couponMarker && attributes[couponMarker.attribute] === couponMarker.value) hasCoupon = true;
      if (name === 'script' && attributes.type?.trim().toLowerCase() === 'application/ld+json') {
        insideJsonLd = true;
        blocks.push('');
      }
    },
    ontext(text) {
      if (insideJsonLd) blocks[blocks.length - 1] += text;
    },
    onclosetag(name) {
      if (name === 'script') insideJsonLd = false;
    },
  });
  parser.end(html);

  const jsonLd = blocks.flatMap((block) => {
    try {
      return [JSON.parse(block) as unknown];
    } catch {
      return [];
    }
  });
  return { jsonLd, hasCoupon };
}
