import { describe, expect, it } from 'vitest';

import { boardRowsOf } from './boardRows';
import { toCustomThemeSnapshot } from './designTheme';

import type { Country } from '@/models';
import type { CustomTheme } from '@/types/customTheme';

const country = (code: string, flag?: string) =>
  ({ code, name: code, flag } as Country);
const COUNTRIES = [country('SE'), country('NO'), country('DK')];
const ONE_FLAG = ['A', 'B', 'C'].map((code) => country(code, '/flags/al.svg'));
const TOUCH = { rowsTogether: true, roundedCountryContainer: false };
const song = () => ({ artist: 'Artist', song: 'Song' });

describe('boardRowsOf', () => {
  it('follows the theme without songs', () => {
    const el = { limit: 0, showSongs: false };

    expect(boardRowsOf(el, COUNTRIES, song, TOUCH).together).toBe(true);
    expect(
      boardRowsOf(el, COUNTRIES, song, { ...TOUCH, rowsTogether: false })
        .together,
    ).toBe(false);
    expect(
      boardRowsOf(el, COUNTRIES, song, {
        ...TOUCH,
        roundedCountryContainer: true,
      }).together,
    ).toBe(false);
  });

  it('keeps the gaps over a line of songs, and only then', () => {
    const el = { limit: 0, showSongs: true };

    expect(boardRowsOf(el, COUNTRIES, song, TOUCH)).toEqual({
      withSongs: true,
      withCaption: true,
      together: false,
    });
    // Nobody has a song: no line.
    expect(boardRowsOf(el, COUNTRIES, () => undefined, TOUCH).together).toBe(
      true,
    );
    // One flag for all: the song is inside the row.
    expect(boardRowsOf(el, ONE_FLAG, song, TOUCH)).toEqual({
      withSongs: true,
      withCaption: false,
      together: true,
    });
  });

  it('is kept in the theme a design is saved with', () => {
    expect(
      toCustomThemeSnapshot({
        _id: 't',
        name: 'T',
        baseThemeYear: '2023',
        hue: 1,
        overrides: {},
        rowsTogether: true,
      } as CustomTheme),
    ).toHaveProperty('rowsTogether', true);
  });
});
