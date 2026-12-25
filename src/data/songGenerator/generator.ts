/**
 * Made-up artists and songs, for fictional contests (Next year's new songs,
 * custom entries, the songs editor's dice). Artists recombine one real
 * performer's first name with another's surname from the same country
 * (`songPools.generated.json`, `yarn gen:song-pools`), keeping gendered
 * surnames in agreement; titles are in a language the country really sings
 * in, with its real odds (the pools' `languages`): English ones come from
 * englishTitles.ts (shapes in the contest's style and other kinds: things,
 * numbers, borrowed words…), others from languages.ts, and a few are a
 * name or a hook in any language. Neither is ever a real artist, performer or title (the
 * pools carry their hashes), no two entries of one contest share one, and
 * no word is in two of its titles. See docs/entry-songs.md §6.
 */
import {
  makeUpEnglishTitle,
  makeUpHookTitle,
  makeUpNameTitle,
} from './englishTitles';
import { kitFor, type LanguageKit } from './languages';
import { pick, pickWeighted, type Random, sentenceCase } from './random';
import {
  BAND_ADJECTIVES,
  BAND_KINDS,
  BAND_PLURALS,
  COINED_ENDINGS,
  COINED_SYLLABLES,
  EVERYDAY_THINGS,
  NEUTRAL_NAMES,
  NOUNS,
  STAGE_TITLES,
} from './words';

import type { EntrySong } from '@/data/countries/entrySongs';
import { createRng, hashString } from '@/state/allocationDraw/rng';

/** Two agreement classes, so "Darina" gets "Yotova" and "Petko" "Kralev". */
type Agreement = 'a' | 'b';

interface NamePool {
  first: readonly string[];
  last: readonly string[];
}

/**
 * Per country, the share of its recent entries sung in each language (the
 * dataset's names: "english", "serbian"…). Countries that only sing in
 * English aren't listed.
 */
type LanguageShares = Record<string, Record<string, number>>;

/** The generated file's shape. */
export interface SongPoolsData {
  people: Record<string, Record<Agreement, NamePool>>;
  languages?: LanguageShares;
  realArtists: number[];
  realTitles: number[];
}

export interface SongPools {
  people: Record<string, Record<Agreement, NamePool>>;
  languages: LanguageShares;
  realArtists: ReadonlySet<number>;
  realTitles: ReadonlySet<number>;
}

export type MadeUpSong = Required<EntrySong>;

/** Lowercase letters and digits, accents dropped: what counts as "the same name". */
export const normalizeForMatch = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const matchHash = (text: string) => hashString(normalizeForMatch(text));

export const prepareSongPools = (data: SongPoolsData): SongPools => ({
  people: data.people,
  languages: data.languages ?? {},
  realArtists: new Set(data.realArtists),
  realTitles: new Set(data.realTitles),
});

let poolsPromise: Promise<SongPools> | null = null;

/** The pools, fetched once on first use (~60 kB gzipped). */
export const loadSongPools = (): Promise<SongPools> => {
  poolsPromise ??= import('./songPools.generated.json')
    .then((module) =>
      prepareSongPools(module.default as unknown as SongPoolsData),
    )
    .catch((error) => {
      poolsPromise = null;
      throw error;
    });

  return poolsPromise;
};

/** Fewer names than this in a class and a country borrows its neighbour's. */
const MIN_POOL = 6;

/**
 * Whose names a country with few (or none) of its own borrows, and whose
 * languages one with no entries since 1999 sings in.
 */
const POOL_FALLBACK: Readonly<Record<string, string>> = {
  AD: 'ES',
  AT: 'DE',
  AU: 'GB',
  AZ: 'TR',
  BA: 'HR',
  BY: 'RU',
  CA: 'GB',
  CS: 'RS',
  CY: 'GR',
  FO: 'DK',
  'GB-ENG': 'GB',
  'GB-NIR': 'GB',
  'GB-SCT': 'GB',
  'GB-WLS': 'GB',
  KZ: 'RU',
  LI: 'DE',
  LU: 'FR',
  MC: 'FR',
  MD: 'RO',
  ME: 'RS',
  MK: 'BG',
  SK: 'CZ',
  SM: 'IT',
  VA: 'IT',
  XK: 'AL',
  YU: 'RS',
};

