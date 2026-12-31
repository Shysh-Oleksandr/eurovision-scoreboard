import { describe, expect, it } from 'vitest';

import { themeContentFingerprint } from './themeFingerprint';
import { themes } from './themes';
import {
  resolveLastPointsPosition,
  resolveThemeSpecificsForBaseThemeYear,
  resolveThemeSpecificsForCustomTheme,
} from './themeSpecifics';

import { lastPointsAnimationFor } from '@/hooks/useAnimatePoints';
import type { CustomTheme } from '@/types/customTheme';

const customTheme = (fields: Partial<CustomTheme>): CustomTheme => ({
  _id: 't',
  name: 'Theme',
  userId: 'u',
  isPublic: false,
  likes: 0,
  saves: 0,
  baseThemeYear: '2026',
  hue: 200,
  shadeValue: 60,
  overrides: {},
  createdAt: '',
  updatedAt: '',
  ...fields,
});

describe('lastPointsPosition', () => {
  it('puts last points over the flag on ESC 2016–2019 and flips them back on 2017', () => {
    expect(
      ['2016', '2017', '2018', '2019', '2020', '2026'].map(
        (year) =>
          resolveThemeSpecificsForBaseThemeYear(year).lastPointsPosition,
      ),
    ).toEqual(['flag', 'flagFlip', 'flag', 'flag', 'total', 'total']);
  });

  it("takes a custom theme's own choice and drops unknown ones", () => {
    expect(
      resolveThemeSpecificsForCustomTheme(
        customTheme({ baseThemeYear: '2018', lastPointsPosition: 'total' }),
      ).lastPointsPosition,
    ).toBe('total');
    expect(
      resolveThemeSpecificsForCustomTheme(
        customTheme({ lastPointsPosition: 'flagFlip' }),
      ).lastPointsPosition,
    ).toBe('flagFlip');
    expect(
      resolveThemeSpecificsForCustomTheme(
        customTheme({
          baseThemeYear: '2018',
          lastPointsPosition: 'name' as never,
        }),
      ).lastPointsPosition,
    ).toBe('flag');
  });

  it('keeps them beside the total on pill rows and rows without a flag', () => {
    const over = { lastPointsPosition: 'flag' } as const;

    expect(
      resolveLastPointsPosition({
        ...over,
        flagShape: 'round',
        roundedCountryContainer: false,
      }),
    ).toBe('flag');
    expect(
      resolveLastPointsPosition({
        ...over,
        flagShape: 'none',
        roundedCountryContainer: false,
      }),
    ).toBe('total');
    expect(
      resolveLastPointsPosition({
        ...over,
        flagShape: 'big-rectangle',
        roundedCountryContainer: true,
      }),
    ).toBe('total');
  });

  it('picks the box animation from the position and the row', () => {
    expect(lastPointsAnimationFor('flag', false, 'square')).toBe('over-flag');
    expect(lastPointsAnimationFor('flagFlip', false, 'square')).toBe(
      'over-flag-flip',
    );
    expect(lastPointsAnimationFor('total', false, 'triangle')).toBe(
      'right-to-left',
    );
    expect(lastPointsAnimationFor('total', true, 'square')).toBe(
      'left-to-right',
    );
  });

  it('never slides the box under a see-through total', () => {
    expect(lastPointsAnimationFor('total', false, 'transparent')).toBe(
      'in-place',
    );
    expect(lastPointsAnimationFor('total', true, 'transparent')).toBe(
      'in-place',
    );
    // Over the flag it doesn't pass the total.
    expect(lastPointsAnimationFor('flag', false, 'transparent')).toBe(
      'over-flag',
    );
  });

  it('counts as theme content only when set', () => {
    const base = { baseThemeYear: '2018', hue: 200 };

    expect(themeContentFingerprint(base)).toBe(
      themeContentFingerprint({ ...base, lastPointsPosition: undefined }),
    );
    expect(themeContentFingerprint(base)).not.toBe(
      themeContentFingerprint({ ...base, lastPointsPosition: 'flag' }),
    );
  });
});

describe('juryReceived colours', () => {
  const lit = ['2016', '2017', '2018', '2019'];

  it('repeat the plain jury colours on every other theme, so nothing changes there', () => {
    Object.entries(themes)
      .filter(([year]) => !lit.includes(year))
      .forEach(([year, theme]) => {
        const c = theme.colors.countryItem;

        expect(
          [
            c.juryReceivedBg,
            c.juryReceivedText,
            c.juryReceivedPointsBg,
            c.juryReceivedPointsText,
          ],
          year,
        ).toEqual([
          c.juryBg,
          c.juryCountryText,
          c.juryPointsBg,
          c.juryPointsText,
        ]);
      });
  });

  it('light up the rows on ESC 2016–2019', () => {
    lit.forEach((year) => {
      const c = themes[year].colors.countryItem;

      expect(c.juryReceivedBg, year).not.toBe(c.juryBg);
    });
  });
});
