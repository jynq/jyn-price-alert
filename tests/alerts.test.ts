import { createServer, type AddressInfo } from 'node:net';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { removeAlertRule, saveAlertRule } from '@/alerts/actions';
import { availableChannels } from '@/alerts/channels';
import { deliverNotifications } from '@/alerts/deliver-notifications';
import { isRuleMet, type AlertRule } from '@/alerts/rules';
import { getDatabase } from '@/database/client';
import { alertNotifications, alertRules, domainSlots, products } from '@/database/schema';
import { addProduct } from '@/products/actions';
import { getProductDetails } from '@/products/queries';
import { productJsonLd } from '@/shop/product-json-ld';
import { checkProduct } from '@/worker/check-product';

vi.mock('next/cache', () => ({ refresh: vi.fn() }));

const webhook = 'https://discord.com/api/webhooks/1/token';
const shopAddress = 'http://localhost:3000/en/shop/lamp';
const discordAnswer = vi.fn<() => Response>();
const discordMessages: { embeds: { title: string; description: string }[] }[] = [];
let shop = { priceMinor: 30000, inStock: true };

const fetchMock = vi.fn<typeof fetch>(async (address, init) => {
  if (String(address) === webhook) {
    discordMessages.push(JSON.parse(String(init?.body)));
    return discordAnswer();
  }
  const json = productJsonLd('Lamp', { basePriceMinor: 30000, ...shop });
  return new Response(`<script type="application/ld+json">${json}</script>`);
});

const emptyRule: AlertRule = {
  type: 'below',
  thresholdMinor: null,
  dropPercent: null,
  referencePriceMinor: null,
  currency: 'PLN',
};

function state(priceMinor: number | null, availability: 'in_stock' | 'out_of_stock' | 'unknown' = 'in_stock') {
  return { priceMinor, currency: 'PLN', availability };
}

async function addLamp() {
  const productId = await addProduct(shopAddress, 60);
  if (!productId) throw new Error('Product was not added');
  return productId;
}

async function checkWith(productId: string, change: Partial<typeof shop>) {
  shop = { ...shop, ...change };
  await getDatabase().update(products).set({ nextCheckAt: new Date(0) }).where(eq(products.id, productId));
  return checkProduct(productId, { deadline: Date.now() + 1_000, isLastAttempt: true });
}

function makeNotificationsDue() {
  return getDatabase().update(alertNotifications).set({ nextAttemptAt: new Date(0) });
}