/**
 * Words too common to count as "the same word" in two titles: articles,
 * pronouns, prepositions (shorter ones never count).
 */
const FUNCTION_WORDS = new Set([
  'the',
  'and',
  'you',
  'your',
  'our',
  'for',
  'with',
  'from',
  'into',
  'like',
  'when',
  'don',
  'all',
  'are',
  'not',
  'under',
  'through',
  'beyond',
  'across',
  'del',
  'las',
  'los',
  'les',
  'des',
  'una',
  'uno',
  'con',
  'sin',
  'per',
  'mio',
  'mia',
  'meu',
  'minha',
  'mon',
  'que',
  'para',
  'sous',
  'avec',
  'moj',
  'moja',
  'moje',
  'bez',
]);

/** Tries before settling for a name that clashes (practically never). */
const ATTEMPTS = 24;

const poolFor = (
  pools: SongPools,
  code: string,
  agreement: Agreement,
): NamePool | null => {
  const own = pools.people[code]?.[agreement];

  if (own && own.first.length >= MIN_POOL && own.last.length >= MIN_POOL) {
    return own;
  }

  const fallbackCode = POOL_FALLBACK[code];
  const borrowed = fallbackCode
    ? pools.people[fallbackCode]?.[agreement]
    : undefined;
  const first = [...(own?.first ?? []), ...(borrowed?.first ?? [])];
  const last = [...(own?.last ?? []), ...(borrowed?.last ?? [])];

  return first.length > 0 && last.length > 0 ? { first, last } : null;
};

interface Person {
  first: string;
  full: string;
}

const makeUpPerson = (
  pools: SongPools,
  code: string,
  random: Random,
): Person | null => {
  const agreement: Agreement = random() < 0.5 ? 'a' : 'b';
  const pool =
    poolFor(pools, code, agreement) ??
    poolFor(pools, code, agreement === 'a' ? 'b' : 'a');

  if (!pool) return null;

  const first = pick(random, pool.first);

  return { first, full: `${first} ${pick(random, pool.last)}` };
};

/** Rude or slur-like bits a coined name must never hold. */
const UNWANTED_COINED =
  /(kak|kok|cac|pip|put|poo|pee|cum|tit|nig|fag|dik|sex)/i;

/** A coined one-word act: "Kalevo", "Zerix", "Moribas". */
const makeUpCoinedName = (random: Random): string => {
  let name = '';

  for (let i = 0; i < 8 && (!name || UNWANTED_COINED.test(name)); i += 1) {
    const syllables = random() < 0.6 ? 2 : 3;

    name = sentenceCase(
      Array.from({ length: syllables }, () =>
        pick(random, COINED_SYLLABLES),
      ).join('') + pick(random, COINED_ENDINGS),
    );
  }

  return name;
};

const ONE_WORD_THINGS = EVERYDAY_THINGS.filter((thing) => !thing.includes(' '));
const INITIALS = 'ABCDEFGHIJKLMNOPRSTVZ';

/** A first name as a stage name: as it is, in capitals ("SAARA"), "Lena K.". */
const stageName = (first: string, random: Random): string =>
  pickWeighted<() => string>(random, [
    [() => first, 75],
    [() => first.toLocaleUpperCase(), 20],
    [() => `${first} ${pick(random, [...INITIALS])}.`, 5],
  ])();

/** "Captain Popcorn", "Miss Mango". */
const makeUpPlayfulName = (random: Random) =>
  `${pick(random, STAGE_TITLES)} ${pick(random, ONE_WORD_THINGS)}`;

const makeUpBand = (lead: string, random: Random): string =>
  pickWeighted<() => string>(random, [
    [() => `The ${pick(random, BAND_PLURALS)}`, 22],
    [
      () => `${pick(random, BAND_ADJECTIVES)} ${pick(random, BAND_PLURALS)}`,
      28,
    ],
    [
      () =>
        `The ${pick(random, BAND_ADJECTIVES)} ${pick(random, BAND_PLURALS)}`,
      6,
    ],
    [() => `${lead} & the ${pick(random, BAND_PLURALS)}`, 16],
    [() => `${pick(random, BAND_ADJECTIVES)} ${pick(random, NOUNS)}`, 10],
    [() => `${pick(random, NOUNS)} ${pick(random, BAND_KINDS)}`, 10],
    [() => makeUpCoinedName(random), 8],
  ])();

