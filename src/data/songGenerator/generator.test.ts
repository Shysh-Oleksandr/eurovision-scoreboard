import { describe, expect, it } from 'vitest';

import {
  makeUpEntrySong,
  makeUpEntrySongs,
  normalizeForMatch,
  prepareSongPools,
  SongPoolsData,
  takenKeys,
} from './generator';
import data from './songPools.generated.json';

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
    }
  });
});
