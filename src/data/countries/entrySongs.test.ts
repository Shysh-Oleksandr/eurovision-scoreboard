import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  cleanEntryText,
  diffContestSongs,
  effectiveEntrySong,
  ENTRY_SONG_TEXT_MAX,
  entrySongFor,
  foldForSearch,
  formatEntrySong,
  normalizeEntrySong,
  sanitizeContestSongs,
  splitLineupSongs,
} from './entrySongs';

const NBSP = String.fromCharCode(0xa0);
const ZERO_WIDTH = String.fromCharCode(0x200b);
const COMBINING_ACUTE = String.fromCharCode(0x301);

describe('cleanEntryText', () => {
  it('leaves one line of plain text', () => {
    expect(cleanEntryText(`  Superg!rl${ZERO_WIDTH} `)).toBe('Superg!rl');
    expect(cleanEntryText(`Zitti${NBSP}e\tbuoni\n`)).toBe('Zitti e buoni');
    expect(cleanEntryText(`Ze${COMBINING_ACUTE}ro`)).toBe('Zéro');
    expect(cleanEntryText('a\u0007b')).toBe('ab');
  });

  it('keeps every script and the punctuation titles use', () => {
    expect(cleanEntryText('Özünlə apar')).toBe('Özünlə apar');
    expect(cleanEntryText('Стефанія')).toBe('Стефанія');
    expect(cleanEntryText('(nendest) narkootikumidest ei tea me (küll)')).toBe(
      '(nendest) narkootikumidest ei tea me (küll)',
    );
  });

  it('caps the length and ignores anything but text', () => {
    expect(Array.from(cleanEntryText('x'.repeat(300)))).toHaveLength(
      ENTRY_SONG_TEXT_MAX,
    );
    expect(cleanEntryText(null)).toBe('');
    expect(cleanEntryText(12)).toBe('');
  });
});

describe('normalizeEntrySong', () => {
  it('keeps whichever half is known', () => {
    expect(normalizeEntrySong({ artist: ' Loreen ', song: 'Tattoo' })).toEqual({
      artist: 'Loreen',
      song: 'Tattoo',
    });
    expect(normalizeEntrySong({ artist: 'Loreen', song: ' ' })).toEqual({
      artist: 'Loreen',
    });
    expect(normalizeEntrySong({ artist: '', song: undefined })).toBeNull();
    expect(normalizeEntrySong(null)).toBeNull();
  });
});

describe('splitLineupSongs', () => {
  it('takes the songs out of the countries', () => {
    const { countries, songs } = splitLineupSongs([
      { name: 'Sweden', code: 'SE', artist: 'Loreen', song: 'Tattoo' },
      { name: 'Finland', code: 'FI', juryOdds: 60 },
    ]);

    expect(countries).toEqual([
      { name: 'Sweden', code: 'SE' },
      { name: 'Finland', code: 'FI', juryOdds: 60 },
    ]);
    expect(songs).toEqual({ SE: { artist: 'Loreen', song: 'Tattoo' } });
  });
});

describe('entrySongFor', () => {
  const lineup = {
    year: '2023',
    songs: { SE: { artist: 'Loreen', song: 'Tattoo' } },
  };

  it("shows the lineup's songs while the contest is that year", () => {
    expect(entrySongFor(lineup, '2023', 'SE')).toEqual({
      artist: 'Loreen',
      song: 'Tattoo',
    });
    expect(entrySongFor(lineup, ' 2023 ', 'SE')).toBeDefined();
    expect(entrySongFor(lineup, '2023', 'FI')).toBeUndefined();
    expect(entrySongFor(lineup, '2023', undefined)).toBeUndefined();
  });

  it('shows none once the contest is another year', () => {
    expect(entrySongFor(lineup, '2024', 'SE')).toBeUndefined();
    expect(entrySongFor(lineup, '', 'SE')).toBeUndefined();
    expect(
      entrySongFor({ year: '', songs: lineup.songs }, '', 'SE'),
    ).toBeUndefined();
  });
});

