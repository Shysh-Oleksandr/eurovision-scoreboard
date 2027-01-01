import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createTranslator } from 'use-intl';
import { describe, expect, it } from 'vitest';

import { HELP_GROUPS } from './answers';

import { findSetting } from '@/components/settings/general/model/settingPath';
import { CATEGORIES } from '@/components/settings/general/model/settingsModel';

const DIR = join(process.cwd(), 'messages');
const languages = readdirSync(DIR).filter((file) => file.endsWith('.json'));
const answers = HELP_GROUPS.flatMap((group) => group.answers);

const at = (messages: unknown, key: string) =>
  key
    .split('.')
    .reduce<unknown>(
      (node, part) => (node as Record<string, unknown> | undefined)?.[part],
      messages,
    );

describe('help', () => {
  it('opens settings that exist', () => {
    answers
      .filter(({ setting }) => setting)
      .forEach(({ setting }) =>
        expect(findSetting(CATEGORIES, setting!), setting).not.toBeNull(),
      );
  });

  it.each(languages)('%s names buttons the app has', (file) => {
    const messages = JSON.parse(readFileSync(join(DIR, file), 'utf8'));
    const t = createTranslator({
      locale: 'en',
      messages,
      namespace: 'help.answers',
      onError: (error) => {
        throw error;
      },
    });

    expect(Object.keys(messages.help.answers).sort()).toEqual(
      answers.map(({ id }) => id).sort(),
    );

    answers.forEach(({ id, names = {} }) => {
      const values = Object.fromEntries(
        Object.entries(names).map(([name, key]) => [name, at(messages, key)]),
      );

      Object.entries(values).forEach(([name, text]) => {
        expect(text, `${id}: ${name}`).toBeTypeOf('string');
        // A name with a placeholder would show its braces.
        expect(text).not.toContain('{');
      });

      const text = t.markup(`${id}.text`, {
        ...values,
        b: (chunks: string) => `[${chunks}]`,
        more: () => '…',
        gear: () => '…',
      } as never);

      // Every name given is in the sentence.
      Object.values(values).forEach((name) =>
        expect(text).toContain(`[${name as string}]`),
      );
      expect(t(`${id}.title` as never)).toBeTruthy();
      expect(t(`${id}.words` as never)).toBeTruthy();
    });
  });
});