/**
 * One artist, in the real mix of shapes: about half a full name, a sixth
 * one name (now and then in capitals), a band, two names with "&" (or
 * "x"), a playful stage name or a coined word.
 */
const makeUpArtist = (
  pools: SongPools,
  code: string,
  random: Random,
): string => {
  const person = makeUpPerson(pools, code, random);

  if (!person) {
    const name = pick(random, NEUTRAL_NAMES);

    return pickWeighted<() => string>(random, [
      [() => stageName(name, random), 35],
      [
        () => {
          const other = pick(
            random,
            NEUTRAL_NAMES.filter((n) => n !== name),
          );

          return `${name} & ${other}`;
        },
        12,
      ],
      [() => makeUpBand(name, random), 35],
      [() => makeUpPlayfulName(random), 8],
      [() => makeUpCoinedName(random), 10],
    ])();
  }

  /**
   * "Igor & Boris", "Ingrid Leclerc & Ofra Butler"; "Milan x Daniel" only
   * by first names.
   */
  const pair = (joiner: '&' | 'x') => {
    const other = makeUpPerson(pools, code, random) ?? person;
    const fullNames = joiner === '&' && random() < 0.5;
    const a = fullNames ? person.full : person.first;
    const b = fullNames ? other.full : other.first;

    return a === b ? person.full : `${a} ${joiner} ${b}`;
  };

  return pickWeighted<() => string>(random, [
    [() => person.full, 46],
    [() => stageName(person.first, random), 16],
    [() => pair('&'), 10],
    [() => pair('x'), 2],
    [() => makeUpBand(person.first, random), 18],
    [() => makeUpPlayfulName(random), 3],
    [() => makeUpCoinedName(random), 5],
  ])();
};

/**
 * The language of one title: one of the country's (or, with no entries
 * since 1999, its fallback's) with their real odds, among those with a
 * kit; English otherwise.
 */
export const titleLanguage = (
  pools: SongPools,
  code: string,
  random: Random,
): string => {
  const shares =
    pools.languages[code] ??
    (POOL_FALLBACK[code] ? pools.languages[POOL_FALLBACK[code]] : undefined);

  if (!shares) return 'english';

  const known = Object.entries(shares).filter(
    ([language]) => language === 'english' || kitFor(language),
  );

  return known.length > 0 ? pickWeighted(random, known) : 'english';
};

/**
 * A title from a language's kit: a set word or phrase, or, with a
 * grammar, a noun alone, with an adjective that agrees, with an "of"
 * phrase, or after "my".
 */
const makeUpKitTitle = (kit: LanguageKit, random: Random): string => {
  const { grammar } = kit;

  if (!grammar) return sentenceCase(pick(random, kit.words));

  const noun = pick(random, grammar.nouns);
  const withAdjective = () => {
    const formOf = (adjective: (typeof grammar.adjectives)[number]) =>
      adjective[noun.gender] ?? adjective.m;
    let adjective = pick(random, grammar.adjectives);

    // "Mlada mladost": not one root twice.
    for (
      let i = 0;
      i < 4 && formOf(adjective).slice(0, 4) === noun.word.slice(0, 4);
      i += 1
    ) {
      adjective = pick(random, grammar.adjectives);
    }
    const form = formOf(adjective);

    return adjective.before ? `${form} ${noun.word}` : `${noun.word} ${form}`;
  };
  const shapes: Array<readonly [() => string, number]> = [
    [() => pick(random, kit.words), 14],
    [() => noun.word, 26],
    [withAdjective, 30],
    [() => `${grammar.my(noun)} ${noun.word}`, 8],
  ];

  if (grammar.of.length > 0) {
    shapes.push([
      () => {
        const of = grammar.of.filter((phrase) => !phrase.endsWith(noun.word));

        return `${noun.word} ${pick(random, of)}`;
      },
      17,
    ]);
  }

  return sentenceCase(pickWeighted(random, shapes)());
};

