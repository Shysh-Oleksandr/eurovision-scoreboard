import { describe, expect, it } from 'vitest';

import { canSuggestSounds, officialThemeFor } from './officialTheme';

import {
  ASIA_THEME_OPTIONS,
  JESC_THEME_OPTIONS,
  THEME_OPTIONS,
} from '@/data/data';

const theme = (name: string, baseThemeYear = '2026') =>
  officialThemeFor({ name, baseThemeYear });

describe('the official theme a theme is meant for', () => {
  it('comes from the year in its name', () => {
    expect(theme('Eurovision 2024 BEST THEME')).toBe('2024');
    expect(theme('Junior Eurovision 2022')).toBe('JESC-2022');
    expect(theme('jesc 2026 Malta')).toBe('JESC-2026');
    expect(theme('EUROVISION ASIA 2026!')).toBe('ASIA-2026');
  });

  it('is the one it is based on without a year', () => {
    expect(theme('My theme', '2021')).toBe('2021');
    expect(theme('My theme', 'JESC-2023')).toBe('JESC-2023');
  });

  it('is left open when the year has no official theme', () => {
    expect(theme('Eurovision 2012', '2026')).toBe('');
    expect(theme('Junior Eurovision 2019', '2026')).toBe('');
  });
});

it('offers the 18 official themes the backend knows', () => {
  // `OFFICIAL_THEME_IDS` in the backend: add a new theme there too.
  expect(
    [...THEME_OPTIONS, ...JESC_THEME_OPTIONS, ...ASIA_THEME_OPTIONS]
      .map(({ value }) => value)
      .sort(),
  ).toEqual(
    [
      ...Array.from({ length: 11 }, (_, i) => String(2016 + i)),
      ...Array.from({ length: 6 }, (_, i) => `JESC-${2021 + i}`),
      'ASIA-2026',
    ].sort(),
  );
});

it('needs five sounds that are files of ours', () => {
  const ours = { url: 'https://cdn.test/themes/sounds/u/t/a.mp3' };
  const four = {
    stageStart: ours,
    pointsAwarded: ours,
    douzePoints: ours,
    winner: { url: 'https://cdn.test/sounds/library/1.mp3' },
  };

  expect(canSuggestSounds({ themeSounds: four })).toBe(false);
  expect(
    canSuggestSounds({
      themeSounds: {
        ...four,
        stageComplete: { url: 'https://youtu.be/dQw4w9WgXcQ' },
      },
    }),
  ).toBe(false);
  expect(
    canSuggestSounds({ themeSounds: { ...four, stageComplete: ours } }),
  ).toBe(true);
});
