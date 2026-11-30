/**
 * Made-up artists and songs, for fictional contests (Next year's new songs,
 * custom entries, the songs editor's dice). Artists recombine one real
 * performer's first name with another's surname from the same country
 * (`songPools.generated.json`, `yarn gen:song-pools`), keeping gendered
 * surnames in agreement; titles fill hand-written shapes in the contest's
 * style (words.ts). Neither is ever a real artist, performer or title (the
 * pools carry their hashes), and no two entries of one contest share one.
 * See docs/entry-songs.md §5.
 */
import {
  ADJECTIVES,
  BAND_ADJECTIVES,
  BAND_PLURALS,
  INTRANSITIVE_VERBS,
  LANGUAGE_TITLES,
  MOTION_GERUNDS,
  NEUTRAL_NAMES,
  NOUNS,
  OBJECT_GERUNDS,
  PLURALS,
  PREDICATES,
  PREPOSITIONS,
  TITLE_TEMPLATES,
  TRANSITIVE_VERBS,
} from './words';

import type { EntrySong } from '@/data/countries/entrySongs';
import { createRng, hashString } from '@/state/allocationDraw/rng';

/** Two agreement classes, so "Darina" gets "Yotova" and "Petko" "Kralev". */
type Agreement = 'a' | 'b';

interface NamePool {
  first: readonly string[];
  last: readonly string[];
}

/** The generated file's shape. */
export interface SongPoolsData {
  people: Record<string, Record<Agreement, NamePool>>;
  realArtists: number[];
  realTitles: number[];
}

export interface SongPools {
  people: Record<string, Record<Agreement, NamePool>>;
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

/** Whose names a country with few (or none) of its own borrows. */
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

/** Countries that often sing in one of `LANGUAGE_TITLES`' languages. */
const TITLE_LANGUAGE: Readonly<Record<string, string>> = {
  AD: 'es',
  ES: 'es',
  FR: 'fr',
  IT: 'it',
  MC: 'fr',
  PT: 'pt',
  SM: 'it',
};
const LANGUAGE_TITLE_SHARE = 0.3;

const SLOTS: Readonly<Record<string, readonly string[]>> = {
  N: NOUNS,
  P: PLURALS,
  A: ADJECTIVES,
  Q: PREDICATES,
  T: TRANSITIVE_VERBS,
  I: INTRANSITIVE_VERBS,
  M: MOTION_GERUNDS,
  C: OBJECT_GERUNDS,
  R: PREPOSITIONS,
};

/** Tries before settling for a name that clashes (practically never). */
const ATTEMPTS = 24;

type Random = () => number;

const pick = <T>(random: Random, list: readonly T[]): T =>
  list[Math.floor(random() * list.length)];

const pickWeighted = <T>(
  random: Random,
  entries: ReadonlyArray<readonly [T, number]>,
): T => {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;

  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll < 0) return value;
  }

  return entries[entries.length - 1][0];
};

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

const makeUpBand = (lead: string, random: Random): string =>
  pickWeighted<() => string>(random, [
    [() => `The ${pick(random, BAND_PLURALS)}`, 30],
    [
      () => `${pick(random, BAND_ADJECTIVES)} ${pick(random, BAND_PLURALS)}`,
      35,
    ],
    [() => `${lead} & the ${pick(random, BAND_PLURALS)}`, 20],
    [() => `${pick(random, BAND_ADJECTIVES)} ${pick(random, NOUNS)}`, 15],
  ])();

/**
 * One artist, in the real mix of shapes: about half a full name, a fifth
 * one name, a band, or two names with "&".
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
      [() => name, 45],
      [
        () => {
          const other = pick(
            random,
            NEUTRAL_NAMES.filter((n) => n !== name),
          );

          return `${name} & ${other}`;
        },
        15,
      ],
      [() => makeUpBand(name, random), 40],
    ])();
  }

  return pickWeighted<() => string>(random, [
    [() => person.full, 50],
    [() => person.first, 20],
    [
      () => {
        const other = makeUpPerson(pools, code, random) ?? person;
        const fullNames = random() < 0.5;
        const a = fullNames ? person.full : person.first;
        const b = fullNames ? other.full : other.first;

        return a === b ? person.full : `${a} & ${b}`;
      },
      12,
    ],
    [() => makeUpBand(person.first, random), 18],
  ])();
};

const makeUpTitle = (code: string, random: Random): string => {
  const language = TITLE_LANGUAGE[code];

  if (language && random() < LANGUAGE_TITLE_SHARE) {
    return pick(random, LANGUAGE_TITLES[language]);
  }

  const template = pickWeighted(random, TITLE_TEMPLATES);
  const used = new Set<string>();
  const title = template.replace(/\{([A-Z])\}/g, (_, slot: string) => {
    const list = SLOTS[slot];
    let word = pick(random, list);

    // "Storm of the Storm": a word once per title.
    for (let i = 0; i < 4 && used.has(word); i += 1) word = pick(random, list);
    used.add(word);

    return word;
  });

  return title.charAt(0).toUpperCase() + title.slice(1);
};

/**
 * Makes one up until it is neither real nor already in `taken` (this
 * contest's names, prefixed by kind), then records it there.
 */
const unique = (
  make: () => string,
  real: ReadonlySet<number>,
  taken: Set<string>,
  kind: 'artist' | 'song',
): string => {
  let value = make();

  for (let i = 0; i < ATTEMPTS; i += 1) {
    const key = `${kind}:${normalizeForMatch(value)}`;

    if (!real.has(matchHash(value)) && !taken.has(key)) break;
    value = make();
  }
  taken.add(`${kind}:${normalizeForMatch(value)}`);

  return value;
};

/** The keys `makeUpEntrySong` checks `taken` against, for songs already in a contest. */
export const takenKeys = (songs: Iterable<EntrySong | null | undefined>) => {
  const taken = new Set<string>();

  for (const entry of songs) {
    if (entry?.artist) taken.add(`artist:${normalizeForMatch(entry.artist)}`);
    if (entry?.song) taken.add(`song:${normalizeForMatch(entry.song)}`);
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
    () => makeUpTitle(code, random),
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
