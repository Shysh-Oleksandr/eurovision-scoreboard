import { ALL_COUNTRIES } from '@/data/countries/common-countries';

/**
 * Which country a text on a design names (docs/graphics-studio.md §9, "The
 * Country field"): the app's names, the contest's own, and the names in the
 * languages fans make designs in. Built once, on first use: it's a few
 * thousand names.
 */

const LANGUAGES = [
  'en',
  'uk',
  'ru',
  'es',
  'pt',
  'de',
  'fr',
  'it',
  'pl',
  'el',
  'tr',
  'nl',
  'sv',
  'bg',
  'ro',
  'id',
  'sr',
  'lt',
  'ka',
  'hy',
];

/** Common names neither the app nor `Intl.DisplayNames` has. */
const ALSO_KNOWN_AS: Record<string, string[]> = {
  BA: ['Bosnia'],
  CD: ['DR Congo', 'Democratic Republic of the Congo'],
  CZ: ['Czech Republic'],
  GB: ['UK', 'Great Britain'],
  // Not "Macedonia" alone: "North" / "Macedonia!" set as two texts would lose
  // only its second half.
  MK: ['FYR Macedonia', 'F.Y.R. Macedonia'],
  NL: ['Holland'],
  TR: ['Turkey', 'Turkiye'],
  US: ['USA'],
};

/** A word of a text and where it stands there. */
export interface Token {
  word: string;
  start: number;
  end: number;
}

const WORD = /[\p{L}\p{M}]+|\p{N}+|&/gu;

/** Case, accents and punctuation don't count; "&" is "and". */
export const tokenize = (text: string): Token[] =>
  Array.from(text.matchAll(WORD)).map((m) => ({
    word:
      m[0] === '&'
        ? 'and'
        : m[0]
            .normalize('NFD')
            .replace(/\p{M}/gu, '')
            .toLowerCase()
            // Letters NFD keeps whole, which fans type without the stroke.
            .replace(/ı/g, 'i')
            .replace(/ø/g, 'o')
            .replace(/ł/g, 'l'),
    start: m.index,
    end: m.index + m[0].length,
  }));

const withoutThe = (tokens: Token[]) =>
  tokens.length > 1 && tokens[0].word === 'the' ? tokens.slice(1) : tokens;

/** How a name is looked up: its words, without a leading "The". */
export const nameKey = (text: string): string =>
  withoutThe(tokenize(text))
    .map((t) => t.word)
    .join(' ');

interface NameIndex {
  codeOf: Map<string, string>;
  keysOf: Map<string, string[]>;
}

const buildIndex = (): NameIndex => {
  const codeOf = new Map<string, string>();
  const keysOf = new Map<string, string[]>();
  // The first to claim a name keeps it: the app's own names come first.
  const add = (code: string, name: string | undefined) => {
    const key = name ? nameKey(name) : '';

    if (!key || codeOf.has(key)) return;
    codeOf.set(key, code);
    keysOf.set(code, [...(keysOf.get(code) ?? []), key]);
  };

  ALL_COUNTRIES.forEach((c) => add(c.code, c.name));
  Object.entries(ALSO_KNOWN_AS).forEach(([code, names]) =>
    names.forEach((name) => add(code, name)),
  );
  // An engine without DisplayNames makes do with the names above.
  if (typeof Intl === 'undefined' || !Intl.DisplayNames) {
    return { codeOf, keysOf };
  }
  const regions = ALL_COUNTRIES.map((c) => c.code).filter((c) =>
    /^[A-Z]{2}$/.test(c),
  );

  LANGUAGES.forEach((language) => {
    let names: Intl.DisplayNames;

    try {
      names = new Intl.DisplayNames([language], {
        type: 'region',
        fallback: 'none',
      });
    } catch {
      return;
    }
    // Without the language's data the engine answers in the page's own: harmless.
    regions.forEach((code) => {
      try {
        add(code, names.of(code));
      } catch {
        // A code of ours that isn't a region ("WW").
      }
    });
  });

  return { codeOf, keysOf };
};

let index: NameIndex | null = null;
const getIndex = () => {
  index ??= buildIndex();

  return index;
};

/** For tests: read the names again. */
export const resetCountryNames = () => {
  index = null;
};

/** The contest's own names and its custom entries, before the built-in ones. */
export interface OwnName {
  code: string;
  name: string;
}

/** The country a text names and nothing else, or null. */
export const countryOfText = (
  text: string,
  own: readonly OwnName[] = [],
): string | null => {
  const key = nameKey(text);

  if (!key) return null;

  return (
    own.find((o) => nameKey(o.name) === key)?.code ??
    getIndex().codeOf.get(key) ??
    null
  );
};

/** The same for a name with a number beside it ("QATAR 9": an edition). */
export const countryOfNumberedText = (
  text: string,
  own: readonly OwnName[] = [],
): string | null => countryOfText(text.replace(/\p{N}+/gu, ' '), own);

/** Two or three letters are too easily another word ("UK", "Fas"). */
const MIN_LETTERS_IN_SENTENCE = 4;

/**
 * Where a text has one of the country's names as whole words, the longest
 * first ("North Macedonia" before "Macedonia"); null without one.
 */
export const findNameIn = (
  text: string,
  code: string,
  own: readonly OwnName[] = [],
): { start: number; end: number } | null => {
  const tokens = tokenize(text);
  const keys = [
    ...own.filter((o) => o.code === code).map((o) => nameKey(o.name)),
    ...(getIndex().keysOf.get(code) ?? []),
  ]
    .filter((key) => key.replace(/ /g, '').length >= MIN_LETTERS_IN_SENTENCE)
    .sort((a, b) => b.length - a.length);

  for (const key of keys) {
    const words = key.split(' ');

    for (let i = 0; i + words.length <= tokens.length; i += 1) {
      if (words.every((word, k) => tokens[i + k].word === word)) {
        return {
          start: tokens[i].start,
          end: tokens[i + words.length - 1].end,
        };
      }
    }
  }

  return null;
};
