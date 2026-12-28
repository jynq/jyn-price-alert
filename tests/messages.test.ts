import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { routing } from '@/i18n/routing';

type Messages = { [key: string]: string | Messages };

const directory = new URL('../messages/', import.meta.url);

function readMessages(locale: string): Messages {
  return JSON.parse(readFileSync(new URL(`${locale}.json`, directory), 'utf8'));
}

function flatten(messages: Messages, prefix = ''): [string, string][] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string' ? [[prefix + key, value]] : flatten(value, `${prefix}${key}.`),
  );
}

describe('translations', () => {
  it('has one file per supported locale', () => {
    expect(readdirSync(directory).sort()).toEqual(routing.locales.map((locale) => `${locale}.json`).sort());
  });

  it.each(routing.locales)('%s has every key and no empty text', (locale) => {
    const entries = flatten(readMessages(locale));
    const expectedKeys = flatten(readMessages(routing.defaultLocale)).map(([key]) => key);

    expect(entries.map(([key]) => key).sort()).toEqual(expectedKeys.sort());
    expect(entries.filter(([, text]) => !text.trim())).toEqual([]);
  });
});