async function receiveEmail(send: () => Promise<unknown>) {
  let received = '';
  const server = createServer((socket) => {
    let isMessage = false;
    socket.write('220 test\r\n');
    socket.on('data', (chunk) => {
      const text = chunk.toString();
      received += text;
      if (isMessage) {
        if (!received.endsWith('\r\n.\r\n')) return;
        isMessage = false;
        socket.write('250 accepted\r\n');
      } else if (text.startsWith('DATA')) {
        isMessage = true;
        socket.write('354 continue\r\n');
      } else if (text.startsWith('QUIT')) socket.end('221 bye\r\n');
      else socket.write('250 ok\r\n');
    });
    socket.on('error', () => undefined);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  vi.stubEnv('SMTP_URL', `smtp://127.0.0.1:${(server.address() as AddressInfo).port}`);
  await send();
  server.close();
  return received;
}

beforeEach(() => {
  shop = { priceMinor: 30000, inStock: true };
  discordMessages.length = 0;
  discordAnswer.mockImplementation(() => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('APP_URL', 'http://localhost:3000');
  vi.stubEnv('DISCORD_WEBHOOK_URL', webhook);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('alert rules', () => {
  it('requires a price below the amount', () => {
    const rule = { ...emptyRule, thresholdMinor: 10000 };
    expect([9999, 10000, null].map((price) => isRuleMet(rule, state(price)))).toEqual([true, false, null]);
    expect(isRuleMet(rule, { ...state(1), currency: 'EUR' })).toBeNull();
  });

  it('counts a drop from the reference price', () => {
    const rule: AlertRule = { ...emptyRule, type: 'drop', dropPercent: 10, referencePriceMinor: 10000 };
    expect([9000, 9001].map((price) => isRuleMet(rule, state(price)))).toEqual([true, false]);
  });

  it('ignores unknown stock', () => {
    const rule: AlertRule = { ...emptyRule, type: 'restock' };
    expect(isRuleMet(rule, state(null, 'in_stock'))).toBe(true);
    expect(isRuleMet(rule, state(null, 'out_of_stock'))).toBe(false);
    expect(isRuleMet(rule, state(null, 'unknown'))).toBeNull();
  });

  it('offers only configured channels', () => {
    expect(availableChannels()).toEqual(['discord', 'panel']);
    vi.stubEnv('DISCORD_WEBHOOK_URL', 'https://example.com/webhook');
    expect(availableChannels()).toEqual(['panel']);
  });
});

describe.skipIf(!process.env.DATABASE_URL)('alerts', () => {
  beforeEach(async () => {
    await getDatabase().delete(products);
    await getDatabase().delete(domainSlots);
  });

  it('sends one message per crossing of the threshold', async () => {
    const productId = await addLamp();
    expect(await saveAlertRule(productId, { type: 'below', value: 250, channel: 'discord', locale: 'pl' })).toBe(true);

    await checkWith(productId, { priceMinor: 24000 });
    await checkWith(productId, { priceMinor: 23000 });
    expect(await deliverNotifications()).toEqual({ sent: 1 });
    expect(discordMessages).toHaveLength(1);
    expect(discordMessages[0]?.embeds[0]?.title).toBe('Cena poniżej progu: Lampa Oslo');
    expect(discordMessages[0]?.embeds[0]?.description.replaceAll('\u00a0', ' ')).toBe(
      `Cena: 240,00 zł\nWcześniej: 300,00 zł\nSklep: Sklep testowy\n${shopAddress}`,
    );

    await checkWith(productId, { priceMinor: 26000 });
    await checkWith(productId, { priceMinor: 24000 });
    expect(await deliverNotifications()).toEqual({ sent: 1 });
    expect(await deliverNotifications()).toEqual({});
  });

  it('stays silent while the condition was met from the start', async () => {
    const productId = await addLamp();
    await saveAlertRule(productId, { type: 'restock', value: null, channel: 'discord', locale: 'en' });
    await checkWith(productId, {});
    expect(await deliverNotifications()).toEqual({});
    await checkWith(productId, { inStock: false });
    await checkWith(productId, { inStock: true });
    expect(await deliverNotifications()).toEqual({ sent: 1 });
    expect(discordMessages[0]?.embeds[0]?.title).toBe('Back in stock: Oslo lamp');
  });

  it('does not alert about an unconfirmed price', async () => {
    const productId = await addLamp();
    await saveAlertRule(productId, { type: 'below', value: 250, channel: 'discord', locale: 'en' });
    expect(await checkWith(productId, { priceMinor: 300 })).toBe('unconfirmed');
    expect(await deliverNotifications()).toEqual({});
    await checkWith(productId, {});
    expect(await deliverNotifications()).toEqual({ sent: 1 });
  });

  it('retries a failed message and gives up after five attempts', async () => {
    const productId = await addLamp();
    await saveAlertRule(productId, { type: 'drop', value: 10, channel: 'discord', locale: 'en' });
    await checkWith(productId, { priceMinor: 27000 });
    discordAnswer.mockImplementation(() => new Response(null, { status: 500 }));
    for (let attempt = 1; attempt < 5; attempt += 1) {
      expect(await deliverNotifications()).toEqual({ postponed: 1 });
      expect(await deliverNotifications()).toEqual({});
      await makeNotificationsDue();
    }
    expect(await deliverNotifications()).toEqual({ failed: 1 });
    await makeNotificationsDue();
    expect(await deliverNotifications()).toEqual({});
    expect((await getProductDetails(productId))?.notifications).toMatchObject([{ status: 'failed' }]);
  });

  it('sends a message once when two deliveries overlap', async () => {
    const productId = await addLamp();
    await saveAlertRule(productId, { type: 'below', value: 250, channel: 'discord', locale: 'en' });
    await checkWith(productId, { priceMinor: 24000 });
    await Promise.all([deliverNotifications(), deliverNotifications()]);
    expect(discordMessages).toHaveLength(1);
  });

  it('sends an e-mail', async () => {
    vi.stubEnv('SMTP_URL', 'smtp://127.0.0.1');
    vi.stubEnv('ALERT_EMAIL_FROM', 'alerts@example.com');
    vi.stubEnv('ALERT_EMAIL_TO', 'reader@example.com');
    const productId = await addLamp();
    await saveAlertRule(productId, { type: 'below', value: 250, channel: 'email', locale: 'en' });
    await checkWith(productId, { priceMinor: 24000 });
    const email = await receiveEmail(async () => expect(await deliverNotifications()).toEqual({ sent: 1 }));
    expect(email).toContain('RCPT TO:<reader@example.com>');
    expect(email).toContain('Subject: Price below your target: Oslo lamp');
    expect(email).toContain(shopAddress);
  });

  it('refuses wrong settings', async () => {
    const productId = await addLamp();
    const settings = { type: 'below', value: 250, channel: 'discord', locale: 'en' };
    const wrongSettings = [
      { ...settings, value: 0 },
      { ...settings, value: Number.NaN },
      { ...settings, value: null },
      { ...settings, type: 'drop', value: 100 },
      { ...settings, type: 'other' },
      { ...settings, channel: 'email' },
      { ...settings, locale: '../pl' },
    ];
    for (const wrong of wrongSettings) expect(await saveAlertRule(productId, wrong)).toBe(false);
    expect(await getDatabase().$count(alertRules)).toBe(0);
  });

  it('removes a rule', async () => {
    const productId = await addLamp();
    await saveAlertRule(productId, { type: 'below', value: 250, channel: 'discord', locale: 'en' });
    expect((await getProductDetails(productId))?.target).toBe(25000);
    await removeAlertRule(productId);
    expect((await getProductDetails(productId))?.rule).toBeNull();
  });
});
