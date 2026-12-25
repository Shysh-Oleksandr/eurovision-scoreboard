import { describe, expect, it } from 'vitest';

import { makeUpHookTitle } from './englishTitles';
import {
  makeUpEntrySong,
  makeUpEntrySongs,
  normalizeForMatch,
  prepareSongPools,
  SongPoolsData,
  takenKeys,
  titleLanguage,
  titleWords,
} from './generator';
import { kitFor } from './languages';
import data from './songPools.generated.json';
import { INTERNATIONAL_WORDS } from './words';

import { createRng, hashString } from '@/state/allocationDraw/rng';

const raw = data as unknown as SongPoolsData;
const pools = prepareSongPools(raw);
const isRealArtist = (name: string) =>
  pools.realArtists.has(hashString(normalizeForMatch(name)));
const isRealTitle = (title: string) =>
  pools.realTitles.has(hashString(normalizeForMatch(title)));

const ESC_CODES = Object.keys(raw.people);

describe('the name pools', () => {
  it('hash the real names the way the app matches them', () => {
    expect(isRealTitle('Tattoo')).toBe(true);
    expect(isRealTitle('  TATTOO ')).toBe(true);
    expect(isRealTitle('Zitti e buoni')).toBe(true);
    expect(isRealArtist('Loreen')).toBe(true);
    expect(isRealArtist('Måneskin')).toBe(true);
    expect(isRealTitle('Definitely not a Eurovision song')).toBe(false);
  });

  it('keep only names, never a whole one', () => {
    Object.values(raw.people).forEach((classes) =>
      Object.values(classes).forEach(({ first, last }) => {
        [...first, ...last].forEach((name) =>
          expect(name).not.toMatch(/^\s|\s$/),
        );
        first.forEach((name) => expect(name).not.toContain(' '));
      }),
    );
  });
});

