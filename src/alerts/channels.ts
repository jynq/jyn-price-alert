import { createTransport } from 'nodemailer';
import { isDemo } from '@/lib/environment';

export const channels = ['email', 'discord', 'panel'] as const;

export type Channel = (typeof channels)[number];

export type AlertMessage = { title: string; lines: string[]; url: string };

const timeoutMilliseconds = 10_000;
const discordHosts = ['discord.com', 'discordapp.com'];
const maximumTitleLength = 256;

function readEmailSettings() {
  const { SMTP_URL: server, ALERT_EMAIL_FROM: from, ALERT_EMAIL_TO: to } = process.env;
  if (!server || !from || !to || !URL.canParse(server)) return null;
  return /^smtps?:$/.test(new URL(server).protocol) ? { server, from, to } : null;
}

function readDiscordWebhook(): string | null {
  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (!webhook || !URL.canParse(webhook)) return null;
  const { protocol, hostname } = new URL(webhook);
  return protocol === 'https:' && discordHosts.includes(hostname) ? webhook : null;
}

export function isChannel(value: unknown): value is Channel {
  return channels.some((channel) => channel === value);
}

export function availableChannels(): Channel[] {
  const isAvailable = { email: readEmailSettings() !== null, discord: readDiscordWebhook() !== null, panel: true };
  if (isDemo()) return ['panel'];
  return channels.filter((channel) => isAvailable[channel]);
}

async function sendEmail({ title, lines, url }: AlertMessage) {
  const settings = readEmailSettings();
  if (!settings) throw new Error('E-mail alerts are not configured');
  const transport = createTransport({
    url: settings.server,
    connectionTimeout: timeoutMilliseconds,
    greetingTimeout: timeoutMilliseconds,
    socketTimeout: timeoutMilliseconds,
  });
  try {
    await transport.sendMail({
      from: settings.from,
      to: settings.to,
      subject: title,
      text: [...lines, '', url].join('\n'),
    });
  } finally {
    transport.close();
  }
}

async function sendToDiscord({ title, lines, url }: AlertMessage) {
  const webhook = readDiscordWebhook();
  if (!webhook) throw new Error('Discord alerts are not configured');
  const response = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      embeds: [{ title: title.slice(0, maximumTitleLength), description: [...lines, url].join('\n') }],
      allowed_mentions: { parse: [] },
    }),
    signal: AbortSignal.timeout(timeoutMilliseconds),
  });
  await response.body?.cancel();
  if (!response.ok) throw new Error(`Discord answered with ${response.status}`);
}

const senders = { email: sendEmail, discord: sendToDiscord, panel: async () => undefined };

export function sendMessage(channel: Channel, message: AlertMessage): Promise<void> {
  return senders[channel](message);
}