/**
 * How often a title is a name ("Stefania") or a hook ("Cha Cha Cha"),
 * whatever the country sings in.
 */
const NAME_TITLE_SHARE = 0.05;
const HOOK_TITLE_SHARE = 0.05;

const makeUpTitle = (pools: SongPools, code: string, random: Random) => {
  // A first name, never a famous one-name artist's ("Loreen").
  const firstName = () => {
    let name = '';

    for (
      let i = 0;
      i < 4 && (!name || pools.realArtists.has(matchHash(name)));
      i += 1
    ) {
      name =
        makeUpPerson(pools, code, random)?.first ?? pick(random, NEUTRAL_NAMES);
    }

    return name;
  };
  const kind = random();

  if (kind < NAME_TITLE_SHARE) return makeUpNameTitle(random, firstName);
  if (kind < NAME_TITLE_SHARE + HOOK_TITLE_SHARE) {
    return makeUpHookTitle(random);
  }

  const kit = kitFor(titleLanguage(pools, code, random));

  return kit
    ? makeUpKitTitle(kit, random)
    : makeUpEnglishTitle(random, firstName);
};

/**
 * The words of a title that two titles of one contest shouldn't share
 * ("Only Lights", "Only Dreams"), roughly singular: "light", "dream".
 */
export const titleWords = (title: string): string[] =>
  normalizeForMatch(title)
    .split(' ')
    .filter((word) => word.length >= 3 && !FUNCTION_WORDS.has(word))
    .map((word) => word.replace(/(?<=\p{L}{3})e?s$/u, ''));

/**
 * Makes one up until it is neither real nor already in `taken` (this
 * contest's names, prefixed by kind, and its titles' words), then records
 * it there. If every try shares a word, the first that is new and not
 * real will do.
 */
const unique = (
  make: () => string,
  real: ReadonlySet<number>,
  taken: Set<string>,
  kind: 'artist' | 'song',
): string => {
  const keyOf = (value: string) => `${kind}:${normalizeForMatch(value)}`;
  const wordsOf = (value: string) =>
    kind === 'song' ? titleWords(value).map((word) => `word:${word}`) : [];
  let fallback: string | undefined;
  let value = make();

  for (let i = 0; i < ATTEMPTS; i += 1) {
    if (!real.has(matchHash(value)) && !taken.has(keyOf(value))) {
      if (!wordsOf(value).some((key) => taken.has(key))) {
        fallback = value;
        break;
      }
      fallback ??= value;
    }
    value = make();
  }

  const chosen = fallback ?? value;

  taken.add(keyOf(chosen));
  wordsOf(chosen).forEach((key) => taken.add(key));

  return chosen;
};

/** The keys `makeUpEntrySong` checks `taken` against, for songs already in a contest. */
export const takenKeys = (songs: Iterable<EntrySong | null | undefined>) => {
  const taken = new Set<string>();

  for (const entry of songs) {
    if (entry?.artist) taken.add(`artist:${normalizeForMatch(entry.artist)}`);
    if (entry?.song) {
      taken.add(`song:${normalizeForMatch(entry.song)}`);
      titleWords(entry.song).forEach((word) => taken.add(`word:${word}`));
    }
  }

  return taken;
};

/** A made-up artist and song for one entry (`code` picks the names' country). */
export const makeUpEntrySong = (
  pools: SongPools,
  code: string,
  random: Random = Math.random,
  taken: Set<string> = new Set(),
): MadeUpSong => ({
  artist: unique(
    () => makeUpArtist(pools, code, random),
    pools.realArtists,
    taken,
    'artist',
  ),
  song: unique(
    () => makeUpTitle(pools, code, random),
    pools.realTitles,
    taken,
    'song',
  ),
});

/**
 * Made-up artists and songs for every code, seeded per entry (`seed:code`)
 * like New songs' odds: the same seed and lineup give the same names.
 */
export const makeUpEntrySongs = (
  pools: SongPools,
  codes: readonly string[],
  seed: string,
  taken: Set<string> = new Set(),
): Record<string, MadeUpSong> =>
  Object.fromEntries(
    codes.map((code) => [
      code,
      makeUpEntrySong(pools, code, createRng(`${seed}:${code}:song`), taken),
    ]),
  );