describe('makeUpEntrySongs', () => {
  it('gives the same names for the same seed, others for another', () => {
    const one = makeUpEntrySongs(pools, ['SE', 'BG', 'custom-1'], 'seed');

    expect(makeUpEntrySongs(pools, ['SE', 'BG', 'custom-1'], 'seed')).toEqual(
      one,
    );
    expect(
      makeUpEntrySongs(pools, ['SE', 'BG', 'custom-1'], 'other'),
    ).not.toEqual(one);
  });

  it('never makes up a real artist or title', () => {
    for (let i = 0; i < 30; i += 1) {
      const songs = makeUpEntrySongs(pools, ESC_CODES, `real-${i}`);

      Object.values(songs).forEach(({ artist, song }) => {
        expect(isRealArtist(artist)).toBe(false);
        expect(isRealTitle(song)).toBe(false);
      });
    }
  });

  it('never repeats an artist or a title within a contest', () => {
    for (let i = 0; i < 10; i += 1) {
      const songs = Object.values(
        makeUpEntrySongs(pools, ESC_CODES, `unique-${i}`),
      );
      const artists = songs.map((s) => normalizeForMatch(s.artist));
      const titles = songs.map((s) => normalizeForMatch(s.song));

      expect(new Set(artists).size).toBe(artists.length);
      expect(new Set(titles).size).toBe(titles.length);
    }
  });

  it('keeps a gendered surname with a first name of its form', () => {
    const classOf = (code: string, part: 'first' | 'last', name: string) => {
      const inA = raw.people[code].a[part].includes(name);
      const inB = raw.people[code].b[part].includes(name);

      return inA === inB ? null : inA ? 'a' : 'b';
    };
    let checked = 0;

    ['BG', 'PL', 'LT', 'IS', 'GR', 'CZ', 'UA'].forEach((code) => {
      for (let i = 0; i < 80; i += 1) {
        const { artist } = makeUpEntrySong(
          pools,
          code,
          createRng(`${code}-${i}`),
        );
        const parts = artist.split(' ');

        if (parts.length !== 2 || artist.includes('&')) continue;
        const first = classOf(code, 'first', parts[0]);
        const last = classOf(code, 'last', parts[1]);

        if (!first || !last) continue;
        checked += 1;
        expect(`${artist}: ${first}`).toBe(`${artist}: ${last}`);
      }
    });

    expect(checked).toBeGreaterThan(50);
  });

  it('makes up names for entries without a country of names', () => {
    const songs = makeUpEntrySongs(pools, ['KR', 'JP', 'custom-x'], 'asia');

    Object.values(songs).forEach(({ artist, song }) => {
      expect(artist.length).toBeGreaterThan(1);
      expect(song.charAt(0)).toBe(song.charAt(0).toUpperCase());
    });
  });

  it('avoids what the contest already has', () => {
    const taken = takenKeys([{ artist: 'Nova', song: 'Comet' }]);

    for (let i = 0; i < 50; i += 1) {
      const made = makeUpEntrySong(
        pools,
        'custom-x',
        createRng(`taken-${i}`),
        new Set(taken),
      );

      expect(made.artist).not.toBe('Nova');
      expect(made.song).not.toBe('Comet');
      expect(titleWords(made.song)).not.toContain('comet');
    }
  });

  it('keeps a word to one title of the contest', () => {
    let clashes = 0;

    for (let i = 0; i < 10; i += 1) {
      const words = Object.values(
        makeUpEntrySongs(pools, ESC_CODES, `words-${i}`),
      ).flatMap(({ song }) => [...new Set(titleWords(song))]);

      clashes += words.length - new Set(words).size;
    }

    // Only when every try shares a word, which is rare.
    expect(clashes).toBeLessThanOrEqual(3);
  });

  it('rarely repeats a title from one contest to the next', () => {
    const titles = Array.from({ length: 10 }, (_, i) =>
      Object.values(makeUpEntrySongs(pools, ESC_CODES, `again-${i}`)).map(
        ({ song }) => normalizeForMatch(song),
      ),
    ).flat();

    expect(new Set(titles).size / titles.length).toBeGreaterThan(0.9);
  });

  it('mixes in the other kinds of titles, a good share of one word', () => {
    const titles = Array.from({ length: 20 }, (_, i) =>
      Object.values(makeUpEntrySongs(pools, ESC_CODES, `kinds-${i}`)).map(
        ({ song }) => song,
      ),
    ).flat();
    const borrowed = new Set<string>(INTERNATIONAL_WORDS);
    const oneWord = titles.filter((title) => !title.includes(' '));

    expect(titles.some((title) => borrowed.has(title))).toBe(true);
    expect(titles.some((title) => /^\d|\d:\d\d$|'\d\d$/.test(title))).toBe(
      true,
    );
    expect(titles.some((title) => / & |^Dear |^Who Is /.test(title))).toBe(
      true,
    );
    expect(titles.some((title) => /^(\w+)[ -]\1\b/i.test(title))).toBe(true);
    expect(oneWord.length / titles.length).toBeGreaterThan(0.3);
    expect(oneWord.length / titles.length).toBeLessThan(0.55);
  });

  it('never says what the year before said, given it as taken', () => {
    const lastYear = makeUpEntrySongs(pools, ESC_CODES, 'year-1');
    const thisYear = makeUpEntrySongs(
      pools,
      ESC_CODES,
      'year-2',
      takenKeys(Object.values(lastYear)),
    );
    const words = new Set(
      Object.values(lastYear).flatMap(({ song }) => titleWords(song)),
    );
    const artists = new Set(Object.values(lastYear).map((s) => s.artist));

    Object.values(thisYear).forEach(({ artist }) =>
      expect(artists.has(artist)).toBe(false),
    );
    expect(
      Object.values(thisYear).flatMap(({ song }) =>
        titleWords(song).filter((word) => words.has(word)),
      ).length,
    ).toBeLessThanOrEqual(2);
  });

  it('makes up artists of every shape', () => {
    const artists = Array.from({ length: 20 }, (_, i) =>
      Object.values(makeUpEntrySongs(pools, ESC_CODES, `shapes-${i}`)).map(
        ({ artist }) => artist,
      ),
    ).flat();

    expect(artists.some((a) => / & the /.test(a))).toBe(true);
    expect(artists.some((a) => /^\p{Lu}{3,}$/u.test(a))).toBe(true);
    expect(artists.some((a) => / x /.test(a))).toBe(true);
    expect(
      artists.some((a) => /^(Captain|Miss|Baby|Little|Lady) /.test(a)),
    ).toBe(true);
    expect(
      artists.some((a) => / (Project|Club|Society|Collective)$/.test(a)),
    ).toBe(true);
    // "x" only joins first names.
    artists
      .filter((a) => / x /.test(a))
      .forEach((a) => expect(a.split(' ')).toHaveLength(3));
  });

  it('never coins a rude word', () => {
    const songs = Array.from({ length: 300 }, (_, i) =>
      makeUpEntrySong(pools, 'custom-x', createRng(`coined-${i}`)),
    );

    // One-word artists: coined ones and stage names ("Midnight" is fine).
    songs
      .filter(({ artist }) => !artist.includes(' '))
      .forEach(({ artist }) =>
        expect(artist).not.toMatch(
          /kak|kok|cac|pip|put|poo|pee|cum|tit|nig|fag|dik|sex/i,
        ),
      );
  });

  it('says "an" before a vowel', () => {
    for (let i = 0; i < 20; i += 1) {
      Object.values(makeUpEntrySongs(pools, ESC_CODES, `an-${i}`)).forEach(
        ({ song }) => expect(song).not.toMatch(/\ba [AEIO]/),
      );
    }
  });
});

describe('hooks', () => {
  it('never spell a slur or a rude word', () => {
    for (let i = 0; i < 3000; i += 1) {
      expect(makeUpHookTitle(createRng(`hook-${i}`))).not.toMatch(
        /\b(ching|chong|ting tong|kaka|caca|puta|poo|pee|mong|cum|tit|dong|wank|wang)\b/i,
      );
    }
  });
});

describe("the titles' languages", () => {
  const shareOf = (code: string, test: (language: string) => boolean) => {
    let hits = 0;

    for (let i = 0; i < 400; i += 1) {
      if (test(titleLanguage(pools, code, createRng(`${code}-lang-${i}`)))) {
        hits += 1;
      }
    }

    return hits / 400;
  };

  it('follow how often the country really sings in each', () => {
    expect(shareOf('IT', (l) => l === 'italian')).toBeGreaterThan(0.85);
    expect(shareOf('FR', (l) => l === 'french')).toBeGreaterThan(0.7);
    expect(shareOf('RS', (l) => l === 'serbian')).toBeGreaterThan(0.5);
    expect(shareOf('SE', (l) => l === 'english')).toBeGreaterThan(0.85);
    expect(shareOf('GB', (l) => l === 'english')).toBe(1);
    expect(shareOf('custom-1', (l) => l === 'english')).toBe(1);
  });

  it('are borrowed from a neighbour without entries of its own', () => {
    expect(raw.languages?.XK).toBeUndefined();
    expect(shareOf('XK', (l) => l === 'albanian')).toBeGreaterThan(0.2);
  });

  it('are only languages with words to write in', () => {
    ESC_CODES.forEach((code) =>
      expect(shareOf(code, (l) => l !== 'english' && !kitFor(l))).toBe(0),
    );
  });

  it('give clean titles in every language', () => {
    const languages = new Set(
      Object.values(raw.languages ?? {}).flatMap(Object.keys),
    );
    let checked = 0;

    for (const language of languages) {
      const kit = kitFor(language);

      if (!kit) continue;
      kit.grammar?.adjectives.forEach((adjective) => {
        expect(adjective.m).toBeTruthy();
        expect(adjective.f).toBeTruthy();
      });
      const code = Object.keys(raw.languages ?? {}).find(
        (c) => raw.languages?.[c][language],
      ) as string;

      for (let i = 0; i < 40; i += 1) {
        const { song } = makeUpEntrySong(
          pools,
          code,
          createRng(`${language}-${i}`),
        );

        expect(song).not.toMatch(/\s{2}|^\s|\s$|[{}]/);
        expect(song.charAt(0)).toBe(song.charAt(0).toUpperCase());
        checked += 1;
      }
    }

    expect(checked).toBeGreaterThan(1000);
  });
});