describe("a contest's own songs", () => {
  const lineup = {
    year: '2023',
    songs: {
      SE: { artist: 'Loreen', song: 'Tattoo' },
      FI: { artist: 'Käärijä', song: 'Cha Cha Cha' },
    },
  };

  it('replace or hide the lineup’s, and come on their own', () => {
    const contestSongs = {
      SE: { artist: 'Nova', song: 'Comet' },
      FI: null,
      'custom-1': { song: 'Mine' },
    };

    expect(effectiveEntrySong(lineup, contestSongs, '2023', 'SE')).toEqual({
      artist: 'Nova',
      song: 'Comet',
    });
    expect(effectiveEntrySong(lineup, contestSongs, '2023', 'FI')).toBe(
      undefined,
    );
    expect(
      effectiveEntrySong(lineup, contestSongs, '2024', 'custom-1'),
    ).toEqual({ song: 'Mine' });
    expect(effectiveEntrySong(lineup, {}, '2023', 'FI')).toEqual(
      lineup.songs.FI,
    );
  });

  it('store only what differs from the lineup', () => {
    expect(
      diffContestSongs(
        {
          SE: { artist: 'Loreen', song: 'Tattoo ' },
          FI: null,
          NO: null,
          'custom-1': { artist: 'Nova', song: '' },
        },
        lineup,
        '2023',
      ),
    ).toEqual({ FI: null, 'custom-1': { artist: 'Nova' } });
  });

  it('store every song once the contest is another year', () => {
    expect(
      diffContestSongs(
        { SE: { artist: 'Loreen', song: 'Tattoo' } },
        lineup,
        '2024',
      ),
    ).toEqual({ SE: { artist: 'Loreen', song: 'Tattoo' } });
  });

  it('come back from storage cleaned', () => {
    expect(
      sanitizeContestSongs({
        SE: { artist: ` Loreen${String.fromCharCode(0xa0)}`, song: 'Tattoo' },
        FI: null,
        NO: { artist: '' },
        DK: 'song',
        ['x'.repeat(65)]: { song: 'Too long a code' },
      }),
    ).toEqual({
      SE: { artist: 'Loreen', song: 'Tattoo' },
      FI: null,
      NO: null,
    });
    expect(sanitizeContestSongs(undefined)).toEqual({});
  });
});

describe('formatEntrySong', () => {
  it('joins the two with a dash', () => {
    expect(formatEntrySong({ artist: 'Loreen', song: 'Tattoo' })).toBe(
      'Loreen – Tattoo',
    );
    expect(formatEntrySong({ song: 'Tattoo' })).toBe('Tattoo');
  });
});

describe('the lineup files', () => {
  const dir = path.join(process.cwd(), 'public', 'data', 'countries');
  const lineups = fs.readdirSync(dir).map((name) => {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));

    return {
      name,
      countries: (Array.isArray(raw) ? raw : raw.countries) as Record<
        string,
        unknown
      >[],
    };
  });

  it('hold artists and songs already cleaned (yarn import:songs)', () => {
    const unclean = lineups.flatMap(({ name, countries }) =>
      countries.flatMap((country) =>
        (['artist', 'song'] as const)
          .filter(
            (key) =>
              key in country && cleanEntryText(country[key]) !== country[key],
          )
          .map((key) => `${name} ${country.code} ${key}`),
      ),
    );

    expect(unclean).toEqual([]);
  });

  it('name the real entries', () => {
    const find = (name: string, code: string) =>
      lineups
        .find((lineup) => lineup.name === name)
        ?.countries.find((country) => country.code === code);

    expect(find('countries-2023.json', 'SE')).toMatchObject({
      artist: 'Loreen',
      song: 'Tattoo',
    });
    expect(find('countries-2020.json', 'GR')).toMatchObject({
      song: 'Superg!rl',
    });
  });
});

describe('foldForSearch', () => {
  it('finds names with or without their accents', () => {
    expect(foldForSearch('Käärijä')).toBe('kaarija');
    expect(foldForSearch('Ştefan')).toBe('stefan');
    expect(foldForSearch('Стефанія')).toBe('стефанія');
    expect(foldForSearch('Їжак')).toBe('іжак');
  });
});
