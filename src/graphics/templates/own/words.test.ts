import { describe, expect, it } from 'vitest';

import { PICTURE_WORDS } from './pictureWords';
import { leadText, pictureWords, placeText } from './words';

import { SUPPORTED_LOCALES } from '@/i18n/catalog';

const keysOf = (words: object, path = ''): string[] =>
  Object.entries(words).flatMap(([key, value]) =>
    typeof value === 'object'
      ? keysOf(value, `${path}${key}.`)
      : [`${path}${key}`],
  );
const readAt = (words: object, path: string): string =>
  path
    .split('.')
    .reduce(
      (at, key) => (at as Record<string, object>)[key],
      words,
    ) as unknown as string;
/** The names of its values: {count}, {contest}. */
const valuesOf = (message: string) =>
  [...new Set(Array.from(message.matchAll(/\{(\w+)[,}]/g)).map((m) => m[1]))]
    // A branch's only word looks like a value: "{point}".
    .filter((name) =>
      ['contest', 'series', 'year', 'place', 'count', 'name', 'stage'].includes(
        name,
      ),
    )
    .sort();

describe('the words in the pictures', () => {
  it('are there in every language, with the same values', () => {
    expect(Object.keys(PICTURE_WORDS).sort()).toEqual(
      [...SUPPORTED_LOCALES].sort(),
    );
    const keys = keysOf(PICTURE_WORDS.en);

    Object.entries(PICTURE_WORDS).forEach(([language, words]) => {
      expect(keysOf(words), language).toEqual(keys);
      keys.forEach((key) =>
        expect(valuesOf(readAt(words, key)), `${language} ${key}`).toEqual(
          valuesOf(readAt(PICTURE_WORDS.en, key)),
        ),
      );
    });
  });

  it('have no space Gotham draws 25em wide', () => {
    expect(JSON.stringify(PICTURE_WORDS)).not.toMatch(/[\u00a0\u202f]/);
    expect(pictureWords('uk')('participants.title', { count: 1234 })).toBe(
      '1 234 країни',
    );
  });

  it('count and place by each language’s rules', () => {
    const won = { place: 1, points: 41, lead: { points: 2, over: 'Israel' } };

    expect(leadText(pictureWords('en'), won)).toBe('2 points ahead of Israel');
    expect(leadText(pictureWords('uk'), won)).toBe(
      'Відрив: 2 бали\n2 місце: Israel',
    );
    expect(leadText(pictureWords('pl'), { points: 22 })).toBe('punkty');
    expect(placeText(pictureWords('fr'), { place: 3, points: 9 })).toBe(
      '3e place',
    );
    expect(placeText(pictureWords('gr'), { place: 3, points: 9 })).toBe(
      '3η θέση',
    );
    expect(placeText(pictureWords('xx'), won)).toBe('We have a winner');
  });
});
